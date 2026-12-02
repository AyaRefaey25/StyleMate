import axios from "axios";
import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from "./tokenStorage";
// عنوان السيرفر وأنهي روتات موجودة بيتحددوا من نسخة التطبيق (demo أو v1)
import { API_BASE_URL, APP_MODE, isRouteAvailable } from "../config/appMode";

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
    "X-Client-Type": "mobile",
  },
});

axiosInstance.defaults.headers.common["X-Client-Type"] = "mobile";

// ===== منع الطلبات المكررة في نفس اللحظة (للتطبيق كله) =====
// لو شاشتين (أو context وشاشة) طلبوا نفس الـ GET بنفس الـ params والأول لسه ما رجعش،
// التاني ما بيبعتش طلب جديد: بياخد نفس الرد لما يوصل.
// - GET بس: الطلبات اللي بتغيّر بيانات (POST/PATCH/DELETE) لازم تتبعت كل مرة.
// - مفيش cache: أول ما الرد يوصل الطلب بيتشال، والطلب اللي بعده بيروح للسيرفر عادي.
// - الطلبات اللي معاها signal (ممكن تتلغي) أو dedupe: false ما بتتشاركش.
const inFlightGets = new Map();
const baseAdapter = axios.getAdapter(axiosInstance.defaults.adapter);

// كل طالب ياخد نسخة من الرد/الخطأ بالـ config بتاعه، عشان منطق تجديد التوكن
// (اللي بيعلّم على config._retry) يشتغل لكل طلب لوحده
const withOwnConfig = (sharedResult, config) =>
  Object.assign(Object.create(Object.getPrototypeOf(sharedResult)), sharedResult, { config });

axiosInstance.defaults.adapter = (config) => {
  // روت مش موجود في النسخة دي (مثلاً الدفع الأونلاين في الديمو): منبعتش الطلب أصلاً.
  // الخطأ ده getArabicErrorMessage بتحوّله لـ "الميزة دي مش متاحة في النسخة التجريبية".
  if (!isRouteAvailable(config.url)) {
    if (__DEV__) console.warn(`[API] ✋ ${config.url} غير موجود في نسخة ${APP_MODE}، الطلب ما اتبعتش`);
    const error = new Error(`Route not available in ${APP_MODE} mode`);
    error.code = "NOT_IN_APP_MODE";
    error.config = config;
    return Promise.reject(error);
  }

  const canShare =
    String(config.method || "get").toLowerCase() === "get" &&
    !config.signal &&
    config.dedupe !== false;
  if (!canShare) return baseAdapter(config);

  const key = `${config.url}|${JSON.stringify(config.params || {})}`;
  let shared = inFlightGets.get(key);
  if (!shared) {
    shared = baseAdapter(config).finally(() => inFlightGets.delete(key));
    inFlightGets.set(key, shared);
  } else if (__DEV__) {
    console.log(`[API] ↺ shared in-flight GET ${config.url}`);
  }
  return shared.then(
    (response) => withOwnConfig(response, config),
    (error) => Promise.reject(withOwnConfig(error, config))
  );
};

// ===== إبلاغ الـ AuthContext بانتهاء الجلسة =====
let onSessionExpired = null;
export const setOnSessionExpired = (fn) => {
  onSessionExpired = fn;
};

