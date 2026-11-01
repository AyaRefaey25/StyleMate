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

export function NotificationProvider({ children }) {
  const { user } = useContext(AuthContext);
  const userId = user?._id || user?.id || null;

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);

  const lastFetchRef = useRef(0);
  const inFlightRef = useRef(null);
  const socketNotificationIdsRef = useRef(new Set());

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
      socketNotificationIdsRef.current.clear();
      return;
    }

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



















