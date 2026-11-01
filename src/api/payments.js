import { Linking, Platform } from "react-native";
import axiosInstance from "../liv/axios";

// 1. بدء الدفع واستخراج رابط بوابة الدفع وفتحه مباشرة
export const initializePayment = async (bookingId, couponCode = null) => {
  const payload = couponCode ? { couponCode } : {};
  const response = await axiosInstance.post(`/payments/${bookingId}/initialize`, payload);

  const resData = response?.data?.data || response?.data;
  const paymentUrl =
    resData?.paymentUrl ||
    resData?.iframeUrl ||
    resData?.url ||
    resData?.redirectUrl;

  console.log("Paymob URL:", paymentUrl);

  if (paymentUrl) {
    if (Platform.OS === "web") {
      // للويب: يفتح صفحة Paymob في نافذة جديدة مباشرة
      window.open(paymentUrl, "_blank");
    } else {
      // للموبايل: يفتح المتصفح أو الرابط الخارجي
      Linking.openURL(paymentUrl);
    }
  }

  return response;
};

// 2. التحقق من حالة الدفع للحجز
export const getPaymentStatus = async (bookingId) => {
  return await axiosInstance.get(`/payments/${bookingId}/status`);
};

// 3. سجل مدفوعات العميل
export const getClientPaymentHistory = async (params = {}) => {
  return await axiosInstance.get("/payments/history", { params });
};