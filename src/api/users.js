import { Platform } from "react-native";
import axiosInstance from "../liv/axios";

// دالة رفع الصور لـ Cloudinary المتوافقة 100% مع أندرويد وiOS والويب
export const imageUpload = async (fileUri, folderName = "avatars") => {
  const formData = new FormData();

  const filename = fileUri.split("/").pop() || `upload_${Date.now()}.jpg`;
  const match = /\.(\w+)$/.exec(filename);
  const ext = match ? match[1].toLowerCase() : "jpg";
  const type = ext === "png" ? "image/png" : ext === "pdf" ? "application/pdf" : "image/jpeg";

  if (Platform.OS === "web") {
    // التعامل الخاص بالمتصفح فقط
    const response = await fetch(fileUri);
    const blob = await response.blob();
    formData.append("file", blob, filename);
  } else {
    // التعامل الأصلي مع أجهزة الموبايل (Android / iOS)
    formData.append("file", {
      uri: Platform.OS === "android" ? fileUri : fileUri.replace("file://", ""),
      name: filename,
      type: type,
    });
  }

  // نترك Axios يولد الهيدر بالـ boundary الصحيح تلقائياً
  const apiResponse = await axiosInstance.post(`/uploads/${folderName}`, formData, {
    headers: {
      "Accept": "application/json",
      "Content-Type": "multipart/form-data",
    },
    transformRequest: (data, headers) => {
      // إزالة الهيدر الصريح ليقوم المتصفح/أندرويد بإضافة boundary تلقائياً
      if (Platform.OS !== "web" && headers) {
        delete headers["Content-Type"];
      }
      return data;
    },
    timeout: 120000, // مهلة كافية لرفع ملفات الهوية
  });

  return apiResponse.data;
};

export const getMyProfile = async () => {
  const response = await axiosInstance.get("/users/me");
  return response.data;
};

export const getPublicUserById = async (userId) => {
  const response = await axiosInstance.get(`/users/${userId}`);
  return response.data;
};

export const updateMyProfile = async (profileData) => {
  const response = await axiosInstance.patch("/users/me", profileData);
  return response.data;
};

export const updateProfileImage = async (imageUrl) => {
  const response = await axiosInstance.patch("/users/me/profile-image", {
    profileImage: imageUrl,
  });
  return response.data;
};

export const submitVerificationDocs = async (documentsArray) => {
  const normalizedDocuments = (Array.isArray(documentsArray)
    ? documentsArray
    : Object.values(documentsArray || {})
  )
    .map((doc) => {
      if (!doc || typeof doc !== "object") {
        return null;
      }

      return {
        type: doc.type,
        documentRef: doc.documentRef || doc.url || doc.uri || "",
      };
    })
    .filter(Boolean);

  const response = await axiosInstance.patch(
    "/users/me/verification-documents",
    { documents: normalizedDocuments }
  );
  return response.data;
};

export const deleteMyAccount = async () => {
  const response = await axiosInstance.delete("/users/me");
  return response.data;
};

export default axiosInstance;