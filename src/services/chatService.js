import axiosInstance from "../liv/axios";

const getId = (value) => {
  if (!value) return null;
  if (typeof value === "object") {
    const id = value._id || value.id;
    return id ? String(id) : null;
  }
  return String(value);
};

const getConversationId = (source) =>
  getId(
    source?.conversationId ||
      source?.conversation ||
      source?.chatId ||
      source?.chat ||
      source?.request?.conversationId ||
      source?.requestId?.conversationId
  );

const unwrapBooking = (response) => {
  const body = response?.data ?? response;
  const data = body?.data ?? body;
  return data?.booking || data?.data?.booking || data?.data || data;
};

const unwrapConversation = (response) => {
  const body = response?.data ?? response;
  const data = body?.data ?? body;
  return data?.conversation || data?.data?.conversation || data?.data || data;
};

export async function resolveChatConversationId({
  conversationId,
  bookingId,
  recipientId,
  booking,
}) {
  const resolvedBookingId = getId(bookingId || booking?._id || booking?.id);

  if (resolvedBookingId) {
    const suppliedConversationId = getConversationId(unwrapBooking(booking));
    if (suppliedConversationId) return suppliedConversationId;

    try {
      const response = await axiosInstance.get(`/bookings/${resolvedBookingId}`);
      const bookingDetails = unwrapBooking(response);
      const actualConversationId = getConversationId(bookingDetails);
      if (actualConversationId) return actualConversationId;
    } catch (error) {
      console.warn(
        "Unable to resolve chat ID from booking details:",
        error?.response?.data || error.message
      );
    }

    try {
      const conversationResponse = await axiosInstance.post("/chat/conversations", {
        bookingId: resolvedBookingId,
        ...(getId(recipientId) ? { recipientId: getId(recipientId) } : {}),
      });
      const conversation = unwrapConversation(conversationResponse);
      const createdConversationId = getConversationId(conversation) || getId(conversation);
      if (createdConversationId) return createdConversationId;
      throw new Error("Chat conversation response did not include a conversation ID");
    } catch (error) {
      console.warn(
        "Unable to resolve booking chat conversation:",
        error?.response?.data || error.message
      );
      throw error;
    }

    return null;
  }

  const explicitConversationId = getId(conversationId);
  if (explicitConversationId) return explicitConversationId;

  const resolvedRecipientId = getId(recipientId);
  if (!resolvedRecipientId) return null;

  const response = await axiosInstance.post("/chat/conversations", {
    recipientId: resolvedRecipientId,
  });
  const conversation = unwrapConversation(response);
  const actualConversationId = getConversationId(conversation) || getId(conversation);
  if (!actualConversationId) {
    throw new Error("Chat conversation response did not include a conversation ID");
  }
  return actualConversationId;
}

export function getChatMessages(conversationId) {
  return axiosInstance.get(`/chat/${encodeURIComponent(conversationId)}/messages?limit=50`);
}

export function sendChatMessage(conversationId, text) {
  return axiosInstance.post(
    `/chat/${encodeURIComponent(conversationId)}/messages`,
    { text, type: "text" }
  );
}
