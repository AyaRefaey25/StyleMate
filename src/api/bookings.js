import axiosInstance from "../liv/axios"; // أو ../lib/axios حسب مسار مجلدك

// قائمة الحجوزات (بتاعة العميل أو المرافق) لأكتر من مكان في نفس الوقت:
// BookingContext و NotificationContext بيطلبوها مع بعض أول ما التطبيق يفتح.
// لو فيه طلب لنفس الـ endpoint لسه شغال، بنرجّع نفس الطلب بدل ما نبعت واحد تاني.
// (بس الطلب الشغال، من غير كاش بعد ما يخلص، عشان أي تحديث بعد حجز جديد يجيب بيانات جديدة)
const bookingsListInFlight = new Map();
export const fetchBookingsList = (isStylist) => {
  const endpoint = isStylist ? "/bookings/stylist" : "/bookings/mine";
  if (bookingsListInFlight.has(endpoint)) return bookingsListInFlight.get(endpoint);
  const request = axiosInstance.get(endpoint).finally(() => {
    bookingsListInFlight.delete(endpoint);
  });
  bookingsListInFlight.set(endpoint, request);
  return request;
};

// 1. جلب حجوزات العميل الخاصة به
export const getMyBookings = async (params = {}) => {
  return await axiosInstance.get("/bookings/mine", { params });
};

// 2. جلب حجوزات المرافق
export const getStylistBookings = async (params = {}) => {
  return await axiosInstance.get("/bookings/stylist", { params });
};

// 3. جلب تفاصيل موعد/حجز معين بواسطة الـ ID
export const getBookingDetails = async (id) => {
  return await axiosInstance.get(`/bookings/${id}`);
};

// 4. تسجيل الوصول لنقطة الالتقاء (Check-in)
// تم تمرير data = {} كقيمة افتراضية حتى لا يستلم السيرفر undefined ويحدث خطأ 400
export const checkInBooking = async (id, data = {}) => {
  return await axiosInstance.patch(`/bookings/${id}/check-in`, data);
};

// 5. تأكيد إنهاء الجلسة وإغلاق الحجز
export const confirmBookingCompletion = async (id, data = {}) => {
  return await axiosInstance.patch(`/bookings/${id}/confirm-completion`, data);
};

// 6. حساب تكلفة الإلغاء والمبلغ المسترد قبل تنفيذ الإلغاء
export const getCancellationQuote = async (id) => {
  return await axiosInstance.get(`/bookings/${id}/cancellation-quote`);
};

// 7. إلغاء الحجز رسمياً
export const cancelBooking = async (id, reason = "") => {
  return await axiosInstance.patch(`/bookings/${id}/cancel`, { reason });
};

// إرسال تقييم حجز مكتمل
export const reviewBooking = (bookingId, data) => {
  return axiosInstance.post(`/bookings/${bookingId}/review`, {
    rating: Number(data.rating),
    comment: data.comment,
  });
};

// 9. الإبلاغ عن تغيب الطرف الآخر (No-Show)
export const reportNoShow = async (id, evidence = []) => {
  return await axiosInstance.post(`/bookings/${id}/no-show`, { evidence });
};

export const respondToNoShow = async (id, contest, message) => {
  return await axiosInstance.post(`/bookings/${id}/no-show/respond`, {
    contest,
    message,
  });
};

export const getBookingDispute = async (id) => {
  return await axiosInstance.get(`/bookings/${id}/dispute`);
};

// 10. فتح نزاع أو شكوى (Dispute)
export const openDispute = async (id, reason) => {
  return await axiosInstance.post(`/bookings/${id}/dispute`, { reason });
};

export const addDisputeEvidence = async (id, text, images = []) => {
  return await axiosInstance.post(`/bookings/${id}/dispute/evidence`, {
    text,
    images,
  });
};

export const verifyCashOtp = async (bookingId, otp) => {
  const response = await axiosInstance.post(`/bookings/${bookingId}/verify-cash-otp`, {
    otp: String(otp).trim(),
  });
  return response.data;
};
