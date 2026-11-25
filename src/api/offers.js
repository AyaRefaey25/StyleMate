import axiosInstance from "../liv/axios";

// 1. للمرافق: الموافقة وإرسال عرض مُلزم على الطلب
// 👈 مهلة انتظار 60 ثانية لهذا الطلب بس (الباقي يفضل على 30 ثانية من axios.js)
export const sendOfferForRequest = async (requestId, { price, duration, message = "" }) => {
  const response = await axiosInstance.post(
    `/offers/requests/${requestId}`,
    {
      price: Number(price),
      duration: Number(duration),
      message,
    },
    { timeout: 60000 }
  );
  return response.data;
};

// 2. للعميل: جلب العروض المقدمة على طلبه
export const getOffersForRequest = async (requestId) => {
  const response = await axiosInstance.get(`/offers/requests/${requestId}`);
  return response.data;
};

export const getOfferById = async (offerId) => {
  const response = await axiosInstance.get(`/offers/${encodeURIComponent(offerId)}`);
  return response.data;
};

export const getCompetingOffersForRequest = async (requestId) => {
  const response = await axiosInstance.get(`/offers/requests/${requestId}/competing`);
  return response.data;
};

// 3. للعميل: قبول العرض وتوليد الحجز في البلانر رسمياً
export const acceptOffer = async (offerId) => {
  const response = await axiosInstance.patch(`/offers/${offerId}/accept`);
  return response.data;
};

// 4. للعميل: رفض العرض
export const rejectOffer = async (offerId) => {
  const response = await axiosInstance.patch(`/offers/${offerId}/reject`);
  return response.data;
};

// 5. للمرافق: سحب عرضه قبل قبول العميل له
export const withdrawOffer = async (offerId) => {
  const response = await axiosInstance.patch(`/offers/${offerId}/withdraw`);
  return response.data;
};