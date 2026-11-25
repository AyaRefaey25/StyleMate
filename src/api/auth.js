import axiosInstance from "../liv/axios";

export const loginUser = async (email, password) => {
  const payload = {
    email: email.trim().toLowerCase(),
    // الباسورد بيتبعت زي ما هو بالظبط، زي التسجيل، عشان المسافات جزء منه
    password,
  };

  const response = await axiosInstance.post("/auth/login", payload);
  return response.data;
};

export const register = async (
  name,
  email,
  password,
  confirmPassword,
  role = "client"
) => {
  const payload = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: password,
    confirmpassword: confirmPassword || password, // بالحروف الصغيرة كما يطلب الباك إند بالضبط
    role: role,
  };

  const response = await axiosInstance.post("/auth/register", payload);
  return response.data;
};

export const verifyEmail = async (email, otp) => {
  const response = await axiosInstance.post("/auth/verify-email", {
    email: email.trim().toLowerCase(),
    otp: String(otp), // إرسال otp فقط وحذف code
  });
  return response.data;
};

export const resendOtp = async (email) => {
  const response = await axiosInstance.post("/auth/resend-otp", {
    email: email.trim().toLowerCase(),
  });
  return response.data;
};

export const googleAuth = async (idToken, role = "client") => {
  const response = await axiosInstance.post("/auth/google", {
    idToken,
    role,
  });
  return response.data;
};

export const refreshAccessToken = async (refreshToken) => {
  const response = await axiosInstance.post("/auth/refresh-token", {
    refreshToken,
  });
  return response.data;
};

export const logoutAllDevices = async () => {
  const res = await axiosInstance.post("/auth/logout-all");
  return res.data;
};

export const forgotPassword = async (email) => {
  const response = await axiosInstance.post("/auth/forgot-password", {
    email: email.trim().toLowerCase(),
  });
  return response.data;
};

export const resetPassword = async ({ email, code, newPassword }) => {
  const response = await axiosInstance.post("/auth/reset-password", {
    email: email.trim().toLowerCase(),
    code,
    otp: code,
    newPassword,
    password: newPassword,
  });
  return response.data;
};