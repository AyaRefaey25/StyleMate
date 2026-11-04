/**
 * src/api/ai.js
 * طبقة الاتصال بوحدة AI Stylist و AI Conversations.
 * ملاحظة: شكل رد GET /ai/stylist/requests/{id} غير موثّق عندي بالتفصيل،
 * فالكود هنا دفاعي: يدعم الرد المباشر (متزامن) والرد غير المتزامن مع polling.
 */
import axiosInstance from '../liv/axios';

/* ───────────── أدوات مساعدة ───────────── */
const unwrap = (response) => response?.data?.data ?? response?.data ?? response;
const toConversationsList = (payload) =>
  Array.isArray(payload?.conversations)
    ? payload.conversations
    : Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
        ? payload.items
        : [];
const toMessagesList = (payload) =>
  Array.isArray(payload?.messages)
    ? payload.messages
    : Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
        ? payload.items
        : [];

const PENDING_STATUSES = ['pending', 'queued', 'processing', 'in_progress', 'running'];
const FAILED_STATUSES = ['failed', 'error'];
const CANCELLED_STATUSES = ['cancelled', 'canceled'];

const STYLIST_TIMEOUT_MS = 60000; // الطلب المتزامن أخد 25 ثانية في اللوج؛ نسيب هامش
const POLL_MAX_MS = 90000;
const POLL_START_MS = 1200;
const POLL_MAX_STEP_MS = 5000;

/* ───────────── تصنيف الأخطاء ───────────── */
export class StylistError extends Error {
  constructor(kind, message, status, data) {
    super(message);
    this.name = 'StylistError';
    this.kind = kind; // quota | auth | forbidden | not_found | network | timeout | server | cancelled | failed | unknown
    this.status = status;
    this.data = data;
  }
}

export const normalizeError = (err) => {
  if (err instanceof StylistError) return err;

  if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
    return new StylistError('cancelled', 'تم إلغاء الطلب.');
  }

  const status = err?.response?.status;
  const data = err?.response?.data;
  const serverMessage = data?.message || data?.error?.message;

  if (status === 429) {
    return new StylistError('quota', serverMessage || 'وصلتِ للحد الأقصى المتاح لباقتك.', status, data);
  }
  if (status === 401) {
    return new StylistError('auth', 'انتهت الجلسة، من فضلك سجّلي الدخول مرة أخرى.', status, data);
  }
  if (status === 403) {
    return new StylistError('forbidden', serverMessage || 'هذه الميزة غير متاحة في باقتك الحالية.', status, data);
  }
  if (status === 404) {
    return new StylistError('not_found', serverMessage || 'لم يتم العثور على الطلب أو المحادثة.', status, data);
  }
  if (err?.code === 'ECONNABORTED') {
    return new StylistError('timeout', 'استغرق الطلب وقتاً أطول من المتوقع. حاولي مرة أخرى.', status, data);
  }
  if (!err?.response) {
    return new StylistError('network', 'تعذر الاتصال بالخادم. تأكدي من الإنترنت وحاولي مرة أخرى.');
  }
  if (status >= 500) {
    return new StylistError('server', 'حدث خطأ في الخادم. حاولي مرة أخرى بعد قليل.', status, data);
  }
  return new StylistError('unknown', serverMessage || 'حدث خطأ غير متوقع.', status, data);
};

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new StylistError('cancelled', 'تم إلغاء الطلب.'));
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new StylistError('cancelled', 'تم إلغاء الطلب.'));
    };
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });

/* ───────────── المحادثات ───────────── */
export const getAiConversations = async ({ page = 1, limit = 50 } = {}) => {
  const res = await axiosInstance.get('/ai/conversations', { params: { page, limit } });
  return toConversationsList(unwrap(res));
};

export const createAiConversation = async (title) => {
  const res = await axiosInstance.post('/ai/conversations', { title });
  return unwrap(res);
};

export const getAiConversationMessages = async (conversationId, { page = 1, limit = 100 } = {}) => {
  const res = await axiosInstance.get(`/ai/conversations/${conversationId}/messages`, {
    params: { page, limit },
  });
  return toMessagesList(unwrap(res));
};

export const deleteAiConversation = async (conversationId) => {
  const res = await axiosInstance.delete(`/ai/conversations/${conversationId}`);
  return unwrap(res);
};

/* ───────────── المنسّق: إرسال + polling + إلغاء + تقييم ───────────── */
export const cancelStylistRequest = async (requestId) => {
  const res = await axiosInstance.post(`/ai/stylist/requests/${requestId}/cancel`);
  return unwrap(res);
};

export const submitStylistFeedback = async (payload) => {
  // شكل الـ payload يتبع الـ Swagger (لم يصلني الـ schema بعد)
  const res = await axiosInstance.post('/ai/stylist/feedback', payload);
  return unwrap(res);
};

