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
import { AppColors } from "../../styles/colors";

const THEME = {
  primary: AppColors.primary,
  primaryLight: AppColors.primaryLight,
  primaryBorder: AppColors.primaryBorder,
  charcoal: AppColors.text,
  muted: AppColors.textSubtle,
  bg: AppColors.backgroundLavender,
  border: AppColors.border,
  gold: AppColors.goldDark,
  card: AppColors.white,
};

/* ------------------------------------------------------------------ */
/* أسماء الشاشات في Navigators التطبيق                                */
/* ------------------------------------------------------------------ */
const SCREENS = {
  chat: "ChatScreen",
  bookingDetails: "BookingDetails",
  noShow: "NoShowResponse",
  offers: "Offers",
  requestDetails: "RequestDetails",
  verification: "Verification",
  clientHome: "HomeMain",
  clientFallback: "ClientRequests",
  stylistHome: "CompanionHome",
};

const STYLIST_ROLES = ["stylist", "companion", "helper"];

// اسم افتراضي محايد عندما لا يتوفر اسم الطرف الآخر
const NEUTRAL_PARTY = "الطرف الآخر";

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
/* الترجمة الشاملة لرسائل الإشعارات (بصيغة محايدة تناسب المذكر والمؤنث) */
/*                                                                    */
/* ملاحظة: بعض العبارات هنا تُستخدم أيضاً في التعرّف على نوع الإشعار   */
/* داخل resolveTarget، فلا تحذف هذه الكلمات من العناوين:              */
/*  - "قبول عرض"  - "بدأت الجلسة"  - "عدم حضور"  - "حسم"  - "إغلاق"   */
/*  - "تم تسجيل الوصول"                                               */
/* ------------------------------------------------------------------ */
const AR_COPY = {
  "new styling request": {
    title: "طلب تنسيق جديد",
    message: "وصلك طلب تنسيق جديد، يمكنك مراجعة التفاصيل والرد من هنا.",
  },
  "new direct request": {
    title: "طلب مرافقة مباشر",
    message: "وصلك طلب مرافقة مباشر جديد.",
  },
  "new open request near you": {
    title: "طلب مرافقة متاح جديد",
    message: "يوجد طلب جديد متاح لتقديم عرضك عليه بالقرب من منطقتك.",
  },
  "request accepted": {
    title: "تم قبول طلبك",
    message: "تمت الموافقة على طلبك! يمكنك الآن إتمام خطوات الحجز.",
  },
  "request declined": {
    title: "تم رفض طلبك",
    message: "تعذر قبول طلبك هذه المرة.",
  },
  "new offer received": {
    title: "عرض جديد",
    message: "وصلك عرض سعر جديد على طلبك.",
  },
  "new offer": {
    title: "عرض جديد",
    message: "وصلك عرض سعر جديد على طلبك.",
  },
  "offer accepted! booking confirmed": {
    title: "تم قبول عرضك بنجاح!",
    message: "تم اعتماد عرضك وتحديد موعد الجلسة وفتح محادثة التنسيق.",
  },
  "offer accepted": {
    title: "تم قبول عرضك بنجاح!",
    message: "تم اعتماد عرضك وتأكيد الحجز.",
  },
  "booking confirmed": {
    title: "تم تأكيد الحجز",
    message: "تم تأكيد موعد جلستك بنجاح، والمحادثة متاحة الآن للتواصل.",
  },
  "offer declined": {
    title: "تم رفض عرضك",
    message: "لم يتم قبول عرضك هذه المرة.",
  },
  "stylist checked in": {
    title: "تم تسجيل الوصول",
    message: "تم تسجيل وصول {stylistName} إلى نقطة اللقاء.",
  },
  "client checked in": {
    title: "تم تسجيل الوصول",
    message: "تم تسجيل وصول الطرف الآخر إلى نقطة اللقاء.",
  },
  "session started": {
    title: "بدأت الجلسة",
    message: "بدأت جلسة التنسيق والمرافقة الآن بنجاح.",
  },
  "styling session started": {
    title: "بدأت جلسة التنسيق",
    message: "بدأت جلسة التنسيق والمرافقة الآن بنجاح.",
  },
  "your session has started": {
    title: "بدأت جلستك الآن",
    message: "تم تأكيد حضور الطرفين وبدأت جلسة المرافقة بنجاح.",
  },
  "payment secured in escrow": {
    title: "تم تأكيد الدفع",
    message: "تم تأمين المبلغ بنجاح. المحادثة مفتوحة الآن لمتابعة تفاصيل موعدك.",
  },
  "payment succeeded": {
    title: "تمت عملية الدفع بنجاح",
    message: "تم حفظ المبلغ في حساب الضمان، ويمكنك الآن التواصل عبر المحادثة.",
  },
  "payment failed": {
    title: "فشلت عملية الدفع",
    message: "لم تنجح محاولة الدفع. يرجى التحقق من وسيلة الدفع وإعادة المحاولة.",
  },
  "payout released": {
    title: "تم تحويل مستحقاتك",
    message: "تم تحويل أرباح الجلسة إلى محفظتك بنجاح.",
  },
  "refund processed": {
    title: "تم استرداد المبلغ",
    message: "تمت معالجة استرداد حجزك وفق سياسة الإلغاء.",
  },
  "styling session completed": {
    title: "اكتملت جلسة التنسيق",
    message: "انتهت جلستك! يمكنك الآن تقييم تجربتك.",
  },
  "session completed": {
    title: "اكتملت الجلسة",
    message: "اكتملت جلسة المرافقة بنجاح.",
  },
  "new review received": {
    title: "تقييم جديد",
    message: "وصلك تقييم جديد بعد جلستك الأخيرة.",
  },
  "booking cancelled": {
    title: "تم إلغاء الحجز",
    message: "تم إلغاء موعد الحجز المجدول مسبقاً.",
  },
  "booking canceled": {
    title: "تم إلغاء الحجز",
    message: "تم إلغاء موعد الحجز المجدول مسبقاً.",
  },
  "no-show reported": {
    title: "بلاغ عدم حضور",
    message: "تم تقديم بلاغ بعدم حضورك. يرجى الرد لتوضيح الموقف تجنباً لاحتساب أي غرامات.",
  },
  "no-show resolved": {
    title: "تم حسم بلاغ عدم الحضور",
    message: "تمت مراجعة البلاغ وحسمه بنجاح.",
  },
  "dispute raised": {
    title: "تم فتح نزاع على الحجز",
    message: "تم فتح بلاغ نزاع وجاري مراجعته من قبل الإدارة.",
  },
  "new message": {
    title: "رسالة جديدة",
  },
  "identity verification approved": {
    title: "تم توثيق هويتك",
    message: "تم التحقق من مستنداتك ويمكنك الآن استخدام جميع المزايا.",
  },
  "verification approved": {
    title: "تم توثيق هويتك",
    message: "تم التحقق من مستنداتك ويمكنك الآن استخدام جميع المزايا.",
  },
  "verification rejected": {
    title: "تعذّر توثيق المستندات",
    message: "يرجى مراجعة سبب الرفض وإعادة رفع مستندات الهوية بوضوح.",
  },
  "verification action required": {
    title: "التوثيق يحتاج إجراءً منك",
    message: "يرجى مراجعة مستندات الهوية لإتمام التوثيق.",
  },
  "upcoming styling session reminder": {
    title: "تذكير بجلسة تسوق قادمة",
    message: "لديك موعد جلسة مرافقة وتنسيق قادمة مجدولة.",
  },
  "session reminder": {
    title: "تذكير بموعد الجلسة",
    message: "اقترب موعد جلسة المرافقة القادمة الخاصة بك.",
  },
  "cash payment verified": {
    title: "تم تأكيد الدفع النقدي",
    message: "تم تأكيد استلام الدفع النقدي للجلسة بنجاح.",
  },
};

