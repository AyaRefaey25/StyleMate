import axiosInstance from "../liv/axios";

// جلب المرافقين القريبين مع إمكانية الفرز والبحث
export const getNearbyStylists = async (lat, lng, sort = "distance") => {
  try {
    const response = await axiosInstance.get("/stylists", {
      params: {
        lat,
        lng,
        sort,
        radiusKm: 15, // النطاق الافتراضي 15 كيلومتر
      },
    });
    return response.data;
  } catch (error) {
    throw error;
  }
};

// بحث عام عن المرافقين (بدون شرط الموقع الإجباري - تُستخدم في ExploreScreen)
export const searchStylists = async (filters = {}) => {
  const response = await axiosInstance.get("/stylists", {
    params: {
      ...filters, // specialty, search, page, limit, إلخ - أي باراميتر موجود في الـ Swagger
    },
  });
  return response.data;
};

// إنشاء بروفايل المرافقة التجاري لأول مرة
export const createStylistProfile = async (profileData) => {
  const response = await axiosInstance.post("/stylists/profile", profileData);
  return response.data; 
};

// تحديث بروفايل المرافقة التجاري (بعد ما يكون موجود بالفعل)
export const updateStylistProfile = async (profileData) => {
  const response = await axiosInstance.patch("/stylists/profile", profileData);
  return response.data;
};

// جلب بروفايل المرافقة الحالي (بتاعي أنا) لمعرفة هل موجود أصلاً أو لأ
export const getMyStylistProfile = async () => {
  const response = await axiosInstance.get("/stylists/me/profile");
  return response.data;
};
// جلب الملف المهني العام للمرافق بالمعرف (ID)
export const getStylistById = async (id) => {
  const response = await axiosInstance.get(`/stylists/${id}`);
  return response.data;
};

// جلب تقييمات العملاء للمرافق
export const getStylistReviews = async (id, page = 1, limit = 10) => {
  const response = await axiosInstance.get(`/stylists/${id}/reviews`, {
    params: { page, limit },
  });
  return response.data;
};

// جلب مؤشر الموثوقية ومعدل الالتزام للمرافق
export const getStylistReliability = async (id) => {
  const response = await axiosInstance.get(`/stylists/${id}/reliability`);
  return response.data;
};

// جلب سجل الأرباح والمدفوعات الخاصة بالمرافق
export const getMyPayoutsHistory = async () => {
  const response = await axiosInstance.get("/stylists/me/payouts");
  return response.data;
};