export const pollStylistRequest = async (requestId, { signal } = {}) => {
  const startedAt = Date.now();
  let delay = POLL_START_MS;
  let transientFailures = 0;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    await sleep(delay, signal);

    if (Date.now() - startedAt > POLL_MAX_MS) {
      throw new StylistError('timeout', 'استغرق تجهيز الاقتراحات وقتاً أطول من المتوقع. حاولي مرة أخرى.');
    }

    try {
      const res = await axiosInstance.get(`/ai/stylist/requests/${requestId}`, { signal, timeout: 20000 });
      const body = unwrap(res);
      const status = String(body?.status || '').toLowerCase();
      transientFailures = 0;

      if (CANCELLED_STATUSES.includes(status)) {
        throw new StylistError('cancelled', 'تم إلغاء الطلب.');
      }
      if (FAILED_STATUSES.includes(status)) {
        throw new StylistError('failed', body?.message || body?.error?.message || 'تعذر إكمال الطلب.');
      }
      if (!PENDING_STATUSES.includes(status)) {
        // completed (أو أي حالة نهائية): النتيجة إما داخل result/response أو في الجسم نفسه
        const payloadResult =
          body?.result &&
          typeof body.result === 'object' &&
          Object.keys(body.result).length > 0
            ? body.result
            : {};
        return {
          ...body,
          ...payloadResult,
          assistantMessage: payloadResult.assistantMessage || body?.assistantMessage || '',
          requestId,
        };
      }
    } catch (err) {
      const normalized = normalizeError(err);
      const fatal = ['cancelled', 'quota', 'auth', 'forbidden', 'not_found', 'failed'].includes(normalized.kind);
      if (fatal) throw normalized;
      transientFailures += 1;
      if (transientFailures >= 3) throw normalized;
    }

    delay = Math.min(Math.round(delay * 1.5), POLL_MAX_STEP_MS);
  }
};

/**
 * يرسل رسالة للمنسّق.
 * - لو الرد مباشر (الوضع الحالي في الـ demo) يرجعه فوراً.
 * - لو رجع requestId بحالة غير نهائية يعمل polling مع backoff.
 */
export const sendStylistMessage = async ({
  message,
  conversationId,
  imageRef,
  signal,
  onRequestId,
}) => {
  const body = { message, conversationId };
  if (imageRef) body.imageRef = imageRef;

  try {
    const res = await axiosInstance.post('/ai/stylist', body, {
      signal,
      timeout: STYLIST_TIMEOUT_MS,
    });
    const payload = unwrap(res);
    const requestId = payload?.requestId;
    const status = String(payload?.status || '').toLowerCase();

    if (requestId && PENDING_STATUSES.includes(status)) {
      onRequestId?.(requestId);
      return await pollStylistRequest(requestId, { signal });
    }
    if (requestId) onRequestId?.(requestId);
    return payload;
  } catch (err) {
    throw normalizeError(err);
  }
};

/* ───────────── الحصة (Quota) ───────────── */
export const fetchAiQuotaStatus = async () => {
  const response = await axiosInstance.get('/subscriptions/me');
  const data = unwrap(response) ?? {};
  const entitlements = data?.entitlements ?? data?.data?.entitlements ?? {};
  const usageMeters = data?.usageMeters ?? data?.dailyUsage ?? data?.data?.usageMeters ?? {};
  const readMetric = (metric) => {
    const meter = Array.isArray(usageMeters)
      ? usageMeters.find((item) => item?.metric === metric || item?.name === metric || item?.key === metric)
      : usageMeters?.[metric];
    const entitlement = entitlements[metric];
    const limitValue = (meter && typeof meter === 'object' ? meter.limit : null) ??
      (entitlement && typeof entitlement === 'object' ? entitlement.limit : entitlement);
    const usedValue =
      typeof meter === 'number'
        ? meter
        : meter?.used ?? meter?.count ?? meter?.consumed ?? meter?.current ?? meter?.value;
    const remainingValue = meter?.remaining;
    const used = usedValue == null ? null : Number(usedValue);
    let limit = limitValue == null ? null : Number(limitValue);
    let remaining = remainingValue == null ? null : Number(remainingValue);

    if (limit == null && Number.isFinite(used) && Number.isFinite(remaining)) {
      limit = used + remaining;
    }
    if (remaining == null && Number.isFinite(limit) && Number.isFinite(used)) {
      remaining = Math.max(limit - used, 0);
    }

    return {
      used: Number.isFinite(used) ? used : null,
      limit: Number.isFinite(limit) ? limit : null,
      remaining: Number.isFinite(remaining) ? remaining : null,
      exhausted:
        meter?.exhausted === true ||
        (Number.isFinite(remaining) && remaining <= 0) ||
        (Number.isFinite(limit) && Number.isFinite(used) && used >= limit),
    };
  };

  const dailyMessages = readMetric('ai.messages.daily');
  const lifetimeMessages = readMetric('ai.messages.lifetime');
  const displayedMessages =
    dailyMessages.used != null || dailyMessages.limit != null
      ? { ...dailyMessages, period: 'daily' }
      : { ...lifetimeMessages, period: 'lifetime' };
  const exhausted = [
    dailyMessages,
    lifetimeMessages,
    readMetric('ai.conversations.max'),
    readMetric('ai.imageMessages.daily'),
    readMetric('ai.productSearch.monthly'),
  ].some((metric) => metric.exhausted);

  return { ...displayedMessages, exhausted };
};

export const fetchAiQuotaExhausted = async () =>
  (await fetchAiQuotaStatus()).exhausted;