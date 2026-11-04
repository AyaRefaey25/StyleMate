import React, { useContext, useMemo, useState } from "react";
import {
  ScrollView,
  Text,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  View,
  TouchableOpacity,
  StatusBar,
  Platform,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthContext } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";
import NotificationSection from "../../components/Notifications/NotificationSection";

const THEME = {
  primary: "#7C313D",
  primaryLight: "#FAF3F5",
  primaryBorder: "#EAD7DC",
  charcoal: "#1F1A1B",
  muted: "#8A8183",
  bg: "#FAF8FC",
  border: "#EDE8E3",
  gold: "#9E7844",
  card: "#FFFFFF",
};

/* ------------------------------------------------------------------ */
/* أسماء الشاشات في Navigators التطبيق                                */
/* ------------------------------------------------------------------ */
const SCREENS = {
  chat: "ChatScreen",
  bookingDetails: "BookingDetails",
  noShow: "NoShowResponse",
  offers: "Offers", // شاشة قائمة عروض الطلب للعميل
  requestDetails: "RequestDetails",
  verification: "Verification",
  clientHome: "HomeMain",
  clientFallback: "ClientRequests",
  stylistHome: "CompanionHome",
};

const STYLIST_ROLES = ["stylist", "companion", "helper"];

// أنواع الإشعارات التي relatedEntityId فيها = معرف الحجز
const BOOKING_TYPES = new Set([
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
const REQUEST_CLOSED_TYPES = new Set([
  "booking_canceled",
  "booking_cancelled",
  "request_canceled",
  "request_cancelled",
  "request_rejected",
  "request_declined",
]);

/* ------------------------------------------------------------------ */
/* الترجمة الشاملة: المفتاح هو عنوان الإشعار القادم من السيرفر        */
/* ------------------------------------------------------------------ */
const AR_COPY = {
  "New Styling Request": {
    title: "طلب تنسيق ",
    message: "وصلك طلب تنسيق جديد من أحد العملاء.",
  },
  "New Open Request Near You": {
    title: "طلب مرافقة متاح جديد",
    message: "يوجد طلب جديد متاح لتقديم عرضك عليه بالقرب من منطقتك.",
  },
  "Request Declined": {
    title: "تم رفض طلبك",
    message: "لم يتمكن خبير المظهر من قبول طلبك.",
  },
  "New Offer Received": {
    title: "عرض جديد",
    message: "قدم لك المنسق عرض سعر جديد على طلبك.",
  },
  "Offer Accepted! Booking Confirmed": {
    title: "تم قبول عرضك بنجاح! ",
    message: "قام العميل باعتماد عرضك وتم تحديد موعد الجلسة وفتح محادثة التنسيق.",
  },
  "Offer Declined": {
    title: "تم رفض عرضك",
    message: "لم يقبل العميل عرضك هذه المرة.",
  },
  "Stylist Checked In": {
    title: "وصل المرافق",
    message: "سجّل {stylistName} حضوره وبدأت جلسة التنسيق والمرافقة الآن.",
  },
  "Payment Secured in Escrow": {
    title: "تم تأكيد الدفع  ",
    message: "تم تأمين المبلغ بنجاح  . المحادثة مفتوحة الآن لمتابعة تفاصيل موعدك.",
  },
  "Payment Succeeded": {
    title: "تمت عملية الدفع بنجاح",
    message: "تم حفظ مبلغك في حساب الضمان ويمكنك الآن مراسلة خبير المظهر.",
  },
  "Payment Failed": {
    title: "فشلت عملية الدفع",
    message: "لم تنجح محاولة الدفع. يرجى التحقق من وسيلة الدفع وإعادة المحاولة.",
  },
  "Refund Processed": {
    title: "تم استرداد المبلغ",
    message: "تمت معالجة استرداد حجزك وفق سياسة الإلغاء.",
  },
  "Styling Session Completed": {
    title: "اكتملت جلسة التنسيق",
    message: "انتهت جلستك! شاركنا تجربتك بتقييم خبير المظهر.",
  },
  "Session Completed": {
    title: "اكتملت الجلسة",
    message: "اكتملت جلسة المرافقة بنجاح.",
  },
  "Booking Cancelled": {
    title: "تم إلغاء الحجز",
    message: "تم إلغاء موعد الحجز المجدول مسبقاً.",
  },
  "No-Show Reported": {
    title: "بلاغ عدم حضور",
    message: "أبلغ الطرف الآخر عن عدم حضورك. يرجى الرد لتوضيح موقفك تجنباً لاحتساب أي غرامات.",
  },
  "No-Show Resolved": {
    title: "تم حسم بلاغ عدم الحضور",
    message: "تمت مراجعة البلاغ وحسمه بنجاح.",
  },
  "Dispute Raised": {
    title: "تم فتح نزاع على الحجز",
    message: "تم فتح بلاغ نزاع وجاري مراجعته من قبل الإدارة.",
  },
  "New Message": {
    title: "رسالة جديدة",
  },
  "Identity Verification Approved": {
    title: "تم توثيق هويتك",
    message: "تم التحقق من مستنداتك ويمكنك الآن استخدام جميع المزايا.",
  },
  "Verification Action Required": {
    title: "التوثيق يحتاج إجراءً منك",
    message: "يرجى مراجعة مستندات الهوية لإتمام التوثيق.",
  },
  "Upcoming Styling Session Reminder": {
    title: "تذكير بجلسة تسوق قادمة",
    message: "لديك موعد جلسة مرافقة وتنسيق قادمة مجدولة.",
  },
  "Cash Payment Verified": {
    title: "تم تأكيد الدفع النقدي",
    message: "تم تأكيد استلام الدفع النقدي للجلسة بنجاح.",
  },
};

/* ------------------------------------------------------------------ */
/* دالة ذكية لترجمة النصوص الفرعية إذا وردت بالإنجليزية من الباك إند    */
/* ------------------------------------------------------------------ */
function translateBodyText(bodyText = "") {
  if (!bodyText || typeof bodyText !== "string") return "";
  const lower = bodyText.toLowerCase();

  if (lower.includes("session completed successfully")) {
    return "اكتملت الجلسة بنجاح! شاركنا تجربتك بتقييم الطرف الآخر.";
  }
  if (lower.includes("confirmed cash payment")) {
    const match = bodyText.match(/\d+/);
    const amount = match ? `بقيمة ${match[0]} ج.م ` : "";
    return `تم تأكيد الدفع النقدي ${amount}لهذه الجلسة بنجاح.`;
  }
  if (lower.includes("your session was closed due to non-attendance")) {
    return "تم إغلاق الجلسة لعدم حضور المنسق. تم استرداد مستحقاتك دون أي رسوم.";
  }
  if (lower.includes("you have an upcoming appointment")) {
    const timeMatch = bodyText.match(/\d{1,2}:\d{2}/);
    const timeStr = timeMatch ? `في تمام الساعة ${timeMatch[0]}` : "";
    return `لديك موعد جلسة قادمة ${timeStr}.`;
  }

  return bodyText;
}

/* ------------------------------------------------------------------ */
/* أدوات مساعدة                                                       */
/* ------------------------------------------------------------------ */
const asId = (value) => {
  if (!value) return null;
  if (typeof value === "object") {
    const id = value.id || value._id;
    return asId(id);
  }
  const id = String(value).trim();
  return id && !["undefined", "null"].includes(id.toLowerCase()) ? id : null;
};

const toObject = (value) => {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof value === "object" && !Array.isArray(value) ? value : {};
};

function groupNotificationsByDate(notifications) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const isSameDay = (timestamp, ref) => {
    if (!timestamp) return false;
    const d = new Date(timestamp);
    return (
      d.getDate() === ref.getDate() &&
      d.getMonth() === ref.getMonth() &&
      d.getFullYear() === ref.getFullYear()
    );
  };
// دالة استخراج الاسم والتعويض الذكي في النصوص
function formatDynamicMessage(template = "", rawData = {}) {
  const stylistName =
    rawData.stylistName ||
    rawData.companionName ||
    rawData.senderName ||
    rawData.helperName ||
    rawData.stylist?.name ||
    rawData.user?.name ||
    "المرافق";

  return template.replace(/\{stylistName\}/g, stylistName);
}
  const todayList = [];
  const yesterdayList = [];
  const earlierList = [];

  notifications.forEach((n) => {
    if (isSameDay(n.createdAt, today)) todayList.push(n);
    else if (isSameDay(n.createdAt, yesterday)) yesterdayList.push(n);
    else earlierList.push(n);
  });

  return { todayList, yesterdayList, earlierList };
}

function unreadMessage(count) {
  if (count === 1) return "لديك تنبيه جديد يتطلب اهتمامك";
  if (count === 2) return "لديك تنبيهان جديدان يتطلبان اهتمامك";
  if (count <= 10) return `لديك ${count} تنبيهات جديدة تتطلب اهتمامك`;
  return `لديك ${count} تنبيهاً جديداً يتطلب اهتمامك`;
}

/* ------------------------------------------------------------------ */
/* تحديد وجهة الإشعار (دالة نقية ومباشرة بدون استدعاءات شبكة)         */
/* ------------------------------------------------------------------ */
function resolveTarget(notification, isStylist, user) {
  const raw = notification.raw || notification;
  const fallback = {
    screen: isStylist ? SCREENS.stylistHome : SCREENS.clientFallback,
    params: undefined,
  };

  const notificationData = toObject(notification.data);
  const data = {
    ...toObject(raw.data),
    ...toObject(raw.metadata),
    ...toObject(raw.params),
    ...notificationData,
  };

  const rawType = String(raw.type || notification.type || "");
  const type = rawType.toLowerCase();
  const title = String(raw.title || "").toLowerCase();
  const noShowLabel = `${type} ${title} ${raw.body || raw.message || ""} ${
    notification.title || ""
  } ${notification.message || ""}`.toLowerCase();
  const isNoShowNotification =
    /^(?:no[-_ ]?show)(?:[-_ ]?pending)?$/.test(type) ||
    /no[-_ ]show|عدم حضور|عدم الحضور|بلاغ غياب/.test(noShowLabel);
  const isCheckInNotification =
    /(?:check[\s_-]*in|checked[\s_-]*in)/i.test(`${type} ${title}`) ||
    /وصل المرافق|وصل المنسق/.test(title);
  const completionLabel = `${rawType} ${raw.title || ""} ${raw.body || raw.message || ""} ${
    notification.title || ""
  } ${notification.message || ""}`
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .toLowerCase();
  const isBookingCompletion =
    /(session|booking).*(complet(?:e|ed|ion))|(complet(?:e|ed|ion)).*(session|booking)/.test(
      completionLabel
    );
  const relatedEntity = raw.relatedEntityId ?? notification.relatedEntityId;
  const related = asId(relatedEntity);
  const relatedType = String(
    typeof relatedEntity === "object" ? relatedEntity?.type || "" : data.relatedType || ""
  ).toLowerCase();
  const relatedStatus = String(
    data.bookingStatus || data.status || raw.bookingStatus || raw.status || ""
  ).toLowerCase();
  const isConfirmedBooking =
    relatedType === "booking" ||
    relatedStatus === "confirmed" ||
    Boolean(asId(data.bookingId ?? data.booking ?? raw.bookingId ?? raw.booking));
  const isRequestEntity =
    relatedType === "request" ||
    type === "request_declined" ||
    type === "request_rejected" ||
    type === "request_canceled" ||
    type === "request_cancelled";

  const explicitBookingId =
    [
      notification.bookingId,
      notificationData.bookingId,
      notificationData.id,
      raw.bookingId,
      data.bookingId,
      data.id,
      data.booking,
      raw.booking,
      notification.params?.bookingId,
      notification.params?.booking,
    ]
      .map(asId)
      .find(Boolean) || null;
  const explicitRequestId = asId(
    data.requestId ??
      data.request ??
      raw.requestId ??
      raw.request ??
      notification.params?.requestId ??
      notification.params?.request
  );
  const explicitEntityId = asId(data.id ?? data.bookingId ?? data.requestId ?? raw.bookingId ?? raw.requestId);
  const explicitConversationId = asId(data.conversationId ?? data.chatId ?? raw.conversationId);
  const visibility = String(data.visibility ?? raw.visibility ?? "").toLowerCase();
  const isRequestClosure =
    REQUEST_CLOSED_TYPES.has(type) ||
    /request.{0,30}(cancel|reject|declin)|(?:cancel|reject|declin).{0,30}request|booking.{0,20}cancel|(?:إلغاء|الغاء|رفض).{0,20}الطلب|(?:إلغاء|الغاء).{0,20}الحجز/i.test(
      title
    );
  const titleIdentifiesOpenRequest =
    title.includes("open request") || title.includes("طلب مرافقة متاح");
  const titleIdentifiesDirectRequest =
    title.includes("new styling request") ||
    title.includes("direct request") ||
    title.includes("طلب تنسيق") ||
    title.includes("طلب موعد مباشر");
  let isDirectRequest;
  if (typeof data.isDirect === "boolean") {
    isDirectRequest = data.isDirect;
  } else if (visibility) {
    isDirectRequest = visibility === "direct";
  } else if (data.targetStylistId || data.stylistId || titleIdentifiesDirectRequest) {
    isDirectRequest = true;
  } else if (titleIdentifiesOpenRequest) {
    isDirectRequest = false;
  }

  // "Offer Accepted" يحمل معرف الطلب وليس الحجز
  const isOfferAccepted = title.startsWith("offer accepted");

  const bookingId =
    explicitBookingId ||
    ((BOOKING_TYPES.has(type) || isRequestClosure || isCheckInNotification) &&
      !isOfferAccepted &&
      !isRequestEntity &&
      (isCheckInNotification || isConfirmedBooking)
      ? related
      : null);
  if (isNoShowNotification) {
    const noShowBookingId =
      bookingId ||
      asId(notification.params?.bookingId ?? notification.params?.id) ||
      asId(notification.targetId) ||
      related;
    if (!noShowBookingId) return fallback;

    const noShowStatuses = [
      data.noShowStatus,
      data.bookingStatus,
      data.status,
      data.booking?.status,
      data.noShowReport?.status,
      data.noShow?.status,
      raw.noShowStatus,
      raw.bookingStatus,
      raw.status,
    ].map((status) =>
      String(status || "").toLowerCase().replace(/[_\s]+/g, "-")
    );
    const isClosedNoShow =
      noShowStatuses.some(
        (status) =>
          ["no-show-client", "no-show-stylist", "resolved", "closed", "completed"].includes(
            status
          ) ||
          status.includes("resolved") ||
          status.includes("closed")
      ) ||
      /^system[-_]no[-_]show[-_](?:client|stylist)$/.test(type) ||
      /(?:resolved|closed|حسم|إغلاق|اغلاق|تم إغلاق)/i.test(noShowLabel);

    const userId = asId(user?._id || user?.id);
    const userRole = isStylist ? "stylist" : "client";
    const partyValues = [
      data.accusedRole,
      data.reportedPartyRole,
      data.respondentRole,
      data.reportedUserRole,
      data.accusedPartyRole,
      data.responseRequiredFrom,
      data.accusedParty,
      data.reportedParty,
      data.respondent,
      raw.accusedRole,
      raw.reportedPartyRole,
      raw.respondentRole,
      raw.reportedUserRole,
      raw.accusedPartyRole,
      raw.accusedParty,
      raw.reportedParty,
      raw.respondent,
    ];
    const partyIds = [
      data.accusedUserId,
      data.reportedPartyId,
      data.respondentId,
      data.reportedUserId,
      data.responseRequiredFromId,
      data.accusedParty?.id || data.accusedParty?._id,
      data.reportedParty?.id || data.reportedParty?._id,
      data.respondent?.id || data.respondent?._id,
      raw.accusedUserId,
      raw.reportedPartyId,
      raw.respondentId,
      raw.reportedUserId,
      raw.accusedParty?.id || raw.accusedParty?._id,
      raw.reportedParty?.id || raw.reportedParty?._id,
      raw.respondent?.id || raw.respondent?._id,
    ]
      .map(asId)
      .filter(Boolean);
    const accusedRole = partyValues
      .map((value) =>
        String(typeof value === "object" ? value?.role || value?.userRole || "" : value || "")
          .toLowerCase()
          .replace(/s$/, "")
      )
      .find((role) => ["client", "customer", "stylist", "companion", "helper"].includes(role));
    const roleMatchesUser =
      accusedRole &&
      ((["client", "customer"].includes(accusedRole) && userRole === "client") ||
        (["stylist", "companion", "helper"].includes(accusedRole) && userRole === "stylist"));
    const idMatchesUser = userId && partyIds.includes(userId);
    const explicitResponseRequest =
      data.requiresResponse === true ||
      data.responseRequired === true ||
      data.actionRequired === true ||
      raw.requiresResponse === true ||
      raw.responseRequired === true ||
      raw.actionRequired === true ||
      /^(?:respond|counter-response|no-show-response)$/.test(
        String(data.action || raw.action || "").toLowerCase()
      ) ||
      /^(?:no[-_]show[-_]pending|no[-_]show[-_]response[-_]required)$/.test(type);
    const callerIsReportedParty =
      Boolean(roleMatchesUser || idMatchesUser) &&
      (!accusedRole || Boolean(roleMatchesUser) || Boolean(idMatchesUser));

    if (!isClosedNoShow && explicitResponseRequest && callerIsReportedParty) {
      return {
        screen: SCREENS.noShow,
        params: {
          bookingId: noShowBookingId,
          requiresResponse: true,
          reportedPartyRole: accusedRole || userRole,
          reportedPartyId: userId,
        },
      };
    }

    return {
      screen: SCREENS.bookingDetails,
      params: { bookingId: noShowBookingId, isNoShowAlert: true },
    };
  }

  const isRequestNotification =
    isRequestEntity ||
    isRequestClosure ||
    type === "request" ||
    type.includes("request") ||
    title.includes("request") ||
    titleIdentifiesOpenRequest ||
    titleIdentifiesDirectRequest;
  const requestId =
    explicitRequestId ||
    (isRequestNotification ? related || asId(notification.targetId) : null);

  if (isBookingCompletion) {
    const completedBookingId =
      explicitBookingId ||
      asId(
        notification.related?.id ??
          notification.related?._id ??
          raw.related?.id ??
          raw.related?._id ??
          data.related?.id ??
          data.related?._id
      ) ||
      asId(data.related ?? raw.related ?? notification.related) ||
      related;

    if (!completedBookingId) {
      return fallback;
    }

    return {
      screen: SCREENS.bookingDetails,
      params: {
        bookingId: completedBookingId,
        id: completedBookingId,
      },
    };
  }

  // 1) رسائل الشات
  if (type === "message") {
    const chatId = explicitConversationId || bookingId;
    if (!chatId) return fallback;
    return {
      screen: SCREENS.chat,
      params: {
        conversationId: chatId,
        bookingId: bookingId || chatId,
        recipientName:
          data.senderName ||
          data.clientName ||
          data.sender?.name ||
          (isStylist ? "العميل" : "خبير المظهر"),
        recipientAvatar:
          data.senderAvatar ||
          data.clientAvatar ||
          data.sender?.avatar ||
          data.sender?.profileImage ||
          null,
      },
    };
  }

  if (isRequestEntity) {
    const targetRequestId = requestId || explicitEntityId || related;
    if (targetRequestId) {
      return {
        screen: SCREENS.requestDetails,
        params: { requestId: targetRequestId, id: targetRequestId },
      };
    }
    return fallback;
  }

  if (isRequestClosure) {
    const closedRequestId = requestId || explicitEntityId;
    if (!isConfirmedBooking && closedRequestId) {
      return {
        screen: SCREENS.requestDetails,
        params: { requestId: closedRequestId, id: closedRequestId },
      };
    }
    if (bookingId && isConfirmedBooking) {
      return {
        screen: SCREENS.bookingDetails,
        params: {
          bookingId,
          id: bookingId,
          requestId: requestId || explicitRequestId || null,
          isCancelled: true,
        },
      };
    }
    return fallback;
  }

  // 3) كل ما له حجز مؤكد: booking / payment / payout / review / dispute
  if (bookingId) {
    return {
      screen: SCREENS.bookingDetails,
      params: {
        bookingId,
        id: bookingId,
        requestId: requestId || explicitRequestId || null,
      },
    };
  }

  // 4) عروض الأسعار للعميل: الذهاب مباشرة لقائمة عروض هذا الطلب
  if (type === "offer" && !isOfferAccepted && !isStylist) {
    const targetRequestId = explicitRequestId || (data.requestId ? asId(data.requestId) : null);
    if (targetRequestId) {
      return { screen: SCREENS.offers, params: { requestId: targetRequestId } };
    }
    return fallback;
  }

  // 5) الطلبات العامة
  if (requestId) {
    return {
      screen: SCREENS.requestDetails,
      params: {
        requestId,
        id: requestId,
        ...(typeof isDirectRequest === "boolean" ? { isDirect: isDirectRequest } : {}),
      },
    };
  }

  // 6) التوثيق
  if (type === "verification") {
    return { screen: SCREENS.verification, params: { fromProfile: true } };
  }

  // 7) المسار البديل
  return fallback;
}

/* ------------------------------------------------------------------ */
/* مكون الشاشة الرئيسي                                                */
/* ------------------------------------------------------------------ */
export default function NotificationsScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const isStylist = STYLIST_ROLES.includes(String(user?.role || "").toLowerCase());

  const {
    notifications = [],
    unreadCount: contextUnreadCount,
    markAsRead,
    markAllRead,
    loading,
    refreshing,
    refresh,
  } = useNotification();

  const [readingAll, setReadingAll] = useState(false);

  // ترجمة العناوين والنصوص ديناميكياً مع الحفاظ على الكائن الأصلي
const currentNotifications = useMemo(
    () =>
      notifications.map((n) => {
        const raw = n.raw || n;
        const originalTitle = String(raw.title || n.title || "");
        const rawBody = n.message || n.body || raw.body || raw.message || "";
        const copy = AR_COPY[originalTitle];

        // 1. استخراج البيانات الإضافية من السيرفر
        const data = {
          ...toObject(raw.data),
          ...toObject(raw.metadata),
          ...toObject(raw.params),
        };

        // 2. البحث عن اسم المرافق الفعلي
        const stylistName =
          data.stylistName ||
          data.companionName ||
          data.senderName ||
          data.helperName ||
          data.stylist?.name ||
          data.user?.name ||
          "المرافق";

        // 3. تجهيز نص الرسالة وتطبيق الاسم ديناميكياً إذا وُجد قالب له
        const notificationType = String(raw.type || n.type || "")
          .toLowerCase()
          .replace(/[_-]+/g, " ");
        const checkInNotification =
          /\bcheck(?:ed)?\s*in\b/.test(notificationType) ||
          /check[\s_-]*in|checked[\s_-]*in|وصل المرافق|وصل المنسق/i.test(
            `${originalTitle} ${rawBody}`
          );
        const bookingStatus = String(
          data.bookingStatus ||
            data.booking?.status ||
            data.status ||
            raw.bookingStatus ||
            raw.booking?.status ||
            raw.status ||
            ""
        )
          .toLowerCase()
          .replace(/[_\s]+/g, "-");
        let finalMessage = checkInNotification
          ? ["in-progress", "ongoing"].includes(bookingStatus)
            ? "بدأت الجلسة بنجاح"
            : "سجل أحد الأطراف وصوله وفي انتظار اكتمال الوصول"
          : copy?.message || translateBodyText(rawBody);
        if (finalMessage.includes("{stylistName}")) {
          finalMessage = finalMessage.replace(/\{stylistName\}/g, stylistName);
        }

        return {
          ...n,
          raw,
          title: copy?.title || originalTitle,
          message: finalMessage,
        };
      }),
    [notifications]
  );

  const unreadCount =
    typeof contextUnreadCount === "number"
      ? contextUnreadCount
      : currentNotifications.filter((n) => n.isRead === false || n.read === false).length;

  const { todayList, yesterdayList, earlierList } = useMemo(
    () => groupNotificationsByDate(currentNotifications),
    [currentNotifications]
  );

  const handleMarkAllRead = async () => {
    if (readingAll || unreadCount === 0) return;
    setReadingAll(true);
    try {
      await markAllRead();
    } catch (err) {
      console.log("Mark all read error:", err?.response?.data || err?.message);
    } finally {
      setReadingAll(false);
    }
  };

  const handlePressNotification = (notification) => {
    console.log("Full Notification Object:", notification);

    // التعليم كمقروء لا يعطّل التنقل
    const notifId = notification.id || notification._id;
    const alreadyRead = notification.isRead === true || notification.read === true;
    if (notifId && !alreadyRead && markAsRead) {
      Promise.resolve(markAsRead(notifId)).catch((e) =>
        console.log("Mark as read error:", e?.message)
      );
    }

    const raw = notification.raw || notification;
    const target = resolveTarget(notification, isStylist, user);
    if (target.screen === SCREENS.noShow) {
      if (!target.params?.bookingId) {
        console.warn("Cannot open no-show notification without a valid booking ID.", notification);
        navigation.navigate(isStylist ? SCREENS.stylistHome : SCREENS.clientFallback);
        return;
      }
      navigation.navigate(target.screen, target.params);
      return;
    }
    if (target.params?.isNoShowAlert) {
      navigation.navigate(SCREENS.bookingDetails, { bookingId: target.params.bookingId });
      return;
    }

    const type = String(notification.type || raw.type || "").toLowerCase();
    const title = String(raw.title || notification.title || "").toLowerCase();
    const action = String(notification.action || raw.action || "").toLowerCase();
    const confirmationLabel = `${type} ${action} ${title}`;
    const isOfferAccepted = /offer accepted|تم قبول عرض/.test(confirmationLabel);
    const isOfferNotification =
      !isOfferAccepted &&
      (type === "offer" || title.includes("offer") || title.includes("عرض"));
    const isBookingDetailsNotification =
      type === "booking" ||
      isOfferAccepted ||
      /(?:booking|session).{0,30}(?:confirm|start)|(?:confirm|start).{0,30}(?:booking|session)|تم تأكيد الحجز|بدأت الجلسة|بدء الجلسة/.test(
        confirmationLabel
      );
    const isConfirmedRequestNotification =
      /(?:request).{0,30}confirm|confirm.{0,30}(?:request)|تم تأكيد الطلب/.test(
        confirmationLabel
      );
    const isNewStylistRequestNotification =
      title.includes("new open request") || title.includes("طلب مرافقة متاح");
    const entityId =
      asId(notification.relatedEntityId) || asId(raw.relatedEntityId);

    if (
      isOfferNotification ||
      isBookingDetailsNotification ||
      isConfirmedRequestNotification ||
      isNewStylistRequestNotification
    ) {
      if (!entityId) {
        console.warn("Notification has no valid relatedEntityId:", notification);
        return;
      }

      if (isOfferNotification) {
        navigation.navigate("OfferDetailsScreen", { offerId: entityId });
      } else if (isBookingDetailsNotification) {
        navigation.navigate(SCREENS.bookingDetails, { bookingId: entityId });
      } else {
        navigation.navigate(SCREENS.requestDetails, {
          requestId: entityId,
          id: entityId,
        });
      }
      return;
    }

    const notificationData = toObject(notification.data);
    const targetId =
      [
        notification.relatedEntityId,
        notification.raw?.relatedEntityId,
        notification.bookingId,
        notification.requestId,
        notificationData.bookingId,
        notificationData.requestId,
        notificationData.id,
        notification.targetId,
      ]
        .map(asId)
        .find(Boolean) || null;
    const resolvedTarget = resolveTarget({ ...notification, targetId }, isStylist, user);
    const targetBookingId =
      resolvedTarget.screen === SCREENS.bookingDetails
        ? asId(resolvedTarget.params?.bookingId ?? resolvedTarget.params?.id ?? targetId)
        : null;

    if (resolvedTarget.screen === SCREENS.bookingDetails && !targetBookingId) {
      console.warn("Cannot open booking notification without a valid booking ID.", {
        type: notification.type,
        relatedEntityId: notification.relatedEntityId ?? notification.raw?.relatedEntityId,
      });
      navigation.navigate(isStylist ? SCREENS.stylistHome : SCREENS.clientFallback);
      return;
    }

    if (resolvedTarget.screen === SCREENS.requestDetails && !resolvedTarget.params?.requestId && targetId) {
      resolvedTarget.params = { ...resolvedTarget.params, requestId: targetId, id: targetId };
    }

    if (__DEV__) {
      console.log("Notification target:", {
        type: notification.type,
        title: notification.raw?.title,
        related: notification.relatedEntityId,
        target: resolvedTarget,
      });
    }

    navigation.navigate(
      resolvedTarget.screen,
      resolvedTarget.screen === SCREENS.bookingDetails
        ? { ...resolvedTarget.params, bookingId: targetBookingId, id: targetBookingId }
        : resolvedTarget.params
    );
  };

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(isStylist ? SCREENS.stylistHome : SCREENS.clientHome);
    }
  };

  const hasNoNotifications = currentNotifications.length === 0;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} activeOpacity={0.7} onPress={handleBack}>
          <Ionicons name="arrow-forward" size={22} color={THEME.charcoal} />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>التنبيهات</Text>
          <View style={styles.headerUnderline} />
        </View>

        {unreadCount > 0 ? (
          <TouchableOpacity
            style={styles.headerActionBtn}
            activeOpacity={0.75}
            onPress={handleMarkAllRead}
            disabled={readingAll}
          >
            {readingAll ? (
              <ActivityIndicator size="small" color={THEME.primary} />
            ) : (
              <>
                <Ionicons name="checkmark-done-outline" size={17} color={THEME.primary} />
                <Text style={styles.headerActionText}>قراءة الكل</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {unreadCount > 0 && (
        <View style={styles.unreadBanner}>
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadBadgeNumber}>{unreadCount}</Text>
          </View>
          <Text style={styles.unreadBannerText}>{unreadMessage(unreadCount)}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={THEME.primary} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={THEME.primary}
              colors={[THEME.primary]}
            />
          }
        >
          {todayList.length > 0 && (
            <NotificationSection
              title="اليوم"
              notifications={todayList}
              onPressNotification={handlePressNotification}
            />
          )}

          {yesterdayList.length > 0 && (
            <NotificationSection
              title="أمس"
              notifications={yesterdayList}
              onPressNotification={handlePressNotification}
            />
          )}

          {earlierList.length > 0 && (
            <NotificationSection
              title="سابقاً"
              notifications={earlierList}
              onPressNotification={handlePressNotification}
            />
          )}

          {hasNoNotifications && (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="notifications-outline" size={32} color={THEME.primary} />
              </View>
              <Text style={styles.emptyTitle}>صندوق التنبيهات هادئ</Text>
              <Text style={styles.emptySub}>
                {isStylist
                  ? "ستصلك إشعارات فورية هنا عند طرح طلبات مرافقة جديدة في منطقتك أو قبول عروضك المقدمة."
                  : "ستصلك إشعارات فورية هنا عند تقديم عروض جديدة على طلباتك أو تحديث حالة حجوزاتك."}
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: Platform.OS === "android" ? 14 : 6,
    paddingBottom: 14,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: THEME.border,
  },
  headerTitleWrap: { alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "800", color: THEME.charcoal },
  headerUnderline: {
    width: 20,
    height: 2.5,
    backgroundColor: THEME.gold,
    borderRadius: 2,
    marginTop: 4,
  },
  headerActionBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: THEME.primaryLight,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  headerActionText: { fontSize: 12, fontWeight: "700", color: THEME.primary },
  headerSpacer: { width: 38 },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 40 },
  unreadBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: THEME.card,
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: THEME.border,
    gap: 10,
  },
  unreadBadge: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadBadgeNumber: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  unreadBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: THEME.charcoal,
    textAlign: "right",
  },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 90,
    paddingHorizontal: 36,
    gap: 10,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: THEME.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  emptyTitle: { fontSize: 17, fontWeight: "800", color: THEME.charcoal },
  emptySub: { fontSize: 13, color: THEME.muted, textAlign: "center", lineHeight: 22 },
});