axiosInstance.interceptors.request.use(
  async (config) => {
    config.headers = config.headers || {};
    config.headers["X-Client-Type"] = "mobile";
    // وقت التطوير بس: كل طلب بيتكتب في ترمينال Expo عشان نعرف التطبيق بيبعت إيه وإمتى
    if (__DEV__) {
      const params = config.params ? ` ${JSON.stringify(config.params)}` : '';
      const time = new Date().toTimeString().slice(0, 8); // الساعة عشان نعرف الطلبات بتتكرر كل قد إيه
      console.log(`[API ${time}] ${String(config.method || 'get').toUpperCase()} ${config.url}${params}`);
    }
    const accessToken = await getAccessToken();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ===== إبلاغ الواجهة بالـ 429 (Too many requests) =====
// 429 معناه إن السيرفر بيحدّ الطلبات، مش إن الجلسة انتهت: منعيدش الطلب
// ومنخرّجش المستخدم، بس بنعرض تنبيه مرة واحدة كل RATE_LIMIT_NOTICE_MS
const RATE_LIMIT_NOTICE_MS = 60000;
let onRateLimited = null;
let lastRateLimitNoticeAt = 0;
export const setOnRateLimited = (fn) => {
  onRateLimited = fn;
};

const notifyRateLimited = (error) => {
  const url = error?.config?.url || "";
  // شاشات المساعد الذكي والدخول بتعرض رسالة الحصة/الخطأ بنفسها
  if (url.includes("/ai/") || url.includes("/auth/")) return;
  // السيرفر بيرجّع 429 كمان لما اليوزر يخلّص حد باقته (زي عدد الطلبات في اليوم).
  // ده مش "طلبات كتير"، والشاشة بتعرض رسالته الصح بنفسها (getArabicErrorMessage)
  if (/quota|exceeded for/i.test(error?.response?.data?.message || "")) return;
  const now = Date.now();
  if (now - lastRateLimitNoticeAt < RATE_LIMIT_NOTICE_MS) return;
  lastRateLimitNoticeAt = now;
  onRateLimited?.(error?.response?.data?.message);
};

let isRefreshing = false;
let pendingRequests = [];

const processPendingRequests = (newToken) => {
  pendingRequests.forEach((callback) => callback(newToken));
  pendingRequests = [];
};

const endSession = async () => {
  await clearTokens();
  if (onSessionExpired) onSessionExpired();
};

// ===== رقم بيزيد مع كل حفظ/تعديل/حذف ناجح =====
// الشاشات (useFocusRefresh) بتقارنه عشان تعرف إن البيانات اتغيرت وتحمّل من جديد
let mutationVersion = 0;
export const getMutationVersion = () => mutationVersion;

axiosInstance.interceptors.response.use(
  (response) => {
    const method = String(response?.config?.method || "get").toLowerCase();
    if (method !== "get" && method !== "head" && method !== "options") mutationVersion += 1;
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (__DEV__ && status) {
      console.log(`[API] ${status} ← ${originalRequest?.url}`);
    }

    if (status === 429) {
      notifyRateLimited(error);
      return Promise.reject(error);
    }

    const isAuthRoute =
      originalRequest?.url?.includes("/auth/refresh-token") ||
      originalRequest?.url?.includes("/auth/login") ||
      originalRequest?.url?.includes("/auth/register") ||
      originalRequest?.url?.includes("/auth/verify-email") ||
      originalRequest?.url?.includes("/auth/resend-otp") ||
      originalRequest?.url?.includes("/auth/google");

    if (status !== 401 || !originalRequest || originalRequest._retry || isAuthRoute) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    // تجديد شغال بالفعل: استني نتيجته
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        pendingRequests.push((newToken) => {
          if (newToken) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            resolve(axiosInstance(originalRequest));
          } else {
            reject(error);
          }
        });
      });
    }

    isRefreshing = true;

    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) {
        processPendingRequests(null);
        await endSession();
        return Promise.reject(error);
      }

      const response = await axios.post(
        `${API_BASE_URL}/auth/refresh-token`,
        { refreshToken },
        { headers: { "X-Client-Type": "mobile" }, timeout: 30000 }
      );

      const payload = response?.data?.data || response?.data;
      const newAccessToken = payload?.accessToken;
      const newRefreshToken = payload?.refreshToken || refreshToken;

      if (!newAccessToken) {
        throw new Error("Refresh response missing accessToken");
      }

      await saveTokens(newAccessToken, newRefreshToken);
      processPendingRequests(newAccessToken);

      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return axiosInstance(originalRequest);
    } catch (refreshError) {
      processPendingRequests(null);

      const refreshStatus = refreshError?.response?.status;
      const isNetworkIssue = !refreshError?.response; // نت فاصل أو timeout

      // امسحي الجلسة بس لو السيرفر رفض التوكن فعلاً
      if (!isNetworkIssue && (refreshStatus === 401 || refreshStatus === 403)) {
        await endSession();
      }
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default axiosInstance;




