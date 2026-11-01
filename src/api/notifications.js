// src/api/notifications.js
import axiosInstance from '../liv/axios';

/**
 * دالة مساعدة لتطبيع كائن الإشعار والحفاظ على الـ raw payload الأصلي
 */
const normalizeNotification = (item) => {
  if (!item || typeof item !== 'object') return item;

  // الحفاظ على الكائن الأصلي كما هو تحت raw
  const raw = item.raw || item;
  let metadata = raw.data || raw.metadata || raw.params || {};

  if (typeof metadata === 'string') {
    try {
      metadata = JSON.parse(metadata);
    } catch {
      metadata = {};
    }
  }

  return {
    ...item,
    id: item._id || item.id,
    _id: item._id || item.id,
    raw,
    // استخراج المعرفات الأساسية بشكل صريح ومباشر
    bookingId:
      metadata.bookingId ||
      metadata.booking?._id ||
      metadata.booking?.id ||
      raw.bookingId ||
      item.bookingId ||
      null,
    requestId:
      metadata.requestId ||
      metadata.request?._id ||
      metadata.request?.id ||
      raw.requestId ||
      item.requestId ||
      null,
    conversationId:
      metadata.conversationId ||
      metadata.chatId ||
      null,
  };
};

/**
 * GET /notifications
 * جلب قائمة الإشعارات مع تطبيع العناصر وتضمين raw
 */
export const getMyNotifications = async (page = 1, limit = 20) => {
  const response = await axiosInstance.get('/notifications', { params: { page, limit } });
  const payload = response?.data;

  // استخراج المصفوفة مهما كان شكل رد السيرفر
  let rawList = [];
  if (Array.isArray(payload)) {
    rawList = payload;
  } else if (Array.isArray(payload?.data)) {
    rawList = payload.data;
  } else if (Array.isArray(payload?.data?.items)) {
    rawList = payload.data.items;
  } else if (Array.isArray(payload?.data?.notifications)) {
    rawList = payload.data.notifications;
  } else if (Array.isArray(payload?.items)) {
    rawList = payload.items;
  } else if (Array.isArray(payload?.notifications)) {
    rawList = payload.notifications;
  }

  const normalizedList = rawList.map(normalizeNotification);

  // إرجاع النتيجة مع الحفاظ على هيكل الـ meta والـ pagination
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    return {
      ...payload,
      data: normalizedList,
      items: normalizedList,
    };
  }

  return normalizedList;
};

/**
 * GET /notifications/unread-count
 * جلب عدد الإشعارات غير المقروءة كرقم صافٍ
 */
export const getUnreadNotificationsCount = async () => {
  const response = await axiosInstance.get('/notifications/unread-count');
  const payload = response?.data;

  if (typeof payload === 'number') return payload;
  if (typeof payload?.data === 'number') return payload.data;
  if (typeof payload?.data?.count === 'number') return payload.data.count;
  if (typeof payload?.count === 'number') return payload.count;
  if (typeof payload?.unreadCount === 'number') return payload.unreadCount;

  return 0;
};

/**
 * PATCH /notifications/read-all
 * تحديد الكل كمقروء
 */
export const markAllNotificationsAsRead = async () => {
  const response = await axiosInstance.patch('/notifications/read-all');
  return response.data;
};

// Aliases لضمان التوافق التام مع أسماء الدوال في الـ Context والشاشات المختلفة
export const markAllRead = markAllNotificationsAsRead;
export const markAllAsRead = markAllNotificationsAsRead;

/**
 * PATCH /notifications/:id/read
 * تحديد إشعار فردي كمقروء
 */
export const markNotificationAsRead = async (id) => {
  if (!id) return null;
  const stringId = String(id);
  const response = await axiosInstance.patch(`/notifications/${stringId}/read`);
  return response.data;
};

export const markAsRead = markNotificationAsRead;