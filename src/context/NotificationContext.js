import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { AppState } from "react-native";
import { io } from "socket.io-client";
import {
  getMyNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "../api/notifications";
import axiosInstance from "../liv/axios";
import { fetchBookingsList } from "../api/bookings";
import {
  collection,
  onSnapshot,
} from "firebase/firestore";
import { signInWithCustomToken } from "firebase/auth";
import { auth, db } from "../config/firebase";
import { AuthContext } from "./AuthContext";
import { getAccessToken } from "../liv/tokenStorage";

const SOCKET_URL = process.env.EXPO_PUBLIC_SOCKET_URL?.trim();
const SOCKET_ENABLED =
  process.env.EXPO_PUBLIC_SOCKET_ENABLED === "true" && Boolean(SOCKET_URL);

const NotificationContext = createContext(null);

// فاصل أمان زمني لمنع ضرب الـ Rate Limiter (30 ثانية كحد أدنى بين الطلبات التلقائية)
const MIN_FETCH_GAP_MS = 30000;
const BOOKING_NOTIFICATION_TYPES = new Set([
  "booking",
  "payment",
  "payout",
  "review",
  "dispute",
  "message",
  "no-show",
  "no_show",
  "no-show-pending",
  "no_show_pending",
]);
const REQUEST_CLOSED_NOTIFICATION_TYPES = new Set([
  "booking_canceled",
  "booking_cancelled",
  "request_canceled",
  "request_cancelled",
  "request_rejected",
  "request_declined",
]);

function formatNotification(item = {}) {
  const isItemRead = Boolean(item.isRead ?? item.read);
  const resolvedId = String(item.id || item._id || "");
  const entityId = item.relatedEntityId || item.entityId || null;
  const rawParams = item.params || item.metadata || item.data || {};
  const type = String(item.type || "system").toLowerCase();
  const isClosedRequest =
    REQUEST_CLOSED_NOTIFICATION_TYPES.has(type) ||
    /request.{0,30}(cancel|reject|declin)|(?:cancel|reject|declin).{0,30}request|booking.{0,20}cancel|(?:إلغاء|الغاء|رفض).{0,20}(?:الطلب|الحجز)/i.test(
      String(item.title || "")
    );
  const isRequestNotification =
    isClosedRequest || type === "request" || type.includes("request");
  const isBookingNotification = BOOKING_NOTIFICATION_TYPES.has(type);

  return {
    ...item,
    id: resolvedId,
    _id: resolvedId,
    type: item.type || "system",
    title: item.title || "إشعار جديد",
    body: item.body || item.message || "",
    message: item.body || item.message || "",
    relatedEntityId: entityId,
    createdAt: item.createdAt || new Date().toISOString(),
    isRead: isItemRead,
    read: isItemRead,
    actionScreen: item.actionScreen || (item.type === "message" ? "ChatScreen" : null),
    params: {
      ...rawParams,
      id: rawParams.id || rawParams.bookingId || rawParams.requestId || rawParams.offerId || entityId || resolvedId || null,
      conversationId: rawParams.conversationId || rawParams.chatId || (item.type === "message" ? entityId : null),
      bookingId:
        rawParams.bookingId ||
        rawParams.booking ||
        (isBookingNotification && !isClosedRequest ? rawParams.id || entityId : null),
      requestId:
        rawParams.requestId ||
        rawParams.request ||
        (isRequestNotification ? rawParams.id || entityId : null),
      offerId: rawParams.offerId || rawParams.offer || null,
    },
    raw: item,
  };
}

const getCheckInEventKey = (notification) => {
  const type = String(notification.type || notification.raw?.type || "")
    .toLowerCase()
    .replace(/[_-]+/g, " ");
  const params = notification.params || {};
  const raw = notification.raw || {};
  const label = `${type} ${notification.title || raw.title || ""} ${
    notification.message || raw.body || raw.message || ""
  }`;
  if (!/(?:check[\s_-]*in|checked[\s_-]*in|وصل المرافق|وصل المنسق)/i.test(label)) {
    return null;
  }

  let metadata = raw.metadata || raw.data || raw.params || {};
  if (typeof metadata === "string") {
    try {
      metadata = JSON.parse(metadata);
    } catch {
      metadata = {};
    }
  }
  const booking = notification.bookingId ||
    params.bookingId ||
    params.booking ||
    raw.bookingId ||
    metadata.bookingId ||
    metadata.booking ||
    raw.related?.id ||
    raw.related?._id ||
    notification.relatedEntityId ||
    raw.relatedEntityId;
  const bookingId =
    booking && typeof booking === "object" ? booking.id || booking._id : booking;
  const eventType = /(?:check[\s_-]*in|checked[\s_-]*in)/i.test(type)
    ? type
    : "check-in";
  return bookingId ? `${eventType}:${String(bookingId)}` : null;
};

function deduplicateNotifications(notifications) {
  const seenIds = new Set();
  let previousCheckInEvent = null;

  return notifications.filter((notification) => {
    const id = String(notification.id || notification._id || "");
    if (id && seenIds.has(id)) return false;
    if (id) seenIds.add(id);

    const checkInEvent = getCheckInEventKey(notification);
    const isConsecutiveDuplicate =
      checkInEvent !== null && checkInEvent === previousCheckInEvent;
    previousCheckInEvent = checkInEvent;
    return !isConsecutiveDuplicate;
  });
}

function getBookingList(response) {
  const payload = response?.data?.data ?? response?.data ?? response;
  if (Array.isArray(payload)) return payload;
  return [
    payload?.bookings,
    payload?.items,
    payload?.data?.bookings,
    payload?.data?.items,
  ].find(Array.isArray) || [];
}

function getFirebaseCustomToken(response) {
  const token =
    response?.data?.customToken ||
    response?.data?.firebaseCustomToken ||
    response?.data?.firebaseToken ||
    response?.data?.token ||
    response?.data?.data?.customToken ||
    response?.data?.data?.firebaseCustomToken ||
    response?.data?.data?.firebaseToken ||
    response?.data?.data?.token;
  return typeof token === "string" && !token.startsWith("mock_") ? token : null;
}

export function NotificationProvider({ children }) {
  const { user } = useContext(AuthContext);
  const userId = user?._id || user?.id || null;

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [unreadChats, setUnreadChats] = useState({});

  const lastFetchRef = useRef(0);
  const inFlightRef = useRef(null);
  const socketNotificationIdsRef = useRef(new Set());
  const activeChatConversationIdRef = useRef(null);
  const chatMessageIdsRef = useRef(new Map());
  const readChatMessageIdsRef = useRef(new Map());
  const unreadChatMessageIdsRef = useRef(new Map());
  const chatBookingIdsCacheRef = useRef({ userId: null, role: null, ids: [] });
  const refreshChatBookingsRef = useRef(null);
  const chatBookingRefreshTimerRef = useRef(null);
  const chatBookingsInFlightRef = useRef(new Set());
  const lastChatBookingsFetchRef = useRef(new Map());

  const setActiveChatConversationId = useCallback((conversationId) => {
    activeChatConversationIdRef.current = conversationId ? String(conversationId) : null;
  }, []);

  const markChatConversationRead = useCallback((conversationId) => {
    if (!conversationId) return;
    const id = String(conversationId);
    const readIds =
      readChatMessageIdsRef.current.get(id) || new Set();
    (chatMessageIdsRef.current.get(id) || []).forEach((messageId) =>
      readIds.add(messageId)
    );
    readChatMessageIdsRef.current.set(id, readIds);
    unreadChatMessageIdsRef.current.set(id, new Set());
    setUnreadChats((previous) => {
      if (!previous[id]) return previous;
      const next = { ...previous };
      delete next[id];
      return next;
    });
  }, []);

  const unreadChatCount = Object.values(unreadChats).reduce(
    (total, count) => total + count,
    0
  );

  // دالة الجلب الذكية والمحمية من تكرار الطلبات (Throttled & Single-flight)
  const fetchNotifications = useCallback(
    async ({ silent = false, force = false, refreshingRequest = false } = {}) => {
      if (!userId) {
        setRefreshing(false);
        return;
      }

      // منع الطلبات المتزامنة إذا كان هناك طلب قيد التنفيذ
      if (inFlightRef.current) return inFlightRef.current;

      // Apply the minimum interval to focus, foreground, and manual refreshes alike.
      const now = Date.now();
      if (!force && now - lastFetchRef.current < MIN_FETCH_GAP_MS) {
        if (!silent) setRefreshing(false);
        return;
      }

      lastFetchRef.current = now;
      if (!silent && !refreshingRequest) setLoading(true);

      inFlightRef.current = (async () => {
        try {
          const notifsRes = await getMyNotifications(1, 40);

          const rawList =
            notifsRes?.data?.items ||
            (Array.isArray(notifsRes?.data) ? notifsRes.data : []) ||
            notifsRes?.items ||
            notifsRes?.notifications ||
            [];

          const formatted = deduplicateNotifications(rawList.map(formatNotification));
          setNotifications(formatted);

          const responseUnreadCount =
            notifsRes?.unreadCount ?? notifsRes?.data?.unreadCount;
          setUnreadCount(
            Number.isFinite(Number(responseUnreadCount))
              ? Number(responseUnreadCount)
              : formatted.filter((n) => !n.isRead).length
          );
        } catch (error) {
          if (!silent) {
            console.log("Error fetching notifications:", error?.response?.data || error.message);
          }
        } finally {
          inFlightRef.current = null;
          if (!silent && !refreshingRequest) setLoading(false);
          setRefreshing(false);
        }
      })();

      return inFlightRef.current;
    },
    [userId]
  );

  // 1. الجلب لمرة واحدة فقط عند فتح الحساب + عند العودة للتطبيق من الخارج
  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setUnreadCount(0);
      setUnreadChats({});
      activeChatConversationIdRef.current = null;
      chatMessageIdsRef.current.clear();
      readChatMessageIdsRef.current.clear();
      unreadChatMessageIdsRef.current.clear();
      socketNotificationIdsRef.current.clear();
      return;
    }

    setUnreadChats({});
    activeChatConversationIdRef.current = null;
    chatMessageIdsRef.current.clear();
    readChatMessageIdsRef.current.clear();
    unreadChatMessageIdsRef.current.clear();

    // جلب أولي عند تسجيل الدخول
    fetchNotifications({ silent: false });

    // الجلب فقط عند عودة المستخدم للتطبيق (Foreground) مع احترام فاصل الـ 30 ثانية
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        fetchNotifications({ silent: true });
      }
    });

    return () => {
      subscription.remove();
    };
  }, [userId, fetchNotifications]);

  useEffect(() => {
    let cancelled = false;
    let activeSocket;

    const connect = async () => {
      if (!userId || !SOCKET_ENABLED) {
        setSocket(null);
        setSocketConnected(false);
        return;
      }

      try {
        const token = await getAccessToken();
        if (!token || cancelled) return;

        activeSocket = io(SOCKET_URL, {
          autoConnect: false,
          auth: { token },
          transports: ["websocket"],
          reconnection: false,
          reconnectionDelay: 1000,
          timeout: 5000,
        });

        activeSocket.on("connect", () => setSocketConnected(true));
        activeSocket.on("disconnect", () => setSocketConnected(false));
        activeSocket.on("connect_error", (error) => {
          setSocketConnected(false);
          console.warn("Real-time connection unavailable:", error?.message);
          activeSocket.disconnect();
        });
        activeSocket.connect();
        if (!cancelled) setSocket(activeSocket);
      } catch (error) {
        if (!cancelled) {
          setSocketConnected(false);
          console.warn("Unable to initialize real-time connection:", error?.message);
        }
      }
    };

    connect();

    return () => {
      cancelled = true;
      activeSocket?.disconnect();
      setSocket(null);
      setSocketConnected(false);
    };
  }, [userId]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewNotification = (payload) => {
      const item = payload?.notification || payload?.data?.notification || payload?.data || payload;
      if (!item || typeof item !== "object") return;

      const formatted = formatNotification(item);
      const notificationType = String(formatted.type || "").toLowerCase();
      if (
        notificationType !== "message" &&
        (BOOKING_NOTIFICATION_TYPES.has(notificationType) ||
          notificationType === "request" ||
          notificationType === "offer")
      ) {
        refreshChatBookingsRef.current?.();
      }
      if (!formatted.id) return;
      if (socketNotificationIdsRef.current.has(formatted.id)) return;
      socketNotificationIdsRef.current.add(formatted.id);

      const exists = notifications.some(
        (notification) => notification.id === formatted.id
      );
      const checkInEvent = getCheckInEventKey(formatted);
      const isConsecutiveDuplicate =
        checkInEvent !== null &&
        checkInEvent === getCheckInEventKey(notifications[0] || {});
      setNotifications((previous) => {
        const next = previous.some((notification) => notification.id === formatted.id)
          ? previous.map((notification) =>
              notification.id === formatted.id ? { ...notification, ...formatted } : notification
            )
          : [formatted, ...previous];
        return deduplicateNotifications(next);
      });
      if (!exists && !isConsecutiveDuplicate && !formatted.isRead) {
        setUnreadCount((count) => count + 1);
      }
    };

    const refreshForOfferOrRequest = () => {
      refreshChatBookingsRef.current?.();
      fetchNotifications({ silent: true });
    };

    socket.on("notification:new", handleNewNotification);
    socket.on("offer:new", refreshForOfferOrRequest);
    socket.on("request:new", refreshForOfferOrRequest);

    return () => {
      socket.off("notification:new", handleNewNotification);
      socket.off("offer:new", refreshForOfferOrRequest);
      socket.off("request:new", refreshForOfferOrRequest);
    };
  }, [socket, fetchNotifications, notifications]);

  useEffect(() => {
    let cancelled = false;
    const unsubscribeListeners = new Map();
    const role = String(user?.role || "").toLowerCase();
    const isStylist = ["stylist", "companion", "helper"].includes(role);
    const cachedBookings = chatBookingIdsCacheRef.current;
    let conversationIds =
      String(cachedBookings.userId) === String(userId)
        ? cachedBookings.ids
        : [];

    const attachListeners = (ids) => {
      ids.forEach((conversationId) => {
        if (cancelled || unsubscribeListeners.has(conversationId)) return;
        const unsubscribe = onSnapshot(
          collection(db, "conversations", conversationId, "messages"),
          (snapshot) => {
            if (cancelled) return;

            const isInitialSnapshot = !chatMessageIdsRef.current.has(conversationId);
            const messageIds = new Set(snapshot.docs.map((messageDoc) => messageDoc.id));
            const previousMessageIds =
              chatMessageIdsRef.current.get(conversationId) || new Set();
            const readIds =
              readChatMessageIdsRef.current.get(conversationId) || new Set();
            const unreadIds =
              unreadChatMessageIdsRef.current.get(conversationId) || new Set();

            const isIncomingMessage = (message) => {
              const senderValue = message.senderId || message.sender;
              const senderId =
                typeof senderValue === "object"
                  ? senderValue?._id || senderValue?.id
                  : senderValue;
              return senderId && String(senderId) !== String(userId);
            };

            if (activeChatConversationIdRef.current === conversationId) {
              messageIds.forEach((messageId) => {
                readIds.add(messageId);
                unreadIds.delete(messageId);
              });
            } else if (isInitialSnapshot) {
              snapshot.docs.forEach((messageDoc) => {
                const message = messageDoc.data();
                const explicitlyUnread =
                  message.isRead === false || message.read === false;
                if (isIncomingMessage(message) && explicitlyUnread) {
                  unreadIds.add(messageDoc.id);
                }
              });
            } else {
              snapshot.docChanges().forEach((change) => {
                const messageId = change.doc.id;
                const message = change.doc.data();
                const markedRead = message.isRead === true || message.read === true;

                if (change.type === "removed") {
                  unreadIds.delete(messageId);
                } else if (
                  markedRead ||
                  !isIncomingMessage(message) ||
                  readIds.has(messageId) ||
                  activeChatConversationIdRef.current === conversationId
                ) {
                  unreadIds.delete(messageId);
                } else if (
                  change.type === "added" ||
                  message.isRead === false ||
                  message.read === false
                ) {
                  unreadIds.add(messageId);
                }
              });
            }

            previousMessageIds.forEach((messageId) => {
              if (!messageIds.has(messageId)) unreadIds.delete(messageId);
            });
            chatMessageIdsRef.current.set(conversationId, messageIds);
            readChatMessageIdsRef.current.set(conversationId, readIds);
            unreadChatMessageIdsRef.current.set(conversationId, unreadIds);

            const conversationUnreadCount = unreadIds.size;
            setUnreadChats((previous) => {
              if (conversationUnreadCount === 0 && !previous[conversationId]) {
                return previous;
              }
              if (previous[conversationId] === conversationUnreadCount) {
                return previous;
              }

              const next = { ...previous };
              if (conversationUnreadCount > 0) {
                next[conversationId] = conversationUnreadCount;
              } else {
                delete next[conversationId];
              }
              return next;
            });
          },
          (error) => {
            if (!cancelled) {
              console.warn(
                `Firestore chat listener failed for ${conversationId}:`,
                error?.message
              );
            }
          }
        );
        unsubscribeListeners.set(conversationId, unsubscribe);
      });
    };

    const fetchMyBookings = async ({ force = false } = {}) => {
      const fetchKey = `${userId}:${role}`;
      const now = Date.now();
      const lastFetch = lastChatBookingsFetchRef.current.get(fetchKey) || 0;
      if (chatBookingsInFlightRef.current.has(fetchKey)) return;
      if (!force && now - lastFetch < MIN_FETCH_GAP_MS) return;

      chatBookingsInFlightRef.current.add(fetchKey);
      lastChatBookingsFetchRef.current.set(fetchKey, now);
      try {
        if (auth.currentUser?.uid !== String(userId)) {
          const tokenResponse = await axiosInstance.post("/chat/token", {});
          const customToken = getFirebaseCustomToken(tokenResponse);
          if (!customToken) {
            throw new Error("Chat token response did not include a Firebase custom token");
          }
          await signInWithCustomToken(auth, customToken);
        }
        if (cancelled) return;

        const response = await fetchBookingsList(isStylist);
        if (cancelled) return;

        // اسم مختلف عن conversationIds اللي بره: الاسم نفسه كان بيعمل const جديد
        // والسطر اللي تحت بيحاول يغيّره، فبيقع بخطأ "read-only" والـ listeners مابتتركبش
        const freshIds = [
          ...new Set(
            getBookingList(response).flatMap((booking) => {
              const value =
                booking?.bookingId ||
                booking?._id ||
                booking?.id ||
                booking?.conversationId;
              const id =
                value && typeof value === "object"
                  ? value._id || value.id
                  : value;
              return id ? [String(id)] : [];
            })
          ),
        ];

        const nextIds = new Set(freshIds);
        unsubscribeListeners.forEach((unsubscribe, conversationId) => {
          if (!nextIds.has(conversationId)) {
            unsubscribe();
            unsubscribeListeners.delete(conversationId);
            chatMessageIdsRef.current.delete(conversationId);
            readChatMessageIdsRef.current.delete(conversationId);
            unreadChatMessageIdsRef.current.delete(conversationId);
            setUnreadChats((previous) => {
              if (!previous[conversationId]) return previous;
              const next = { ...previous };
              delete next[conversationId];
              return next;
            });
          }
        });
        conversationIds = [...nextIds];
        chatBookingIdsCacheRef.current = {
          userId: String(userId),
          role,
          ids: conversationIds,
        };
        attachListeners(conversationIds);
      } catch (error) {
        if (!cancelled) {
          console.warn(
            "Unable to refresh Firestore chat unread bookings; keeping cached listeners:",
            error?.response?.data || error?.message
          );
        }
      } finally {
        chatBookingsInFlightRef.current.delete(fetchKey);
      }
    };

    const debounceBookingRefresh = () => {
      if (chatBookingRefreshTimerRef.current) {
        clearTimeout(chatBookingRefreshTimerRef.current);
      }
      chatBookingRefreshTimerRef.current = setTimeout(() => {
        chatBookingRefreshTimerRef.current = null;
        fetchMyBookings({ force: false });
      }, 1000);
    };

    if (userId) {
      refreshChatBookingsRef.current = debounceBookingRefresh;
      if (conversationIds.length > 0) attachListeners(conversationIds);
      const cacheIsCurrent =
        String(cachedBookings.userId) === String(userId) &&
        cachedBookings.role === role;
      if (!cacheIsCurrent) fetchMyBookings({ force: true });
    } else {
      chatBookingIdsCacheRef.current = { userId: null, role: null, ids: [] };
      setUnreadChats({});
      chatMessageIdsRef.current.clear();
      readChatMessageIdsRef.current.clear();
      unreadChatMessageIdsRef.current.clear();
    }

    return () => {
      cancelled = true;
      if (refreshChatBookingsRef.current === debounceBookingRefresh) {
        refreshChatBookingsRef.current = null;
      }
      if (chatBookingRefreshTimerRef.current) {
        clearTimeout(chatBookingRefreshTimerRef.current);
        chatBookingRefreshTimerRef.current = null;
      }
      unsubscribeListeners.forEach((unsubscribe) => unsubscribe());
    };
  }, [userId, user?.role]);

  useEffect(() => {
    if (!userId) return undefined;

    const interval = setInterval(() => {
      if (AppState.currentState === "active") {
        fetchNotifications({ silent: true });
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [userId, fetchNotifications]);

  // تعليم إشعار كمقروء وتحديث الواجهة والعداد محلياً فوراً لمنع استدعاء API إضافي
  const markAsRead = useCallback(async (notificationId) => {
    const stringId = String(notificationId);
    setNotifications((prev) =>
      prev.map((n) => (n.id === stringId ? { ...n, isRead: true, read: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      await markNotificationAsRead(stringId);
    } catch (error) {
      console.log("Failed to sync markAsRead:", error?.message);
    }
  }, []);

  // تعليم الكل كمقروء وتصفير العداد محلياً
  const markAllRead = useCallback(async () => {
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, isRead: true, read: true }))
    );
    setUnreadCount(0);

    try {
      await markAllNotificationsAsRead();
    } catch (error) {
      console.log("Failed to sync markAllRead:", error?.message);
    }
  }, []);

  // السحب للتحديث اليدوي في شاشة الإشعارات
  const refresh = useCallback(() => {
    setRefreshing(true);
    fetchNotifications({ force: true, refreshingRequest: true });
  }, [fetchNotifications]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      refreshing,
      socket,
      socketConnected,
      unreadChatCount,
      setActiveChatConversationId,
      markChatConversationRead,
      refresh,
      fetchNotifications,
      markAsRead,
      markAllRead,
      markAllAsRead: markAllRead,
    }),
    [
      notifications,
      unreadCount,
      loading,
      refreshing,
      socket,
      socketConnected,
      unreadChatCount,
      setActiveChatConversationId,
      markChatConversationRead,
      refresh,
      fetchNotifications,
      markAsRead,
      markAllRead,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  return useContext(NotificationContext);
}
