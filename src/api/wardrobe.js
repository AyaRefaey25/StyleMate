// src/api/wardrobe.js
import { Platform } from 'react-native';
import axiosInstance from '../liv/axios';

// بيزيد مع كل إضافة/تعديل/حذف، عشان شاشة الخزانة تعرف إن لازم تحمّل من جديد
let wardrobeVersion = 0;
export const getWardrobeVersion = () => wardrobeVersion;
const markWardrobeChanged = () => {
  wardrobeVersion += 1;
};

// -------------------------------------------------------------
// 0. الاشتراك والحد المسموح (جديد)
// -------------------------------------------------------------
export const getMyEntitlements = async () => {
  const response = await axiosInstance.get('/subscriptions/me/entitlements');
  return response.data;
};

// -------------------------------------------------------------
// 1. رفع الصورة إلى Cloudinary عبر مسار: POST /uploads/{folder}
// -------------------------------------------------------------
export const uploadImageToCloudinary = async (imageUri, folder = 'wardrobe') => {
  const formData = new FormData();
  const FIELD_NAME = 'file';

  if (Platform.OS === 'web') {
    const res = await fetch(imageUri);
    const blob = await res.blob();
    formData.append(FIELD_NAME, blob, 'upload.jpg');
  } else {
    const filename = imageUri.split('/').pop() || 'upload.jpg';
    const match = /\.(\w+)$/.exec(filename);
    let ext = match ? match[1].toLowerCase() : 'jpeg';
    if (ext === 'jpg') ext = 'jpeg';
    const type = `image/${ext}`;

    formData.append(FIELD_NAME, {
      uri: imageUri,
      name: filename,
      type,
    });
  }

  const response = await axiosInstance.post(`/uploads/${folder}`, formData, {
    headers: {
      'Content-Type': undefined,
    },
    transformRequest: (data) => data,
    timeout: 90000,
  });

  const d = response?.data?.data || response?.data;
  let uploadRef = d?.uploadRef || d?.publicId || d?.public_id || d?.ref;

  if (typeof uploadRef === 'string') {
    uploadRef = uploadRef.replace(/\.[a-zA-Z0-9]+$/, '');
  }

  if (!uploadRef) {
    throw new Error('السيرفر لم يرجع uploadRef صالح');
  }

  return uploadRef;
};

// -------------------------------------------------------------
// 2. إنشاء وحفظ القطعة في الخزانة: POST /wardrobe
//    (التعديل: category تتبعت داخل نفس الطلب حسب الـ Swagger، بدون PATCH)
// -------------------------------------------------------------
export const createWardrobeItem = async (uploadRef, category = null) => {
  const refString =
    typeof uploadRef === 'string' ? uploadRef : uploadRef?.uploadRef || uploadRef?.ref;

  const body = { uploadRef: refString };
  if (category && category !== 'all') body.category = category;

  const response = await axiosInstance.post('/wardrobe', body, {
    timeout: 60000,
  });
  markWardrobeChanged();
  return response.data;
};

// -------------------------------------------------------------
// 3. ملخص الأقسام وعدد القطع: GET /wardrobe/categories (جديد)
// -------------------------------------------------------------
export const getWardrobeCategories = async () => {
  const response = await axiosInstance.get('/wardrobe/categories');
  return response.data;
};

// -------------------------------------------------------------
// 4. جلب قطع ملابس العميل: GET /wardrobe/mine
//    يقبل نص (category) للتوافق مع الاستخدامات القديمة، أو كائن params
//    مثال: getMyWardrobe({ page: 2, limit: 20, category: 'top', search: 'قميص' })
// -------------------------------------------------------------
export const getMyWardrobe = async (arg = '') => {
  const params =
    arg && typeof arg === 'object' ? { ...arg } : arg ? { category: arg } : {};
  if (params.category === 'all') delete params.category;

  const response = await axiosInstance.get('/wardrobe/mine', { params });
  return response.data;
};

// -------------------------------------------------------------
// 5. جلب تفاصيل قطعة مفردة: GET /wardrobe/:id
// -------------------------------------------------------------
export const getWardrobeItemById = async (id) => {
  const response = await axiosInstance.get(`/wardrobe/${id}`);
  return response.data;
};

// -------------------------------------------------------------
// 6. تعديل بيانات قطعة: PATCH /wardrobe/:id
// -------------------------------------------------------------
export const updateWardrobeItem = async (id, updateData) => {
  const response = await axiosInstance.patch(`/wardrobe/${id}`, updateData);
  markWardrobeChanged();
  return response.data;
};

// -------------------------------------------------------------
// 7. حذف قطعة من الخزانة: DELETE /wardrobe/:id
// -------------------------------------------------------------
export const deleteWardrobeItem = async (id) => {
  const response = await axiosInstance.delete(`/wardrobe/${id}`);
  markWardrobeChanged();
  return response.data;
};

// -------------------------------------------------------------
// 8. حفظ قطعة ظهرت في محادثة الـ AI إلى الخزانة: POST /ai/wardrobe/from-chat
// -------------------------------------------------------------
export const saveWardrobeItemFromChat = async (messageId) => {
  const response = await axiosInstance.post('/ai/wardrobe/from-chat', { messageId });
  markWardrobeChanged();
  return response.data;
};