function findArabicCopy(rawTitle = "") {
  if (!rawTitle || typeof rawTitle !== "string") return null;
  const normalized = rawTitle
    .trim()
    .toLowerCase()
    .replace(/[!.,؟?]+$/g, "")
    .replace(/\s+/g, " ");

  if (AR_COPY[normalized]) return AR_COPY[normalized];

  // مطابقة مرنة للعناوين التي تحتوي على نصوص ديناميكية من السيرفر
  if (normalized.includes("session") && normalized.includes("start")) {
    return AR_COPY["session started"];
  }
  if (normalized.includes("session") && normalized.includes("complet")) {
    return AR_COPY["session completed"];
  }
  if (normalized.includes("checked in") || normalized.includes("check in")) {
    return AR_COPY["stylist checked in"];
  }
  if (normalized.includes("offer accepted")) {
    return AR_COPY["offer accepted! booking confirmed"];
  }
  if (normalized.includes("new offer")) {
    return AR_COPY["new offer received"];
  }
  if (normalized.includes("new message")) {
    return AR_COPY["new message"];
  }
  if (normalized.includes("booking") && normalized.includes("cancel")) {
    return AR_COPY["booking cancelled"];
  }
  if (normalized.includes("payment") && (normalized.includes("succeed") || normalized.includes("secured") || normalized.includes("confirm"))) {
    return AR_COPY["payment secured in escrow"];
  }
  if (normalized.includes("no-show") || normalized.includes("no show")) {
    return normalized.includes("resolv")
      ? AR_COPY["no-show resolved"]
      : AR_COPY["no-show reported"];
  }
  if (normalized.includes("reminder")) {
    return AR_COPY["upcoming styling session reminder"];
  }

  return null;
}

