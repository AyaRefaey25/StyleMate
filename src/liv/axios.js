import axios from "axios";
import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from "./tokenStorage";

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  "https://weapon-burner-optimum-blades.trycloudflare.com/api/demo";

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
    "X-Client-Type": "mobile", // إلزامي لتوجيه الباك إند لإرسال التوكنز في الـ Response Body
  },
});

// قبل أي Request - إرفاق التوكن تلقائيًا
axiosInstance.interceptors.request.use(
  async (config) => {
    const accessToken = await getAccessToken();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ============================================
// معالج تجديد التوكن التلقائي عند انتهاء الصلاحية (401)
// ============================================

let isRefreshing = false;
let pendingRequests = [];

const processPendingRequests = (newToken) => {
  pendingRequests.forEach((callback) => callback(newToken));
  pendingRequests = [];
};

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    // استثناء مسارات الدخول والـ OTP والتسجيل لأنها لا تتطلب تجديد التوكن
    const isAuthRoute =
      originalRequest?.url?.includes("/auth/refresh-token") ||
      originalRequest?.url?.includes("/auth/login") ||
      originalRequest?.url?.includes("/auth/register") ||
      originalRequest?.url?.includes("/auth/verify-email") ||
      originalRequest?.url?.includes("/auth/resend-otp");

    if (status !== 401 || originalRequest?._retry || isAuthRoute) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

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
        isRefreshing = false;
        processPendingRequests(null);
        return Promise.reject(error);
      }

      const response = await axios.post(
        `${axiosInstance.defaults.baseURL}/auth/refresh-token`,
        { refreshToken },
        { headers: { "X-Client-Type": "mobile" } }
      );

      const newAccessToken =
        response?.data?.data?.accessToken || response?.data?.accessToken;
      const newRefreshToken =
        response?.data?.data?.refreshToken || response?.data?.refreshToken || refreshToken;

      await saveTokens(newAccessToken, newRefreshToken);

      processPendingRequests(newAccessToken);
      isRefreshing = false;

      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return axiosInstance(originalRequest);
    } catch (refreshError) {
      processPendingRequests(null);
      isRefreshing = false;
      await clearTokens();
      return Promise.reject(refreshError);
    }
  }
);

export default axiosInstance;