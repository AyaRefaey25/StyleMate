import axiosInstance from "../liv/axios";

// 1. إنشاء طلب خدمة مباشر لمرافق معين (أو طلب عام)
export const createServiceRequest = async (requestData) => {
  const response = await axiosInstance.post("/requests", requestData);
  return response.data;
};

export const updateServiceRequest = async (requestId, requestData) => {
  const response = await axiosInstance.patch(`/requests/${requestId}`, requestData);
  return response.data;
};

// 2. جلب طلبات العميل الخاص بي
export const getMyClientRequests = async () => {
  const response = await axiosInstance.get("/requests/mine");
  return response.data;
};

// 3. للمرافق: جلب الطلبات المباشرة الواردة إليه من العملاء
export const getStylistIncomingRequests = async () => {
  const response = await axiosInstance.get("/requests/incoming");
  return response.data;
};

// 4. للمرافق: جلب الطلبات العامة المعروضة في المنصة (Feed)
export const getStylistBroadcastFeed = async () => {
  const response = await axiosInstance.get("/requests/feed");
  return response.data;
};

// 5. للمرافق: الاعتذار/رفض طلب وارد
export const declineIncomingRequest = async (requestId, reason = "") => {
  const response = await axiosInstance.patch(`/requests/${requestId}/decline`, {
    reason,
  });
  return response.data;
};

// 6. للعميل: إلغاء الطلب
export const cancelClientRequest = async (requestId) => {
  const response = await axiosInstance.patch(`/requests/${requestId}/cancel`);
  return response.data;
};