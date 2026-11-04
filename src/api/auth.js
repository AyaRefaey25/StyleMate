import axiosInstance from "../liv/axios";

export const loginUser = async (email, password) => {
  try {
    const payload = {
      email: email.trim().toLowerCase(),
      password: password.trim(),
    };

    console.log(" FULL LOGIN PAYLOAD SENT TO SERVER:", JSON.stringify(payload));
    console.log(" AXIOS BASE URL:", axiosInstance.defaults.baseURL);

    const response = await axiosInstance.post("/auth/login", payload);
    console.log("===== LOGIN SUCCESS =====:", response.data);
    return response.data;
  } catch (error) {
    console.log("===== LOGIN ERROR =====");
    console.log("Full Error Object:", error);
    console.log("Backend response data:", error.response?.data);
    console.log("Backend status:", error.response?.status);
    throw error;
  }
};

export const register = async (
  name,
  email,
  password,
  confirmPassword,
  role = "client"
) => {
  try {
    const payload = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: password,
      confirmpassword: confirmPassword || password, // بالحروف الصغيرة كما يطلب الباك إند بالضبط
      role: role,
    };

    console.log("Register request payload:", payload);
    const response = await axiosInstance.post("/auth/register", payload);
    console.log("Register response:", response.data);
    return response.data;
  } catch (error) {
    console.log("Register error response:", error.response?.data);
    throw error;
  }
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