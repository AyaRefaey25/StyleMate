// src/api/wardrobe.js
import { Platform } from 'react-native';
import axiosInstance from '../liv/axios';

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
// -------------------------------------------------------------
export const createWardrobeItem = async (uploadRef, category = null) => {
  const refString = typeof uploadRef === 'string' ? uploadRef : (uploadRef?.uploadRef || uploadRef?.ref);

  const response = await axiosInstance.post('/wardrobe', { uploadRef: refString });
  const createdItem = response?.data?.data || response?.data || {};
  const itemId = createdItem._id || createdItem.id;

  if (itemId && category) {
    try {
      await axiosInstance.patch(`/wardrobe/${itemId}`, { category });
    } catch (patchErr) {
      console.log('Category update fallback warning:', patchErr?.message);
    }
  }

  return response.data;
};

// -------------------------------------------------------------
// 3. جلب قطع ملابس العميل: GET /wardrobe/mine
// -------------------------------------------------------------
export const getMyWardrobe = async (category = '') => {
  const params = category && category !== 'all' ? { category } : {};
  const response = await axiosInstance.get('/wardrobe/mine', { params });
  return response.data;
};

// -------------------------------------------------------------
// 4. جلب تفاصيل قطعة مفردة: GET /wardrobe/:id
// -------------------------------------------------------------
export const getWardrobeItemById = async (id) => {
  const response = await axiosInstance.get(`/wardrobe/${id}`);
  return response.data;
};

// -------------------------------------------------------------
// 5. تعديل بيانات قطعة: PATCH /wardrobe/:id
// -------------------------------------------------------------
export const updateWardrobeItem = async (id, updateData) => {
  const response = await axiosInstance.patch(`/wardrobe/${id}`, updateData);
  return response.data;
};

// -------------------------------------------------------------
// 6. حذف قطعة من الخزانة: DELETE /wardrobe/:id
// -------------------------------------------------------------
export const deleteWardrobeItem = async (id) => {
  const response = await axiosInstance.delete(`/wardrobe/${id}`);
  return response.data;
};

// -------------------------------------------------------------
// 7. حفظ قطعة ظهرت في محادثة الـ AI إلى الخزانة: POST /wardrobe/from-chat
// -------------------------------------------------------------
export const saveWardrobeItemFromChat = async (messageId) => {
  const response = await axiosInstance.post('/wardrobe/from-chat', { messageId });
  return response.data;
};