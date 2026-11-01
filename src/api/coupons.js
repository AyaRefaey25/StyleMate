import axiosInstance from './axiosInstance'; 

export const getMyCoupons = async () => {
  const response = await axiosInstance.get('/coupons/mine');
  return response.data;
};

export const validateCoupon = async (code, bookingData = {}) => {
  const response = await axiosInstance.post('/coupons/validate', {
    code,
    ...bookingData,
  });
  return response.data;
};