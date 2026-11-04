import axiosInstance from "../liv/axios";

const unwrapResponse = (response) => response?.data ?? response;

// The API may return a review directly, inside data, or inside a reviews array.
export const getBookingReview = async (bookingId) => {
  const response = await axiosInstance.get(`/reviews/booking/${bookingId}`);
  const payload = unwrapResponse(response);
  const review = payload?.review || payload?.data?.review || payload?.data || payload;

  if (Array.isArray(review)) return review[0] || null;
  if (Array.isArray(payload?.reviews)) return payload.reviews[0] || null;
  return review?.rating != null ? review : null;
};

export const getBookingReviews = async (bookingId) => {
  const response = await axiosInstance.get(`/reviews/booking/${bookingId}`);
  return unwrapResponse(response);
};

export const getClientPublicReviews = async (clientId) => {
  const response = await axiosInstance.get(`/reviews/client/${clientId}`);
  return unwrapResponse(response);
};

export const submitBookingReview = async (bookingId, payload) => {
  const response = await axiosInstance.post(`/bookings/${bookingId}/review`, payload);
  return unwrapResponse(response);
};

export const getMyReviews = async (params = {}) => {
  const response = await axiosInstance.get("/reviews/mine", { params });
  return unwrapResponse(response);
};

export const getStylistReviews = async (stylistId, params = {}) => {
  const response = await axiosInstance.get(`/stylists/${stylistId}/reviews`, { params });
  return unwrapResponse(response);
};

export const getClientReviews = async (clientId, params = {}) => {
  const response = await axiosInstance.get(`/reviews/client/${clientId}`, { params });
  return unwrapResponse(response);
};

export const getPublicStylistReviews = async (stylistId, params = {}) => {
  try {
    return await getStylistReviews(stylistId, params);
  } catch (error) {
    if (error?.response?.status !== 404) throw error;
    const response = await axiosInstance.get(`/reviews/stylist/${stylistId}`, { params });
    return unwrapResponse(response);
  }
};