function translateBodyText(bodyText = "", stylistName = NEUTRAL_PARTY) {
  if (!bodyText || typeof bodyText !== "string") return "";
  // إذا كان النص بالعربية بالفعل نرجعه كما هو
  if (/[\u0600-\u06FF]/.test(bodyText)) return bodyText;

  const lower = bodyText.toLowerCase();

  if (lower.includes("session") && lower.includes("start")) {
    return "بدأت جلسة التنسيق والمرافقة الآن بنجاح.";
  }
  if (lower.includes("session completed")) {
    return "اكتملت الجلسة بنجاح! يمكنك الآن تقييم تجربتك.";
  }
  if (lower.includes("checked in") || lower.includes("arrived")) {
    return `تم تسجيل وصول ${stylistName} إلى موقع اللقاء.`;
  }
  if (lower.includes("confirmed cash payment")) {
    const match = bodyText.match(/\d+/);
    const amount = match ? `بقيمة ${match[0]} ج.م ` : "";
    return `تم تأكيد الدفع النقدي ${amount}لهذه الجلسة بنجاح.`;
  }
  if (lower.includes("your session was closed due to non-attendance")) {
    return "تم إغلاق الجلسة لعدم حضور الطرف الآخر. تم استرداد مستحقاتك دون أي رسوم.";
  }
  if (lower.includes("upcoming appointment") || lower.includes("upcoming session") || lower.includes("starts in")) {
    const timeMatch = bodyText.match(/\d{1,2}:\d{2}/);
    const timeStr = timeMatch ? `في تمام الساعة ${timeMatch[0]}` : "قريباً";
    return `لديك موعد جلسة قادمة ${timeStr}.`;
  }
  if (lower.includes("accepted your offer") || lower.includes("booking is confirmed")) {
    return "تم قبول عرضك وتأكيد الحجز! يمكنك الآن التواصل عبر المحادثة.";
  }
  if (lower.includes("declined your offer") || lower.includes("rejected your offer")) {
    return "لم يتم قبول عرضك هذه المرة.";
  }
  if (lower.includes("sent you a new offer") || lower.includes("submitted an offer")) {
    return "وصلك عرض سعر جديد على طلبك.";
  }
  if (lower.includes("sent you a styling request") || lower.includes("new styling request")) {
    return "وصلك طلب تنسيق جديد، يمكنك مراجعة التفاصيل والرد من هنا.";
  }
  if (lower.includes("cancel")) {
    return "تم إلغاء الحجز أو الطلب المجدول مسبقاً.";
  }
  if (lower.includes("escrow") || lower.includes("payment") && lower.includes("success")) {
    return "تم تأمين مبلغ الحجز بنجاح، والمحادثة مفتوحة الآن.";
  }
  if (lower.includes("left you a review") || lower.includes("new review")) {
    return "وصلك تقييم جديد على جلستك الأخيرة.";
  }

  return bodyText;
}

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
    /وصل المرافق|وصل المنسق|وصل العميل|تم تسجيل الوصول|بدأت الجلسة/.test(`${title} ${notification.title || ""}`);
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

  const isOfferAccepted = title.startsWith("offer accepted") || /offer accepted|تم قبول عرض/i.test(title);

  const bookingId =
    !isOfferAccepted &&
    (explicitBookingId ||
      ((BOOKING_TYPES.has(type) || isRequestClosure || isCheckInNotification) &&
        !isRequestEntity &&
        (isCheckInNotification || isConfirmedBooking)
        ? related
        : null));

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
    isOfferAccepted ||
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

    if (!completedBookingId) return fallback;

    return {
      screen: SCREENS.bookingDetails,
      params: {
        bookingId: completedBookingId,
        id: completedBookingId,
      },
    };
  }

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
          NEUTRAL_PARTY,
        recipientAvatar:
          data.senderAvatar ||
          data.clientAvatar ||
          data.sender?.avatar ||
          data.sender?.profileImage ||
          null,
      },
    };
  }

  if (isOfferAccepted || isRequestEntity) {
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

  if (type === "offer" && !isStylist) {
    const targetRequestId = explicitRequestId || (data.requestId ? asId(data.requestId) : null);
    if (targetRequestId) {
      return { screen: SCREENS.offers, params: { requestId: targetRequestId } };
    }
    return fallback;
  }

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

  if (type === "verification") {
    return { screen: SCREENS.verification, params: { fromProfile: true } };
  }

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

  const currentNotifications = useMemo(
    () =>
      notifications.map((n) => {
        const raw = n.raw || n;
        const originalTitle = String(raw.title || n.title || "");
        const rawBody = n.message || n.body || raw.body || raw.message || "";
        const copy = findArabicCopy(originalTitle);

        const data = {
          ...toObject(raw.data),
          ...toObject(raw.metadata),
          ...toObject(raw.params),
        };

        const stylistName =
          data.stylistName ||
          data.companionName ||
          data.senderName ||
          data.helperName ||
          data.stylist?.name ||
          data.user?.name ||
          NEUTRAL_PARTY;

        const notificationType = String(raw.type || n.type || "")
          .toLowerCase()
          .replace(/[_-]+/g, " ");
        const combinedLower = `${notificationType} ${originalTitle} ${rawBody}`.toLowerCase();

        const isSessionStarted =
          /session\s*(?:has\s*)?start(?:ed)?|بدأت الجلسة|بدأت جلستك/.test(combinedLower);

        const checkInNotification =
          !isSessionStarted &&
          (/\bcheck(?:ed)?\s*in\b/.test(notificationType) ||
            /check[\s_-]*in|checked[\s_-]*in|وصل المرافق|وصل المنسق|تم تسجيل الوصول/.test(combinedLower));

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

        let finalTitle = copy?.title || originalTitle;
        if (isSessionStarted && !copy) {
          finalTitle = "بدأت الجلسة";
        } else if (!/[\u0600-\u06FF]/.test(finalTitle) && finalTitle) {
          // أي عنوان إنجليزي غير معروف من السيرفر يتحول لعنوان عربي عام
          finalTitle = "تنبيه جديد";
        }

        let finalMessage;
        if (isSessionStarted) {
          finalMessage = "بدأت جلسة التنسيق والمرافقة الآن بنجاح.";
        } else if (checkInNotification) {
          finalMessage = ["in-progress", "ongoing"].includes(bookingStatus)
            ? "بدأت الجلسة بنجاح"
            : "تم تسجيل وصول أحد الطرفين، في انتظار اكتمال الوصول";
        } else if (copy?.message) {
          finalMessage = copy.message;
        } else {
          finalMessage = translateBodyText(rawBody, stylistName);
        }

        if (finalMessage.includes("{stylistName}")) {
          finalMessage = finalMessage.replace(/\{stylistName\}/g, stylistName);
        }

        return {
          ...n,
          raw,
          title: finalTitle,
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
    const notifId = notification.id || notification._id;
    const alreadyRead = notification.isRead === true || notification.read === true;
    if (notifId && !alreadyRead && markAsRead) {
      Promise.resolve(markAsRead(notifId)).catch((e) =>
        console.log("Mark as read error:", e?.message)
      );
    }

    const raw = notification.raw || notification;
    const notificationData = {
      ...toObject(raw.data),
      ...toObject(raw.params),
      ...toObject(notification.data),
      ...toObject(notification.params),
    };

    const type = String(notification.type || raw.type || "").toLowerCase();
    const title = String(raw.title || notification.title || "").toLowerCase();

    const bookingId =
      asId(notification.bookingId) ||
      asId(raw.bookingId) ||
      asId(notificationData.bookingId) ||
      asId(notification.params?.bookingId) ||
      asId(notification.params?.id) ||
      asId(notificationData.id) ||
      asId(notification.relatedEntityId) ||
      asId(raw.relatedEntityId);

    const isBookingRelated =
      type === "booking" ||
      title.includes("offer accepted") ||
      title.includes("session started") ||
      title.includes("قبول عرض") ||
      title.includes("بدأت الجلسة");

    if (isBookingRelated && bookingId) {
      navigation.navigate(SCREENS.bookingDetails, {
        bookingId: String(bookingId),
        id: String(bookingId),
      });
      return;
    }

    const resolvedTarget = resolveTarget(notification, isStylist, user);
    navigation.navigate(resolvedTarget.screen, resolvedTarget.params);
  };

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(isStylist ? SCREENS.stylistHome : SCREENS.clientHome);
    }
  };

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

          {currentNotifications.length === 0 && (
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
  unreadBadgeNumber: { color: AppColors.white, fontSize: 12, fontWeight: "800" },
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