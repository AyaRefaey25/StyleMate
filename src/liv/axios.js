import axios from "axios";
import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from "./tokenStorage";

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  "https://medication-host-flood-acceptance.trycloudflare.com/api/demo";

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
    "X-Client-Type": "mobile",
  },
});

axiosInstance.defaults.headers.common["X-Client-Type"] = "mobile";

// ===== إبلاغ الـ AuthContext بانتهاء الجلسة =====
let onSessionExpired = null;
export const setOnSessionExpired = (fn) => {
  onSessionExpired = fn;
};

axiosInstance.interceptors.request.use(
  async (config) => {
    config.headers = config.headers || {};
    config.headers["X-Client-Type"] = "mobile";
    const accessToken = await getAccessToken();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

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

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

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