import axiosInstance from "../liv/axios";

// 1. AI Stylist
export const requestAiStyling = async ({ message, conversationId, imageRef }) => {
  const payload = { message };

  // إرسال الحقول فقط إذا كانت تحتوي على نصوص صريحة وليست null
  if (conversationId) {
    payload.conversationId = conversationId;
  }
  if (imageRef) {
    payload.imageRef = imageRef;
  }

  const response = await axiosInstance.post("/ai/stylist", payload, {
    timeout: 60000,
  });

  return response.data?.data || response.data;
};

export const sendStylistMessage = requestAiStyling;

// src/api/ai.js

export const createShapeModel = async (uploadRef) => {
  // السيرفر يطلب imageRef بدلاً من uploadRef، ويشترط consent: true
  const response = await axiosInstance.post('/ai/shape-model', {
    imageRef: uploadRef,
    consent: true,
  });
  return response.data;
};

export const getShapeModel = async () => {
  const response = await axiosInstance.get('/ai/shape-model');
  return response.data;
};

export const deleteShapeModel = async () => {
  const response = await axiosInstance.delete('/ai/shape-model');
  return response.data;
};

export const requestVirtualTryOn = async (shapeModelId, itemId) => {
  const response = await axiosInstance.post('/ai/try-on', {
    shapeModelId: shapeModelId,
    itemId: itemId, // مطابق 100% لـ createTryOnSchema في الباك إند
  });
  return response.data;
};
export const getTryOnHistory = async () => {
  const response = await axiosInstance.get('/ai/try-on');
  return response.data;
};

export const getTryOnResult = async (id) => {
  const response = await axiosInstance.get(`/ai/try-on/${id}`);
  return response.data;
};

export const deleteTryOn = async (id) => {
  const response = await axiosInstance.delete(`/ai/try-on/${id}`);
  return response.data;
};

// 4. Smart Wardrobe
export const uploadWardrobeItem = async (payload) => {
  const response = await axiosInstance.post("/wardrobe", payload);
  return response.data;
};

export const saveWardrobeFromChat = async (payload) => {
  const response = await axiosInstance.post("/wardrobe/from-chat", payload);
  return response.data;
};

export const getMyWardrobe = async () => {
  const response = await axiosInstance.get("/wardrobe/mine");
  return response.data;
};