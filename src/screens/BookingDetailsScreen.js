import React, { useEffect, useState, useCallback, useRef, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  TextInput,
  Platform,
  RefreshControl,
  Linking,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";

import { AuthContext } from "../context/AuthContext";
import { useAppAlert } from "../context/AlertContext";
import {
  getBookingDetails,
  getMyBookings,
  checkInBooking,
  confirmBookingCompletion,
  reviewBooking,
  verifyCashOtp,
} from "../api/bookings";
import { getBookingReview } from "../api/reviews";
import { useUserLocation } from "../hooks/useUserLocation";

import { getArabicErrorMessage } from "../utils/errorMessages";
import { DATE_LOCALE } from "../utils/locale";
import BackButton from "../components/shared/BackButton";
// نسخة التطبيق (demo أو v1) من مكان واحد. في الكود القديم "V1" كان معناها الديمو
import { IS_DEMO } from "../config/appMode";
import { AppColors } from "../styles/colors";

// ارتفاع شريط تنقل المرافق العائم تقريباً (يُستخدم لو React Navigation ما بلّغ بارتفاعه)
const TAB_BAR_FALLBACK = 84;

const C = {
  primary: AppColors.primaryDeep,
  primaryDark: "#4E1222",
  bg: AppColors.cream,
  beige: AppColors.beige,
  mauve: AppColors.borderMauve,
  card: AppColors.white,
  text: AppColors.text,
  muted: AppColors.textMuted,
  border: AppColors.beige,
  gold: "#C8A15A",
  goldSoft: AppColors.beige,
  starEmpty: AppColors.gold,
  danger: "#9B2C2C",
  dangerSoft: AppColors.border,
};

const CASH_OTP_FIELDS = [
  "cashOtpPlain",
  "cashOtp",
  "cashOTP",
  "cashOtpCode",
  "cash_otp",
  "otp",
  "otpCode",
  "verificationCode",
  "verificationOtp",
  "verificationOTP",
  "verification_code",
  "cashVerificationCode",
  "cashVerificationOtp",
];

const getBookingFromResponse = (response) => {
  const payload = response?.data ?? response;
  if (!payload || payload.success === false) return null;
  if (Object.prototype.hasOwnProperty.call(payload, "data")) {
    if (!payload.data) return null;
    if (
      payload.data.success === false ||
      (Object.prototype.hasOwnProperty.call(payload.data, "data") && !payload.data.data)
    ) {
      return null;
    }
    return payload.data.booking || payload.data.data?.booking || payload.data.data || payload.data;
  }
  return payload.booking || payload;
};

const getCashOtpCode = (booking) => {
  const sources = [
    booking,
    booking?.booking,
    booking?.raw,
    booking?.data,
    booking?.data?.booking,
    booking?.payment,
    booking?.paymentDetails,
    booking?.cashPayment,
    booking?.raw?.payment,
    booking?.raw?.data,
    booking?.raw?.booking,
    booking?.raw?.cashPayment,
  ];

  for (const source of sources) {
    if (!source || typeof source !== "object") continue;
    for (const field of CASH_OTP_FIELDS) {
      const value = source[field];
      if (value == null) continue;
      const code = String(value).trim();
      if (/^\d{4}$/.test(code)) return code;
    }
  }
  return null;
};

const getTimestampMs = (value) => {
  if (!value) return null;
  if (typeof value?.toDate === "function") return value.toDate().getTime();
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
};

const hasVerifiedCashPayment = (booking, paymentStatus) => {
  const status = String(
    paymentStatus ||
      booking?.paymentStatus ||
      booking?.raw?.paymentStatus ||
      ""
  ).toUpperCase();
  return Boolean(
    booking?.cashCollectedAt ||
      booking?.cashVerified === true ||
      booking?.raw?.cashVerified === true ||
      ["PAID", "COMPLETED", "SETTLED"].includes(status)
  );
};

const getRouteId = (value) => {
  if (!value) return null;
  if (typeof value === "object") {
    const id = value.id || value._id;
    return id ? String(id) : null;
  }
  return String(value);
};

const getNoShowDetails = (record) =>
  record?.noShowDetails && typeof record.noShowDetails === "object"
    ? record.noShowDetails
    : record?.disputeDetails && typeof record.disputeDetails === "object"
      ? record.disputeDetails
      : record;

const isInProgressStatus = (b) =>
  ["in-progress", "in_progress", "inprogress"].includes(String(b?.status || "").toLowerCase());

const ACTIVE_DISPUTE_STATUSES = new Set([
  "active",
  "open",
  "pending",
  "under-review",
  "in-review",
  "disputed",
  "arbitration",
  "contested",
  "investigation",
  "investigating",
]);
const CLOSED_DISPUTE_STATUSES = new Set([
  "closed",
  "resolved",
  "dismissed",
  "rejected",
  "cancelled",
  "completed",
  "no-show-client",
  "no-show-stylist",
]);

const normalizeDisputeStatus = (value) =>
  String(value || "").toLowerCase().replace(/[_\s]+/g, "-");

const format12h = (value) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  if (!m) return value || "";
  const h24 = Number(m[1]);
  const period = h24 >= 12 ? "مساءً" : "صباحاً";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m[2]} ${period}`;
};

const formatDuration = (minutes) => {
  const m = Number(minutes);
  if (!m || m <= 0) return "";
  if (m < 60) return `${m} دقيقة`;
  if (m % 60 !== 0) return `${Math.round((m / 60) * 10) / 10} ساعة`;
  const h = m / 60;
  if (h === 1) return "ساعة";
  if (h === 2) return "ساعتان";
  if (h <= 10) return `${h} ساعات`;
  return `${h} ساعة`;
};

const formatCountdown = (milliseconds) => {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
};

function InfoCard({ icon, title, tone = "white", compact = false, children }) {
  const tones = {
    white: { bg: C.card, bubble: C.beige, icon: C.primary, title: C.text },
    beige: { bg: C.beige, bubble: AppColors.white, icon: C.primary, title: C.text },
    mauve: { bg: C.mauve, bubble: AppColors.white, icon: C.primary, title: C.text },
    dark: { bg: C.primaryDark, bubble: "rgba(255,255,255,0.14)", icon: C.goldSoft, title: AppColors.white },
  }[tone];

  return (
    <View
      style={[
        styles.card,
        compact && styles.cardCompact,
        { backgroundColor: tones.bg },
        tone === "dark" && styles.cardDark,
      ]}
    >
      <View style={[styles.cardHeader, compact && styles.cardHeaderCompact]}>
        <Text style={[styles.cardTitle, { color: tones.title }]}>{title}</Text>
        <View style={[styles.iconBubble, { backgroundColor: tones.bubble }]}>
          <Ionicons name={icon} size={19} color={tones.icon} />
        </View>
      </View>
      {children}
    </View>
  );
}

function DetailRow({ icon, label, value, action }) {
  return (
    <View style={styles.detailRow}>
      {action}
      <View style={styles.detailTextCol}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
      <View style={styles.detailIcon}>
        <Ionicons name={icon} size={18} color={C.primary} />
      </View>
    </View>
  );
}

function Stars({ value, size = 20, gap = 4 }) {
  return (
    <View style={{ flexDirection: "row", gap }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Ionicons
          key={s}
          name={s <= Number(value) ? "star" : "star"}
          size={size}
          color={s <= Number(value) ? C.gold : C.starEmpty}
        />
      ))}
    </View>
  );
}

export default function BookingDetailsScreen({ navigation, route }) {
  const { user } = useContext(AuthContext);
  const { showAlert } = useAppAlert();
  const { location } = useUserLocation();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useContext(BottomTabBarHeightContext) || 0;
  const routeParams = route?.params || {};
  const routeBookingId = getRouteId(
    routeParams.bookingId ||
      routeParams.id ||
      routeParams.booking ||
      routeParams.booking?.id ||
      routeParams.booking?._id
  );
  const {
    booking: initialBooking,
    isCancelled: cancelledFromNotification,
    isRequest: isRequestHistory,
  } = routeParams;

  const initialEnded =
    ["completed", "fulfilled"].includes(String(initialBooking?.status || "").toLowerCase()) ||
    Boolean(
      initialBooking?.completedAt ||
        initialBooking?.endedAt ||
        initialBooking?.finishedAt ||
        initialBooking?.closedAt
    );

  const [booking, setBooking] = useState(initialBooking || null);
  const [loading, setLoading] = useState(
    !initialBooking && Boolean(routeBookingId) && !isRequestHistory
  );
  const [bookingNotFound, setBookingNotFound] = useState(Boolean(isRequestHistory));
  const [actionLoading, setActionLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [clockNow, setClockNow] = useState(Date.now());
  const [isSessionEnded, setIsSessionEnded] = useState(initialEnded);
  const [frozenEndMs, setFrozenEndMs] = useState(() =>
    initialEnded
      ? getTimestampMs(
          initialBooking?.completedAt ||
            initialBooking?.endedAt ||
            initialBooking?.finishedAt ||
            initialBooking?.closedAt
        ) || Date.now()
      : null
  );
  const [cashOtpSectionY, setCashOtpSectionY] = useState(null);
  const scrollRef = useRef(null);
  const timerRef = useRef(null);
  const [paymentStatus, setPaymentStatus] = useState(
    initialBooking?.paymentStatus || initialBooking?.raw?.paymentStatus || "UNPAID"
  );

  const [localCheckedIn, setLocalCheckedIn] = useState(false);

  const [cashOtp, setCashOtp] = useState("");
  const [verifyingCash, setVerifyingCash] = useState(false);
  const [refreshingCashOtp, setRefreshingCashOtp] = useState(false);
  const [cashOtpPrompt, setCashOtpPrompt] = useState(false);

  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [selectedTags, setSelectedTags] = useState(["ذوق رفيع في التنسيق"]);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [bookingReview, setBookingReview] = useState(null);
  const [reviewStatusLoading, setReviewStatusLoading] = useState(true);

  const feedbackTags = [
    "ذوق رفيع في التنسيق",
    "التزام تام بالمواعيد",
    "مرافقة مريحة ولبقة",
    "نصائح تسوق ذكية",
    "معرفة ممتازة بالمحلات",
    "توفير في الميزانية",
  ];

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const role = String(user?.role || "").toLowerCase();
  const isStylist = ["stylist", "companion", "helper"].includes(role);
  const isClient = !isStylist;

  // شريط التنقل العائم يظهر للمرافق فقط، فنرفع الشريط السفلي فوقه
  const bottomOffset = isStylist
    ? tabBarHeight > 0
      ? tabBarHeight
      : TAB_BAR_FALLBACK + insets.bottom
    : 0;

  const activeBookingId = getRouteId(booking?.id || booking?._id || routeBookingId);

  const requireCashPayment = () => {
    const isPaymentCollected = hasVerifiedCashPayment(booking, paymentStatus);
    if (isPaymentCollected) return true;

    setCashOtpPrompt(true);
    if (cashOtpSectionY != null) {
      scrollRef.current?.scrollTo({ y: Math.max(cashOtpSectionY - 20, 0), animated: true });
    } else {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
    return false;
  };

  useEffect(() => {
    let cancelled = false;

    const loadBooking = async () => {
      if (isRequestHistory) {
        setBooking(null);
        setBookingNotFound(true);
        setLoading(false);
        setReviewStatusLoading(false);
        return;
      }

      if (!activeBookingId) {
        setBookingNotFound(true);
        setLoading(false);
        setReviewStatusLoading(false);
        return;
      }

      setLoading(true);
      setBookingNotFound(false);
      try {
        let data = null;
        try {
          const response = await getBookingDetails(activeBookingId);
          data = getBookingFromResponse(response);
        } catch (initialErr) {
          if (initialErr?.response?.status === 404) {
            try {
              const fallbackRes = await getMyBookings();
              const payload = fallbackRes?.data ?? fallbackRes;
              const bookingsList =
                payload?.data?.bookings ||
                payload?.bookings ||
                payload?.data ||
                (Array.isArray(payload) ? payload : []);

              const matched = bookingsList.find((b) => {
                const bReqId = getRouteId(
                  b.requestId || b.request?._id || b.request?.id || b.request
                );
                const bId = getRouteId(b._id || b.id);
                return bReqId === activeBookingId || bId === activeBookingId;
              });

              if (matched) {
                data = matched;
              }
            } catch (fallbackErr) {
              console.log("Fallback search error:", fallbackErr.message);
            }
          }
        }

        if (cancelled) return;
        if (!data) {
          setBooking(null);
          setBookingNotFound(true);
          setReviewStatusLoading(false);
          return;
        }

        setBooking(data);
        setBookingNotFound(false);
        if (data.paymentStatus) setPaymentStatus(data.paymentStatus);

        const loadedStatus = String(data.status || data.raw?.status || "").toLowerCase();
        const loadedEndMs = getTimestampMs(
          data.completedAt ||
            data.endedAt ||
            data.finishedAt ||
            data.closedAt ||
            data.raw?.completedAt ||
            data.raw?.endedAt
        );
        if (["completed", "fulfilled"].includes(loadedStatus) || loadedEndMs != null) {
          setIsSessionEnded(true);
          setFrozenEndMs((prev) => loadedEndMs ?? prev ?? Date.now());
        }

        setReviewStatusLoading(true);
        try {
          const actualId = getRouteId(data.id || data._id || activeBookingId);
          const review = await getBookingReview(actualId);
          if (!cancelled) setBookingReview(review);
        } catch (error) {
          if (!cancelled) {
            console.log("Error fetching booking review:", error?.response?.data || error.message);
          }
        } finally {
          if (!cancelled) setReviewStatusLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        setBooking(null);
        setBookingNotFound(true);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setReviewStatusLoading(false);
        }
      }
    };

    loadBooking();
    return () => {
      cancelled = true;
    };
  }, [activeBookingId, isRequestHistory]);

  const onRefresh = useCallback(async () => {
    if (!activeBookingId) return;
    setRefreshing(true);
    try {
      const res = await getBookingDetails(activeBookingId);
      const data = getBookingFromResponse(res);
      if (data) {
        setBooking((prev) => ({ ...(prev || {}), ...data }));
        if (data.paymentStatus) setPaymentStatus(data.paymentStatus);
      }
    } catch (err) {
      console.log("Refresh booking error:", err?.response?.status, err?.message);
    } finally {
      setRefreshing(false);
    }
  }, [activeBookingId]);

  const handleRefreshCashOtp = async () => {
    if (!activeBookingId) return;

    setRefreshingCashOtp(true);
    try {
      const res = await getBookingDetails(activeBookingId);
      const data = getBookingFromResponse(res);
      if (!data) {
        throw new Error("The booking details response was empty");
      }

      setBooking((prev) => ({ ...(prev || {}), ...data }));
      if (data.paymentStatus) setPaymentStatus(data.paymentStatus);

      if (!getCashOtpCode(data)) {
        showAlert(
          "الرمز غير متاح",
          "لم يُرجع الخادم رمزاً بعد. يجب تسجيل وصول الطرفين أولاً لبدء الجلسة وتوليد الرمز.",
          { type: "warning" }
        );
      }
    } catch (err) {
      showAlert(
        "تعذر تحديث الرمز",
        getArabicErrorMessage(err, "تعذر تحديث تفاصيل الحجز. تحقق من الاتصال ثم حاول مرة أخرى."),
        { type: "error" }
      );
    } finally {
      setRefreshingCashOtp(false);
    }
  };

  const handleVerifyCashOtp = async () => {
    if (hasActiveDispute) return;
    if (cashOtp.trim().length !== 4) {
      showAlert("تنبيه", "يرجى إدخال رمز التحقق النقدي المكون من 4 أرقام", { type: "warning" });
      return;
    }

    setVerifyingCash(true);
    try {
      const response = await verifyCashOtp(activeBookingId, cashOtp.trim());
      const updatedBooking = getBookingFromResponse(response);
      showAlert("تم بنجاح", "تم تأكيد سداد المبلغ نقداً بنجاح! تم اعتماد الدفع.", { type: "success" });

      setPaymentStatus("PAID");
      setBooking((prev) => ({
        ...(prev || {}),
        ...(updatedBooking || {}),
        paymentStatus: "PAID",
        cashVerified: true,
        cashCollectedAt: updatedBooking?.cashCollectedAt || new Date().toISOString(),
      }));
      setCashOtp("");
      setCashOtpPrompt(false);
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "رمز الكاش غير صحيح أو الجلسة ليست قيد التنفيذ"), {
        type: "error",
      });
    } finally {
      setVerifyingCash(false);
    }
  };

  const handleCheckIn = async () => {
    if (actionLoading || hasActiveDispute) return;
    setActionLoading(true);
    try {
      const res = await checkInBooking(activeBookingId, location || {});
      const serverData = getBookingFromResponse(res);
      if (!serverData) {
        throw new Error("The check-in response was empty");
      }

      let next = { ...(booking || {}), ...serverData };
      const stamp = serverData.checkInAt || new Date().toISOString();

      const myField = isStylist ? "stylistCheckInAt" : "clientCheckInAt";
      if (!next[myField]) next[myField] = stamp;
      setLocalCheckedIn(true);

      const sessionStarted = Boolean(next.clientCheckInAt && next.stylistCheckInAt);

      if (sessionStarted) {
        next = { ...next, status: "in-progress" };
      }

      const wasInProgress = isInProgressStatus(booking);
      setBooking(next);

      if (sessionStarted && !wasInProgress) {
        showAlert("بدأت الجلسة", "تم تسجيل وصول الطرفين، وبدأت الجلسة الآن.", { type: "success" });
      } else if (!sessionStarted) {
        showAlert("تم تسجيل الوصول", "تم تسجيل وصولك بنجاح. في انتظار تسجيل وصول الطرف الآخر.", {
          type: "success",
        });
      }
    } catch (err) {
      showAlert("تنبيه", getArabicErrorMessage(err, "تعذر تسجيل الوصول"), { type: "warning" });
    } finally {
      setActionLoading(false);
    }
  };

  const currentBooking = booking || {};

  const stylistConfirmedEnd = Boolean(
    currentBooking.stylistCompletedAt ||
    currentBooking.stylistConfirmedCompletion ||
    currentBooking.stylistEnded ||
    currentBooking.completedByStylist
  );
  const clientConfirmedEnd = Boolean(
    currentBooking.clientCompletedAt ||
    currentBooking.clientConfirmedCompletion ||
    currentBooking.clientEnded ||
    currentBooking.completedByClient
  );

  const myEndConfirmed = isStylist ? stylistConfirmedEnd : clientConfirmedEnd;
  const counterpartEndConfirmed = isStylist ? clientConfirmedEnd : stylistConfirmedEnd;

  const executeCompletion = async () => {
    if (hasActiveDispute) return;
    if (!requireCashPayment()) return;
    setActionLoading(true);
    try {
      const response = await confirmBookingCompletion(activeBookingId, {});
      const updatedBooking = getBookingFromResponse(response);
      if (!updatedBooking) {
        throw new Error("The completion confirmation response was empty");
      }

      const serverStatus = String(
        updatedBooking.status || updatedBooking.raw?.status || ""
      ).toUpperCase();

      const isFullyCompleted =
        serverStatus === "COMPLETED" ||
        serverStatus === "FULFILLED" ||
        Boolean(
          updatedBooking.completedAt &&
            ((updatedBooking.stylistCompletedAt && updatedBooking.clientCompletedAt) ||
              (updatedBooking.stylistConfirmedCompletion && updatedBooking.clientConfirmedCompletion))
        );

      if (isFullyCompleted) {
        const completedAt =
          updatedBooking.completedAt || updatedBooking.endedAt || new Date().toISOString();
        const completedAtMs = getTimestampMs(completedAt) || Date.now();
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setFrozenEndMs(completedAtMs);
        setClockNow(completedAtMs);
        setIsSessionEnded(true);
        setBooking((prev) => ({
          ...(prev || {}),
          ...updatedBooking,
          status: "COMPLETED",
          completedAt,
        }));

        const completionMessage =
          "أكد الطرفان الانتهاء، وتم إغلاق الحجز واحتساب قيمة الجلسة بنجاح.";
        showAlert("تم إنهاء الجلسة", completionMessage, {
          type: "success",
          confirmText: "حسناً",
          onOk: () => navigation.goBack(),
        });
      } else {
        const myStampField = isStylist ? "stylistCompletedAt" : "clientCompletedAt";
        setBooking((prev) => ({
          ...(prev || {}),
          ...updatedBooking,
          [myStampField]: updatedBooking[myStampField] || new Date().toISOString(),
        }));

        const waitingMessage = isStylist
          ? "تم تسجيل تأكيدك لإنهاء الجلسة بنجاح. في انتظار تأكيد العميل لإغلاق الحجز نهائياً."
          : "تم تسجيل تأكيدك لإنهاء الجلسة بنجاح. في انتظار تأكيد المرافق لإغلاق الحجز نهائياً.";

        showAlert("تم تسجيل التأكيد", waitingMessage, { type: "info" });
      }
    } catch (err) {
      showAlert("تنبيه", getArabicErrorMessage(err, "تعذر إنهاء الجلسة"), { type: "warning" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleComplete = () => {
    if (hasActiveDispute) return;
    if (!requireCashPayment()) return;
    const message =
      remainingSessionMs > 0
        ? "هل تريد إنهاء الجلسة مبكراً؟ بعد تأكيد الطرف الآخر، يُغلق الحجز بالقيمة الكاملة المتفق عليها دون تخفيض بسبب الإنهاء المبكر."
        : "هل انتهت الجلسة بالفعل؟ يتطلب إغلاق الحجز تأكيد الطرفين، وتُحتسب القيمة الكاملة المتفق عليها.";

    showAlert("تأكيد إنهاء الجلسة", message, {
      type: "warning",
      buttons: [
        { text: "تراجع", style: "cancel" },
        { text: "تأكيد  ", onPress: executeCompletion },
      ],
    });
  };

  const handleSubmitReview = async () => {
    if (!rating) {
      showAlert("تنبيه", "يرجى اختيار عدد النجوم", { type: "warning" });
      return;
    }

    setSubmittingReview(true);
    try {
      const fullComment = [selectedTags.join(" • "), comment.trim()]
        .filter(Boolean)
        .join(" - ");

      const response = await reviewBooking(activeBookingId, {
        rating,
        comment: fullComment || "جلسة ممتازة وتنسيق رائع",
      });

      setBookingReview({
        ...(response?.data?.data?.review || response?.data?.review || {}),
        rating: Number(response?.data?.data?.review?.rating || response?.data?.review?.rating || rating),
        comment:
          response?.data?.data?.review?.comment ||
          response?.data?.review?.comment ||
          fullComment ||
          "جلسة ممتازة وتنسيق رائع",
      });
      setReviewModalVisible(false);
      showAlert("شكراً لك!", "شكراً لك! تم تسجيل تقييمك بنجاح.", { type: "success" });
    } catch (err) {
      showAlert("تنبيه", getArabicErrorMessage(err, "تعذر إرسال التقييم حالياً"), { type: "warning" });
    } finally {
      setSubmittingReview(false);
    }
  };

  const stylistData = currentBooking.stylistId || currentBooking.stylist || {};
  const clientData = currentBooking.clientId || currentBooking.client || {};

  const otherPersonName = isStylist
    ? clientData.name || clientData.user?.name || "العميل"
    : stylistData.name || stylistData.nameAr || "Murafiq";

  const otherPersonPhoto = isStylist
    ? clientData.profileImage || clientData.avatar
    : stylistData.profileImage || stylistData.avatar;

  const roleLabel = isStylist ? "العميل" : "مرافق المظهر";

  const dateVal = currentBooking.scheduledDate || currentBooking.date || currentBooking.createdAt;
  const dateFormatted = dateVal
    ? new Date(dateVal).toLocaleDateString(DATE_LOCALE, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "تاريخ الموعد";

  const timeText = format12h(currentBooking.time) || "غير محدد";
  const durationText = formatDuration(currentBooking.duration ?? currentBooking.durationMinutes);

  const meeting = currentBooking.meetingLocation || {};
  const meetingAddress = meeting.address || currentBooking.location || "";
  const meetingCoords = Array.isArray(meeting?.location?.coordinates)
    ? meeting.location.coordinates
    : Array.isArray(meeting?.coordinates)
      ? meeting.coordinates
      : null;

  const handleOpenMap = () => {
    if (meetingCoords) {
      navigation.navigate("MeetingMap", {
        meetingAddress,
        destLat: meetingCoords[1],
        destLng: meetingCoords[0],
        partnerName: otherPersonName,
      });
      return;
    }
    if (meetingAddress) {
      const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(meetingAddress)}`;
      Linking.openURL(url).catch(() => showAlert("تنبيه", "تعذر فتح الخرائط.", { type: "warning" }));
    }
  };

  const rawStatus = String(currentBooking.status || currentBooking.raw?.status || "").toLowerCase();
  const bookingStatuses = [currentBooking.status, currentBooking.raw?.status]
    .map((status) => String(status || "").toLowerCase().replace(/[_\s]+/g, "-"));
  const isNoShowClosed = bookingStatuses.some((status) =>
    ["no-show-client", "no-show-stylist"].includes(status)
  );
  const noShowStatus = String(
    currentBooking.noShowStatus ||
      currentBooking.noShowReport?.status ||
      currentBooking.noShow?.status ||
      currentBooking.raw?.noShowStatus ||
      currentBooking.raw?.noShowReport?.status ||
      currentBooking.raw?.noShow?.status ||
      ""
  )
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
  const disputeStatus = String(
    currentBooking.dispute?.status ||
      currentBooking.disputeStatus ||
      currentBooking.raw?.dispute?.status ||
      currentBooking.raw?.disputeStatus ||
      ""
  )
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
  const reportStatus = normalizeDisputeStatus(
    currentBooking.reportStatus ||
      currentBooking.noShowReport?.status ||
      currentBooking.noShowReport?.reportStatus ||
      currentBooking.noShowStatus ||
      currentBooking.raw?.reportStatus ||
      currentBooking.raw?.noShowReport?.status ||
      currentBooking.raw?.noShowReport?.reportStatus ||
      currentBooking.raw?.noShowStatus
  );
  const disputeRecord = currentBooking.dispute || currentBooking.raw?.dispute;
  const noShowDetails = currentBooking.noShowDetails || currentBooking.raw?.noShowDetails;
  const reportRecord =
    currentBooking.noShowReport ||
    currentBooking.noShow ||
    currentBooking.raw?.noShowReport ||
    currentBooking.raw?.noShow;
  const disputeRecordStatus = normalizeDisputeStatus(
    typeof disputeRecord === "object" ? disputeRecord.status : disputeRecord
  );
  const reportRecordStatus = normalizeDisputeStatus(
    typeof reportRecord === "object" ? reportRecord.status : reportRecord
  );
  const noShowDetailsStatus = normalizeDisputeStatus(
    noShowDetails?.status || noShowDetails?.reportStatus
  );
  const hasActiveDispute =
    currentBooking.hasActiveDispute === true ||
    currentBooking.raw?.hasActiveDispute === true ||
    ((currentBooking.hasNoShowReport === true ||
      currentBooking.noShowReported === true ||
      currentBooking.raw?.hasNoShowReport === true ||
      currentBooking.raw?.noShowReported === true) &&
      !isNoShowClosed) ||
    ACTIVE_DISPUTE_STATUSES.has(disputeStatus) ||
    ACTIVE_DISPUTE_STATUSES.has(disputeRecordStatus) ||
    ACTIVE_DISPUTE_STATUSES.has(reportStatus) ||
    ACTIVE_DISPUTE_STATUSES.has(reportRecordStatus) ||
    ACTIVE_DISPUTE_STATUSES.has(noShowDetailsStatus) ||
    bookingStatuses.includes("disputed") ||
    (Boolean(disputeRecord && Object.keys(disputeRecord).length) &&
      !CLOSED_DISPUTE_STATUSES.has(disputeRecordStatus)) ||
    (Boolean(noShowDetails?.reportedAt) &&
      !noShowDetails?.settlementCompletedAt &&
      !isNoShowClosed &&
      !CLOSED_DISPUTE_STATUSES.has(reportStatus) &&
      !CLOSED_DISPUTE_STATUSES.has(noShowDetailsStatus)) ||
    (Boolean(reportRecord && Object.keys(reportRecord).length) &&
      !isNoShowClosed &&
      !CLOSED_DISPUTE_STATUSES.has(reportStatus) &&
      !CLOSED_DISPUTE_STATUSES.has(reportRecordStatus)) ||
    (Boolean(reportStatus) &&
      !["none", "no-report", "not-reported"].includes(reportStatus) &&
      !CLOSED_DISPUTE_STATUSES.has(reportStatus));
  const noShowRecords = [
    currentBooking.dispute,
    currentBooking.noShowReport,
    currentBooking.noShow,
    currentBooking.noShowDetails,
    currentBooking.raw?.dispute,
    currentBooking.raw?.noShowReport,
    currentBooking.raw?.noShow,
    currentBooking.raw?.noShowDetails,
  ].filter((record) => record && typeof record === "object");
  const noShowReporterIds = noShowRecords
    .map((record) => getNoShowDetails(record))
    .flatMap((record) => [
      record.reportedBy,
      record.reporterId,
      record.reporterUserId,
      record.reporter,
      record.raisedBy,
    ])
    .map(getRouteId)
    .filter(Boolean);
  const viewerId = getRouteId(user?.id || user?._id);
  const clientUserId = getRouteId(
    currentBooking.clientId || currentBooking.client?.user || currentBooking.client
  );
  const stylistUserId = getRouteId(
    currentBooking.stylistId || currentBooking.stylist?.user || currentBooking.stylist
  );
  const isBookingClient = isClient && Boolean(viewerId && clientUserId === viewerId);
  const isBookingStylist = isStylist && Boolean(viewerId && stylistUserId === viewerId);
  const isAdmin = ["admin", "administrator", "superadmin", "super_admin"].includes(role);
  const isNoShowReporter = Boolean(viewerId && noShowReporterIds.includes(viewerId));
  const explicitReportedPartyIds = noShowRecords
    .map((record) => getNoShowDetails(record))
    .flatMap((record) => [
      record.reportedUserId,
      record.reportedPartyId,
      record.accusedUserId,
      record.responseRequiredFromUserId,
    ])
    .map(getRouteId)
    .filter(Boolean);
  const reportedAgainstRoles = noShowRecords
    .map((record) => getNoShowDetails(record).reportedAgainst)
    .map((value) => String(typeof value === "object" ? value.role || value.type || "" : value).toLowerCase());
  const reportedAgainstStatus = bookingStatuses.find((status) =>
    ["no-show-client", "no-show-stylist"].includes(status)
  );
  const routeReportedPartyRole = String(routeParams.reportedPartyRole || "")
    .toLowerCase()
    .replace(/s$/, "");
  const isReportedParty =
    (viewerId && explicitReportedPartyIds.includes(viewerId)) ||
    (reportedAgainstRoles.some((reportedRole) =>
      reportedRole === "client"
        ? isBookingClient
        : ["stylist", "companion", "helper"].includes(reportedRole)
          ? isBookingStylist
          : false
    )) ||
    (reportedAgainstStatus === "no-show-client" && isBookingClient) ||
    (reportedAgainstStatus === "no-show-stylist" && isBookingStylist) ||
    (viewerId === getRouteId(routeParams.reportedPartyId) &&
      (isBookingClient || isBookingStylist)) ||
    (routeParams.requiresResponse === true &&
      ((routeReportedPartyRole === "client" && isBookingClient) ||
        (["stylist", "companion", "helper"].includes(routeReportedPartyRole) && isBookingStylist)));
  const clientRespondedToNoShow = noShowRecords.some((record) => {
    const status = String(record.status || "")
      .toLowerCase()
      .replace(/[_\s]+/g, "-");
    const response = [
      record.response,
      record.clientResponse,
      record.respondentResponse,
      record.noShowResponse,
      record.responseMessage,
      record.responseText,
      record.clientReply,
      record.reply,
    ].some((value) =>
      typeof value === "string" ? Boolean(value.trim()) : Boolean(value)
    );
    return (
      ["under-review", "disputed", "resolved", "in-review", "arbitration", "contested"].includes(
        status
      ) ||
      record.responded === true ||
      record.hasResponded === true ||
      record.responseSubmitted === true ||
      Boolean(record.respondedAt || record.responseAt) ||
      response
    );
  });
  const showClientResponseStatus = !isStylist && clientRespondedToNoShow;
  const noShowNotificationLabel = `${routeParams.type || ""} ${routeParams.title || ""} ${
    routeParams.body || routeParams.message || ""
  }`.toLowerCase();
  const hasNoShowDispute =
    Boolean(currentBooking.hasNoShowReport) ||
    Boolean(currentBooking.noShowReported) ||
    Boolean(currentBooking.noShowReport) ||
    Boolean(currentBooking.noShow) ||
    Boolean(currentBooking.noShowDetails) ||
    Boolean(currentBooking.raw?.hasNoShowReport) ||
    Boolean(currentBooking.raw?.noShowReported) ||
    Boolean(currentBooking.raw?.noShowReport) ||
    Boolean(currentBooking.raw?.noShow) ||
    Boolean(currentBooking.raw?.noShowDetails) ||
    /no[-_]show/.test(
      String(currentBooking.dispute?.type || currentBooking.raw?.dispute?.type || "").toLowerCase()
    ) ||
    /no-show/.test(disputeStatus) ||
    Boolean(currentBooking.dispute) ||
    Boolean(currentBooking.raw?.dispute) ||
    noShowStatus === "pending" ||
    noShowStatus === "no-show-pending" ||
    noShowStatus === "under-review" ||
    noShowStatus === "disputed" ||
    rawStatus.includes("no-show") ||
    rawStatus.includes("no_show") ||
    rawStatus.includes("dispute") ||
    bookingStatuses.some((status) => status.includes("no-show") || status.includes("dispute")) ||
    Boolean(routeParams?.isNoShowAlert) ||
    routeParams?.type === "no-show" ||
    /no[-_ ]show|عدم حضور|عدم الحضور|بلاغ غياب/.test(noShowNotificationLabel);
  const canViewNoShowDetails = !hasNoShowDispute || isAdmin || isNoShowReporter;
  const rawPayStatus = String(
    paymentStatus || currentBooking.paymentStatus || currentBooking.raw?.paymentStatus || "UNPAID"
  ).toUpperCase();
  const isCancelled = cancelledFromNotification || rawStatus === "cancelled";
  const clientCheckedIn = Boolean(currentBooking.clientCheckInAt);
  const stylistCheckedIn = Boolean(currentBooking.stylistCheckInAt);
  const bothCheckedIn = Boolean(clientCheckedIn && stylistCheckedIn);
  const currentUserCheckedIn = (isStylist ? stylistCheckedIn : clientCheckedIn) || localCheckedIn;
  const counterpartCheckedIn = isStylist ? clientCheckedIn : stylistCheckedIn;

  const isCompleted =
    rawStatus === "completed" ||
    rawStatus === "fulfilled" ||
    Boolean(
      currentBooking.completedAt ||
        currentBooking.endedAt ||
        currentBooking.finishedAt ||
        currentBooking.closedAt
    ) ||
    isSessionEnded;

  const isTimerStopped = isCompleted || isSessionEnded;
  const isInProgress = !hasActiveDispute && bothCheckedIn;

  const sessionStartTimes = [currentBooking.clientCheckInAt, currentBooking.stylistCheckInAt]
    .map((value) => getTimestampMs(value))
    .filter((v) => v != null);
  const sessionStartMs =
    bothCheckedIn && sessionStartTimes.length === 2
      ? Math.max(...sessionStartTimes)
      : null;

  const sessionDurationMinutes = Number(
    currentBooking.duration ?? currentBooking.durationMinutes
  );

  const sessionEndAt =
    !isTimerStopped &&
    isInProgress &&
    sessionStartMs != null &&
    Number.isFinite(sessionDurationMinutes) &&
    sessionDurationMinutes > 0
      ? sessionStartMs + sessionDurationMinutes * 60 * 1000
      : null;

  const sessionStartedAtMs =
    getTimestampMs(
      currentBooking.startedAt ||
        currentBooking.sessionStartedAt ||
        currentBooking.raw?.startedAt ||
        currentBooking.raw?.sessionStartedAt
    ) ?? sessionStartMs;

  const serverEndedAtMs = getTimestampMs(
    currentBooking.completedAt ||
      currentBooking.endedAt ||
      currentBooking.finishedAt ||
      currentBooking.closedAt ||
      currentBooking.raw?.completedAt ||
      currentBooking.raw?.endedAt
  );

  useEffect(() => {
    if (isTimerStopped) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setFrozenEndMs((prev) => serverEndedAtMs ?? prev ?? Date.now());
      return undefined;
    }

    if (!isInProgress || sessionEndAt == null) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return undefined;
    }

    timerRef.current = setInterval(() => setClockNow(Date.now()), 1000);
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isTimerStopped, isInProgress, sessionEndAt, serverEndedAtMs]);

  const effectiveStopMs = serverEndedAtMs ?? frozenEndMs;

  const finalSessionDurationMs =
    isTimerStopped
      ? sessionStartedAtMs != null && effectiveStopMs != null
        ? Math.max(0, effectiveStopMs - sessionStartedAtMs)
        : 0
      : null;

  const remainingSessionMs =
    sessionEndAt == null || isTimerStopped
      ? 0
      : Math.max(0, sessionEndAt - clockNow);

  const overtimeMs =
    sessionEndAt == null || isTimerStopped
      ? 0
      : Math.max(0, clockNow - sessionEndAt);

  const isCashCollected = hasVerifiedCashPayment(currentBooking, paymentStatus);

  const isPaid =
    isCompleted ||
    isCashCollected ||
    rawPayStatus === "PAID" ||
    rawPayStatus === "COMPLETED" ||
    rawPayStatus === "SETTLED" ||
    currentBooking.isPaid === true ||
    currentBooking.raw?.isPaid === true;

  const detectedOtpCode = getCashOtpCode(currentBooking);

  const priceValue = currentBooking.totalPrice ?? currentBooking.price ?? null;

  const showBottomBar =
    !hasActiveDispute &&
    canViewNoShowDetails &&
    !isCancelled &&
    !isNoShowClosed &&
    !(isCompleted && bookingReview);

  const banner = isNoShowClosed
    ? {
        icon: "checkmark-circle",
        text: "تم إغلاق الجلسة بسبب عدم الحضور",
        bg: C.beige,
        fg: C.primaryDark,
        border: C.border,
        iconColor: C.primary,
      }
    : isCancelled
    ? { icon: "close-circle", text: "تم إلغاء هذا الموعد", bg: C.dangerSoft, fg: C.danger, border: "#EBC9C4" }
    : isCompleted
      ? { icon: "checkmark-done-circle", text: "تم اكتمال هذه الجلسة بنجاح", bg: C.primaryDark, fg: AppColors.white, border: C.primaryDark, iconColor: C.gold }
      : isInProgress
        ? { icon: "play-circle", text: "الجلسة جارية الآن (تم تسجيل الوصول)", bg: C.goldSoft, fg: C.primaryDark, border: AppColors.gold, iconColor: C.primary }
        : currentUserCheckedIn && !counterpartCheckedIn
          ? {
              icon: "time-outline",
              text: isStylist
                ? "تم تسجيل وصولك، في انتظار وصول العميل"
                : "تم تسجيل وصولك، في انتظار وصول المرافق",
              bg: C.beige,
              fg: C.primaryDark,
              border: C.border,
              iconColor: C.primary,
            }
          : counterpartCheckedIn && !currentUserCheckedIn
            ? {
                icon: "time-outline",
                text: isStylist
                  ? "سجل العميل وصوله، يرجى تسجيل وصولك"
                  : "سجل المرافق وصوله، يرجى تسجيل وصولك",
                bg: C.beige,
                fg: C.primaryDark,
                border: C.border,
                iconColor: C.primary,
              }
        : isPaid
            ? { icon: "shield-checkmark", text: "تم تأكيد الدفع • جاهز لتسجيل الوصول", bg: C.beige, fg: C.primaryDark, border: C.border, iconColor: C.primary }
            : { icon: "alert-circle", text: IS_DEMO ? "جلسة دفع نقدي (كاش عند المقابلة)" : "بانتظار سداد قيمة الجلسة وتأكيد الحجز", bg: C.beige, fg: C.primaryDark, border: C.border, iconColor: C.primary };

  const visibleBanner = hasActiveDispute
    ? {
        icon: "pause-circle-outline",
        text: "تم تعليق الجلسة لوجود بلاغ قيد المراجعة من الإدارة",
        bg: AppColors.primarySoft,
        fg: AppColors.primary,
        border: AppColors.primaryBorderDeep,
        iconColor: AppColors.primary,
      }
    : hasNoShowDispute && !canViewNoShowDetails
      ? {
          icon: "time-outline",
          text: "حالة البلاغ: قيد المراجعة",
          bg: C.beige,
          fg: C.primaryDark,
          border: C.border,
          iconColor: C.primary,
        }
      : banner;

  const goBack = () =>
    navigation.canGoBack()
      ? navigation.goBack()
      : navigation.navigate(isStylist ? "CompanionHome" : "ClientRequests");

  /* ------------------------------ حالات خاصة ------------------------------ */
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.statusScreen}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={styles.statusMessage}>جاري تحميل تفاصيل الحجز...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (bookingNotFound) {
    const isCancelledRequest = Boolean(isRequestHistory || cancelledFromNotification);
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={goBack} style={styles.backBtn} activeOpacity={0.8}>
            <Ionicons name="chevron-forward" size={22} color={C.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>تفاصيل الموعد</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.statusScreen}>
          <View style={styles.statusIconCircle}>
            <Ionicons
              name={isCancelledRequest ? "close-circle-outline" : "alert-circle-outline"}
              size={44}
              color={C.primary}
            />
          </View>
          <Text style={styles.statusTitle}>
            {isCancelledRequest ? "تم إلغاء هذا الطلب" : "لم يتم العثور على الحجز"}
          </Text>
          <Text style={styles.statusMessage}>
            {isCancelledRequest
              ? "هذا الطلب لم يعد حجزاً نشطاً، ويمكنك العودة إلى قائمة طلباتك."
              : "قد يكون الحجز قد أُلغي أو لم يعد متاحاً. يمكنك العودة والمحاولة من جديد."}
          </Text>
          <TouchableOpacity style={styles.statusBackButton} onPress={goBack} activeOpacity={0.88}>
            <Text style={styles.statusBackButtonText}>العودة</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  /* ---------------------------------- الواجهة ---------------------------------- */
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton />

        <Text style={styles.headerTitle}>تفاصيل الموعد</Text>

        {canViewNoShowDetails ? (
          <TouchableOpacity
            style={styles.manageBtn}
            onPress={() =>
              navigation.navigate("BookingDispute", { bookingId: activeBookingId, booking })
            }
            activeOpacity={0.8}
          >
            <Ionicons name="shield-checkmark-outline" size={16} color={C.primary} />
            <Text style={styles.manageBtnText}>إدارة الحجز</Text>
          </TouchableOpacity>
        ) : <View style={styles.manageBtnPlaceholder} />}
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: (showBottomBar ? 130 : 40) + bottomOffset },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={C.primary}
            colors={[C.primary]}
          />
        }
      >
        {/* بانر الحالة */}
        <View style={[styles.banner, { backgroundColor: visibleBanner.bg, borderColor: visibleBanner.border }]}>
          <Text style={[styles.bannerText, { color: visibleBanner.fg }]}>{visibleBanner.text}</Text>
          <Ionicons name={visibleBanner.icon} size={22} color={visibleBanner.iconColor || visibleBanner.fg} />
        </View>

        {!canViewNoShowDetails ? (
          <View style={styles.noShowBanner}>
            <View style={styles.noShowBannerContent}>
              <Text style={styles.noShowBannerTitle}>حالة البلاغ: قيد المراجعة</Text>
              {isReportedParty && (
                <TouchableOpacity
                  style={styles.noShowResponseButton}
                  activeOpacity={0.88}
                  onPress={() =>
                    navigation.navigate("NoShowResponse", { bookingId: activeBookingId })
                  }
                >
                  <Text style={styles.noShowResponseButtonText}>تقديم الرد الرسمي</Text>
                  <Ionicons name="chevron-back" size={17} color={AppColors.white} />
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.noShowBannerIcon}>
              <Ionicons name="lock-closed-outline" size={22} color={AppColors.primaryDeep} />
            </View>
          </View>
        ) : (
          <>
            {/* بانر بلاغ عدم الحضور */}
            {hasNoShowDispute && !isNoShowClosed && (
              <View style={styles.noShowBanner}>
                <View style={styles.noShowBannerContent}>
                  <Text style={styles.noShowBannerTitle}>
                    {showClientResponseStatus
                      ? "تم تقديم ردك وهو قيد التحكيم"
                      : isStylist
                      ? "بلاغ عدم الحضور قيد المتابعة الرسمية"
                      : "تم تقديم بلاغ عدم حضور ضدك!"}
                  </Text>
                  <Text style={styles.noShowBannerSub}>
                    {showClientResponseStatus
                      ? "يجري مراجعة موقفك الرسمي بواسطة إدارة المنصة قبل اتخاذ القرار النهائي."
                      : isStylist
                      ? "تم إخطار الطرف الآخر ومطالبته بتوضيح موقفه خلال مهلة ساعتين. سيتم تحديث حالة الحجز تلقائياً فور انتهاء المهلة."
                      : "يمكنك توضيح موقفك وتقديم رد رسمي للإدارة قبل انتهاء المهلة وتسوية الحجز وفق سياسة الدفع المعتمدة."}
                  </Text>
                  {!isStylist && !showClientResponseStatus && (
                    <TouchableOpacity
                      style={styles.noShowResponseButton}
                      activeOpacity={0.88}
                      onPress={() =>
                        navigation.navigate("NoShowResponse", { bookingId: activeBookingId })
                      }
                    >
                      <Text style={styles.noShowResponseButtonText}>تقديم الرد الرسمي الآن</Text>
                      <Ionicons name="chevron-back" size={17} color={AppColors.white} />
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.noShowBannerIcon}>
                  <Ionicons
                    name={showClientResponseStatus ? "time-outline" : "shield-outline"}
                    size={22}
                    color={AppColors.primaryDeep}
                  />
                </View>
              </View>
            )}

            {/* بطاقة الطرف الآخر */}
            <View style={styles.personCard}>
              <TouchableOpacity
                style={styles.chatBtn}
                onPress={() =>
                  navigation.navigate("ChatScreen", {
                    conversationId: String(activeBookingId),
                    bookingId: String(activeBookingId),
                    recipientName: otherPersonName,
                    recipientAvatar: otherPersonPhoto,
                  })
                }
                activeOpacity={0.8}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={20} color={C.primary} />
              </TouchableOpacity>

              <View style={styles.personMeta}>
                <Text style={styles.personName}>{otherPersonName}</Text>
                <View style={styles.roleChip}>
                  <Text style={styles.roleChipText}>{roleLabel}</Text>
                </View>
              </View>

              {otherPersonPhoto ? (
                <Image source={{ uri: otherPersonPhoto }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarInitial}>{otherPersonName.charAt(0).toUpperCase()}</Text>
                </View>
              )}
            </View>

            {/* بيانات الموعد والمكان */}
            <InfoCard icon="calendar-outline" title="بيانات الموعد والمكان">
              <DetailRow icon="calendar-outline" label="اليوم والتاريخ" value={dateFormatted} />
              <DetailRow
                icon="time-outline"
                label="توقيت الجلسة"
                value={durationText ? `${timeText} (${durationText})` : timeText}
              />
              <DetailRow
                icon="location-outline"
                label="مكان الالتقاء"
                value={meetingAddress || "لم يتم تحديد المكان"}
                action={
                  meetingAddress || meetingCoords ? (
                    <TouchableOpacity style={styles.mapBtn} onPress={handleOpenMap} activeOpacity={0.85}>
                      <Ionicons name="navigate" size={15} color={AppColors.white} />
                      <Text style={styles.mapBtnText}>الخريطة</Text>
                    </TouchableOpacity>
                  ) : null
                }
              />
            </InfoCard>

            {(sessionEndAt != null || finalSessionDurationMs != null) && !hasActiveDispute && (
              <View style={styles.sessionTimerCard}>
                <View style={styles.sessionTimerCopy}>
                  <Text style={styles.sessionTimerTitle}>
                    {isTimerStopped
                      ? "مدة الجلسة"
                      : remainingSessionMs > 0
                      ? "الوقت المتبقي للجلسة"
                      : "وقت إضافي"}
                  </Text>
                  <Text style={styles.sessionTimerHint}>
                    {isTimerStopped
                      ? "تم إيقاف عداد الجلسة عند تأكيد الإنهاء."
                      : remainingSessionMs > 0
                      ? "يمكن إنهاء الجلسة مبكراً، وتُحتسب القيمة الكاملة بعد تأكيد الطرفين."
                      : "انتهت المدة المتوقعة؛ تستمر الجلسة حتى يؤكد الطرفان إنهاءها."}
                  </Text>
                </View>
                <Text style={styles.sessionTimerValue}>
                  {isTimerStopped
                    ? formatCountdown(finalSessionDurationMs ?? 0)
                    : remainingSessionMs > 0
                    ? formatCountdown(remainingSessionMs)
                    : `+${formatCountdown(overtimeMs)}`}
                </Text>
                <Ionicons name="hourglass-outline" size={22} color={AppColors.primary} />
              </View>
            )}

            {/* الحساب والدفع */}
            <InfoCard icon="wallet-outline" title="تفاصيل الحساب والدفع" tone="dark" compact>
              <View style={[styles.priceRow, styles.priceRowCompact]}>
                <View style={styles.priceWrap}>
                  <Text style={styles.priceCurrency}>ج.م</Text>
                  <Text style={styles.priceNum}>{priceValue != null ? priceValue : "—"}</Text>
                </View>
                <Text style={styles.priceLabel}>تكلفة الجلسة الإجمالية</Text>
              </View>

              <View style={[styles.payBadge, isCashCollected || isPaid ? styles.payBadgePaid : styles.payBadgeUnpaid]}>
                <Text style={[styles.payBadgeText, isCashCollected || isPaid ? { color: C.primaryDark } : { color: AppColors.white }]}>
                  {isCashCollected || isPaid
                    ? "تم تأكيد استلام المبلغ النقدي بنجاح"
                    : IS_DEMO
                      ? "دفع نقدي (كاش عند المقابلة)"
                      : "غير مدفوع (مطلوب السداد إلكترونياً)"}
                </Text>
                <Ionicons
                  name={isCashCollected || isPaid ? "checkmark-circle" : "time-outline"}
                  size={16}
                  color={isCashCollected || isPaid ? C.primary : C.goldSoft}
                />
              </View>
            </InfoCard>

            {/* صندوق الكاش */}
            {IS_DEMO &&
              !hasActiveDispute &&
              !isCancelled &&
              !isCashCollected &&
              !isCompleted && (
              <View onLayout={(event) => setCashOtpSectionY(event.nativeEvent.layout.y)}>
                <InfoCard
                  icon="cash-outline"
                  title={isClient ? "تأكيد سداد المبلغ نقداً (Cash OTP)" : "رمز تسليم الكاش للعميل"}
                  tone="beige"
                >
                {isClient ? (
                  <View>
                    <Text style={styles.cashSub}>
                      {isInProgress
                        ? "اطلب رمز التحقق من المرافق وأدخله هنا لتأكيد سداد المبلغ نقداً:"
                        : "يرجى انتظار تسجيل وصول الطرفين لبدء الجلسة وتفعيل إدخال رمز التحقق النقدي."}
                    </Text>

                    {cashOtpPrompt && (
                      <Text style={styles.cashSub}>
                        أدخل رمز التحقق هنا بعد استلام المبلغ النقدي للمتابعة بإنهاء الجلسة.
                      </Text>
                    )}

                    {isInProgress && (
                      <>
                        <View style={styles.otpInputWrap}>
                          <TextInput
                            style={styles.otpInput}
                            value={cashOtp}
                            onChangeText={(t) => setCashOtp(t.replace(/[^0-9]/g, "").slice(0, 4))}
                            placeholder="• • • •"
                            placeholderTextColor={AppColors.placeholder}
                            keyboardType="number-pad"
                            maxLength={4}
                            textAlign="center"
                          />
                        </View>

                        <TouchableOpacity
                          style={[
                            styles.primaryBtn,
                            (verifyingCash || cashOtp.trim().length !== 4) && styles.btnDisabled,
                          ]}
                          onPress={handleVerifyCashOtp}
                          disabled={verifyingCash || cashOtp.trim().length !== 4}
                          activeOpacity={0.88}
                        >
                          {verifyingCash ? (
                            <ActivityIndicator color="#fff" size="small" />
                          ) : (
                            <>
                              <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
                              <Text style={styles.primaryBtnText}>تأكيد دفع المبلغ نقداً</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                ) : (
                  <View>
                    <Text style={styles.cashSub}>
                      {isInProgress
                        ? "استلم المبلغ نقداً من العميل في مكان المقابلة ثم شاركه رمز التأكيد التالي لاعتماد الدفع:"
                        : "سيتوفر رمز التحقق النقدي بعد تسجيل وصول الطرفين وبدء الجلسة."}
                    </Text>

                    {detectedOtpCode ? (
                      <View style={styles.otpDisplay}>
                        <Text style={styles.otpDisplayTitle}>رمز التأكيد النقدي للجلسة</Text>
                        <Text style={styles.otpDisplayCode}>{detectedOtpCode}</Text>
                        <Text style={styles.otpDisplayHint}>أعطِ هذا الرمز للعميل بعد استلام المبلغ نقداً</Text>
                      </View>
                    ) : (
                      <>
                        <View style={styles.otpPending}>
                          <Text style={styles.otpPendingText}>
                            {isInProgress
                              ? "الرمز قيد الإنشاء في السيرفر، اضغط على زر التحديث."
                              : "سيتوفر الرمز بعد تسجيل وصول الطرفين وبدء الجلسة."}
                          </Text>
                          <Ionicons name="information-circle-outline" size={18} color={C.primary} />
                        </View>
                        <TouchableOpacity
                          style={[styles.ghostBtn, refreshingCashOtp && styles.btnDisabled]}
                          onPress={handleRefreshCashOtp}
                          disabled={refreshingCashOtp}
                          activeOpacity={0.85}
                        >
                          {refreshingCashOtp ? (
                            <ActivityIndicator size="small" color={C.primary} />
                          ) : (
                            <Ionicons name="refresh" size={16} color={C.primary} />
                          )}
                          <Text style={styles.ghostBtnText}>إعادة تحميل تفاصيل الرمز</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}
                </InfoCard>
              </View>
            )}

            {/* كارت التقييم الفاخر */}
            {isCompleted ? (
              <TouchableOpacity
                style={[styles.ghostBtn, { borderWidth: 1, borderColor: C.border, marginBottom: 14 }]}
                onPress={() =>
                  navigation.navigate("BookingReviews", { bookingId: activeBookingId })
                }
                activeOpacity={0.85}
              >
                <Ionicons name="star-outline" size={17} color={C.primary} />
                <Text style={styles.ghostBtnText}>عرض تقييمات الجلسة</Text>
              </TouchableOpacity>
            ) : null}

            {isCompleted && bookingReview ? (
              <View style={styles.reviewCard}>
                <View style={styles.reviewTop}>
                  <Text style={styles.reviewTitle}>تقييم الجلسة</Text>
                  <View style={styles.reviewBubble}>
                    <Ionicons name="ribbon-outline" size={19} color={C.goldSoft} />
                  </View>
                </View>

                <View style={styles.reviewScoreRow}>
                  <Stars value={bookingReview.rating} size={30} gap={6} />
                  <Text style={styles.reviewScore}>
                    {Number(bookingReview.rating)}
                    <Text style={styles.reviewScoreMax}> / 5</Text>
                  </Text>
                </View>

                {bookingReview.comment ? (
                  <View style={styles.reviewQuote}>
                    <Text style={styles.reviewQuoteText} numberOfLines={5}>
                      {bookingReview.comment}
                    </Text>
                  </View>
                ) : null}

                <Text style={styles.reviewThanks}>شكراً لمشاركتك تجربتك معنا</Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* الشريط السفلي (مرفوع فوق شريط التنقل للمرافق) */}
      {showBottomBar && (
        <View
          style={[
            styles.bottomBar,
            { bottom: bottomOffset },
            bottomOffset > 0 && { paddingBottom: 14 },
          ]}
        >
          {isCompleted ? (
            <TouchableOpacity
              style={[styles.bottomBtn, styles.bottomBtnGold]}
              onPress={() => !reviewStatusLoading && setReviewModalVisible(true)}
              disabled={reviewStatusLoading}
              activeOpacity={0.88}
            >
              {reviewStatusLoading ? (
                <ActivityIndicator color={C.primaryDark} />
              ) : (
                <>
                  <Ionicons name="star" size={18} color={C.primaryDark} />
                  <Text style={[styles.bottomBtnText, { color: C.primaryDark }]}>تقييم الجلسة</Text>
                </>
              )}
            </TouchableOpacity>
          ) : isInProgress ? (
            <TouchableOpacity
              style={[
                styles.bottomBtn,
                (actionLoading || myEndConfirmed) && styles.btnDisabled,
              ]}
              onPress={handleComplete}
              disabled={actionLoading || myEndConfirmed}
              activeOpacity={0.88}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons
                    name={myEndConfirmed ? "time-outline" : "checkmark-done"}
                    size={20}
                    color="#fff"
                  />
                  <Text style={styles.bottomBtnText}>
                    {myEndConfirmed
                      ? isStylist
                        ? "تم تأكيدك • في انتظار تأكيد العميل..."
                        : "تم تأكيدك • في انتظار تأكيد المرافق..."
                      : counterpartEndConfirmed
                      ? "أكد الطرف الآخر الانتهاء • اضغط للتأكيد والإغلاق"
                      : remainingSessionMs > 0
                      ? "إنهاء الجلسة مبكراً بالقيمة الكاملة"
                      : "تأكيد إنهاء الجلسة وإغلاق الحجز"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.bottomBtn, (actionLoading || currentUserCheckedIn) && styles.btnDisabled]}
              onPress={handleCheckIn}
              disabled={actionLoading || currentUserCheckedIn}
              activeOpacity={0.88}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name={currentUserCheckedIn ? "time-outline" : "location"} size={20} color="#fff" />
                  <Text style={styles.bottomBtnText}>
                    {currentUserCheckedIn && !counterpartCheckedIn
                      ? isStylist
                        ? "تم تسجيل وصولك، في انتظار وصول العميل..."
                        : "تم تسجيل وصولك، في انتظار وصول المرافق..."
                      : currentUserCheckedIn
                        ? "تم تسجيل وصولك، جارٍ بدء الجلسة..."
                        : "تسجيل الوصول لبدء الجلسة"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* نافذة التقييم */}
      {reviewModalVisible && (
        <View style={[styles.overlay, { paddingBottom: 18 + bottomOffset }]}>
          <View style={styles.modal}>
            <TouchableOpacity style={styles.modalClose} onPress={() => setReviewModalVisible(false)}>
              <Ionicons name="close" size={20} color={C.muted} />
            </TouchableOpacity>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: "center" }}>
              <View style={styles.moodCircle}>
                <Ionicons name="sparkles" size={32} color={C.primary} />
              </View>

              <Text style={styles.modalName}>{otherPersonName}</Text>
              <Text style={styles.modalSub}>كيف كانت تجربتك خلال جلسة التنسيق؟</Text>

              <View style={styles.modalStars}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <TouchableOpacity key={s} onPress={() => setRating(s)} activeOpacity={0.7} style={{ padding: 3 }}>
                    <Ionicons name="star" size={38} color={s <= rating ? C.gold : C.starEmpty} />
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.modalQuestion}>ما أكثر ما نال إعجابك في الجلسة؟</Text>
              <View style={styles.chipsWrap}>
                {feedbackTags.map((tag) => {
                  const selected = selectedTags.includes(tag);
                  return (
                    <TouchableOpacity
                      key={tag}
                      style={[styles.chip, selected && styles.chipSelected]}
                      onPress={() => toggleTag(tag)}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{tag}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.modalInputLabel}>ملاحظات أو كلمة شكر (اختياري)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="اكتب ملاحظاتك هنا..."
                placeholderTextColor={AppColors.placeholder}
                value={comment}
                onChangeText={setComment}
                textAlign="right"
                multiline
                numberOfLines={3}
              />

              <TouchableOpacity
                style={[styles.primaryBtn, { alignSelf: "stretch" }, submittingReview && styles.btnDisabled]}
                onPress={handleSubmitReview}
                disabled={submittingReview}
                activeOpacity={0.88}
              >
                {submittingReview ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>إرسال التقييم</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  /* الهيدر */
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: Platform.OS === "android" ? 34 : 12,
    paddingBottom: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: AppColors.white,
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
    shadowColor: AppColors.textPlum,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  headerTitle: { fontSize: 17, fontWeight: "900", color: C.text },
  headerSpacer: { width: 44 },
  manageBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: AppColors.white,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  manageBtnPlaceholder: { width: 92 },
  manageBtnText: { fontSize: 12, fontWeight: "800", color: C.primary },

  content: { paddingHorizontal: 18, paddingTop: 6 },

  /* حالات خاصة */
  statusScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 14,
  },
  statusIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: C.beige,
    justifyContent: "center",
    alignItems: "center",
  },
  statusTitle: { fontSize: 19, fontWeight: "900", color: C.text, textAlign: "center" },
  statusMessage: { fontSize: 13.5, lineHeight: 22, color: C.muted, textAlign: "center", fontWeight: "600" },
  statusBackButton: {
    marginTop: 8,
    paddingHorizontal: 34,
    height: 50,
    borderRadius: 18,
    backgroundColor: C.primary,
    justifyContent: "center",
  },
  statusBackButtonText: { color: AppColors.white, fontSize: 14.5, fontWeight: "800" },

  /* البانرات */
  banner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  noShowBannerContent: {
    flex: 1,
    alignItems: "flex-end",
  },
  noShowBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  bannerText: { flex: 1, fontSize: 13.5, fontWeight: "800", textAlign: "right" },
  sessionTimerCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    backgroundColor: AppColors.background,
    borderWidth: 1,
    borderColor: AppColors.primaryBorderDeep,
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
  },
  sessionTimerCopy: { flex: 1, alignItems: "flex-end" },
  sessionTimerTitle: { fontSize: 13, fontWeight: "800", color: AppColors.primary },
  sessionTimerHint: { fontSize: 11, color: C.muted, marginTop: 4, textAlign: "right", lineHeight: 17 },
  sessionTimerValue: {
    color: AppColors.primary,
    fontSize: 19,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  noShowBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    backgroundColor: AppColors.primaryLight,
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
    borderRadius: 20,
    padding: 14,
    marginBottom: 14,
  },
  noShowBannerTitle: { fontSize: 13.5, fontWeight: "900", color: AppColors.primaryDeep },
  noShowBannerSub: { fontSize: 11.5, color: AppColors.primaryDeep, marginTop: 3, textAlign: "right", lineHeight: 18 },
  noShowResponseButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: AppColors.primaryDeep,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  noShowResponseButtonText: { color: AppColors.white, fontSize: 12, fontWeight: "800" },

  /* بطاقة الشخص */
  personCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 26,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: C.border,
    elevation: 3,
    shadowColor: AppColors.textPlum,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  avatar: { width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: C.goldSoft },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: C.beige,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitial: { fontSize: 22, fontWeight: "900", color: C.primary },
  personMeta: { flex: 1, alignItems: "flex-end" },
  personName: { fontSize: 17, fontWeight: "900", color: C.text },
  roleChip: {
    backgroundColor: C.beige,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 6,
  },
  roleChipText: { fontSize: 11.5, fontWeight: "800", color: C.primary },
  chatBtn: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: C.beige,
    justifyContent: "center",
    alignItems: "center",
  },

  /* الكروت */
  card: {
    borderRadius: 26,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: C.border,
    elevation: 3,
    shadowColor: AppColors.textPlum,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  cardCompact: {
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  cardDark: { borderColor: C.primaryDark },
  cardHeader: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 14 },
  cardHeaderCompact: { marginBottom: 8 },
  iconBubble: { width: 38, height: 38, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  cardTitle: { flex: 1, fontSize: 14.5, fontWeight: "800", textAlign: "right" },

  /* صفوف التفاصيل */
  detailRow: { flexDirection: "row-reverse", alignItems: "center", gap: 12, marginBottom: 14 },
  detailIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: C.beige,
    justifyContent: "center",
    alignItems: "center",
  },
  detailTextCol: { flex: 1, alignItems: "flex-end" },
  detailLabel: { fontSize: 11.5, color: C.muted, fontWeight: "700" },
  detailValue: { fontSize: 14, color: C.text, fontWeight: "800", marginTop: 3, textAlign: "right" },
  mapBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: C.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
  },
  mapBtnText: { fontSize: 12, fontWeight: "800", color: AppColors.white },

  /* الدفع */
  priceRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  priceRowCompact: { marginBottom: 8 },
  priceLabel: { fontSize: 13, color: "rgba(255,255,255,0.72)", fontWeight: "700" },
  priceWrap: { flexDirection: "row-reverse", alignItems: "baseline", gap: 5 },
  priceNum: { fontSize: 24, fontWeight: "900", color: AppColors.white },
  priceCurrency: { fontSize: 14, fontWeight: "800", color: C.goldSoft },
  payBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 7,
    alignSelf: "flex-end",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  payBadgePaid: { backgroundColor: C.goldSoft },
  payBadgeUnpaid: { backgroundColor: "rgba(255,255,255,0.14)" },
  payBadgeText: { fontSize: 12, fontWeight: "800" },

  /* الكاش */
  cashSub: { fontSize: 12.5, color: C.muted, textAlign: "right", marginBottom: 12, lineHeight: 20, fontWeight: "600" },
  otpInputWrap: { alignItems: "center", marginBottom: 12 },
  otpInput: {
    width: "100%",
    maxWidth: 240,
    height: 58,
    backgroundColor: AppColors.white,
    borderWidth: 1.5,
    borderColor: C.primary,
    borderRadius: 18,
    fontSize: 26,
    fontWeight: "900",
    color: C.primary,
    letterSpacing: 16,
    textAlign: "center",
  },
  otpDisplay: {
    backgroundColor: AppColors.white,
    borderWidth: 1.5,
    borderColor: C.primary,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: "center",
    marginVertical: 6,
  },
  otpDisplayTitle: { fontSize: 12, fontWeight: "800", color: C.muted, marginBottom: 6 },
  otpDisplayCode: { fontSize: 36, fontWeight: "900", color: C.primary, letterSpacing: 12 },
  otpDisplayHint: { fontSize: 11.5, color: C.primary, fontWeight: "700", marginTop: 8 },
  otpPending: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    backgroundColor: AppColors.white,
    padding: 13,
    borderRadius: 16,
    marginBottom: 10,
  },
  otpPendingText: { flex: 1, fontSize: 12, color: C.primary, fontWeight: "700", textAlign: "right", lineHeight: 19 },

  /* أزرار */
  primaryBtn: {
    height: 52,
    backgroundColor: C.primary,
    borderRadius: 18,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  primaryBtnText: { color: AppColors.white, fontSize: 14.5, fontWeight: "800" },
  ghostBtn: {
    height: 46,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    borderRadius: 16,
    backgroundColor: AppColors.white,
  },
  ghostBtnText: { color: C.primary, fontSize: 13, fontWeight: "800" },
  btnDisabled: { opacity: 0.55 },

  /* كارت التقييم */
  reviewCard: {
    backgroundColor: C.primaryDark,
    borderRadius: 28,
    padding: 18,
    marginBottom: 14,
    elevation: 5,
    shadowColor: C.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
  },
  reviewTop: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 16 },
  reviewBubble: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
  reviewTitle: { flex: 1, fontSize: 14.5, fontWeight: "800", color: AppColors.white, textAlign: "right" },
  reviewScoreRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  reviewScore: { fontSize: 30, fontWeight: "900", color: C.gold },
  reviewScoreMax: { fontSize: 15, fontWeight: "700", color: "rgba(255,255,255,0.6)" },
  reviewQuote: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 18,
    padding: 14,
  },
  reviewQuoteText: { fontSize: 13, color: "rgba(255,255,255,0.92)", textAlign: "right", lineHeight: 22, fontWeight: "600" },
  reviewThanks: { fontSize: 11.5, color: C.goldSoft, textAlign: "center", marginTop: 14, fontWeight: "700" },

  /* الشريط السفلي */
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: AppColors.white,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: Platform.OS === "ios" ? 30 : 18,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    elevation: 12,
    shadowColor: AppColors.textPlum,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  bottomBtn: {
    height: 56,
    backgroundColor: C.primary,
    borderRadius: 20,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  bottomBtnGold: { backgroundColor: C.goldSoft, borderWidth: 1, borderColor: C.gold },
  bottomBtnText: { color: AppColors.white, fontSize: 14.5, fontWeight: "800" },

  /* نافذة التقييم */
  overlay: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(30,12,18,0.62)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
    zIndex: 9999,
  },
  modal: {
    width: "100%",
    maxWidth: 410,
    maxHeight: "92%",
    backgroundColor: C.bg,
    borderRadius: 30,
    padding: 20,
    elevation: 10,
  },
  modalClose: {
    alignSelf: "flex-start",
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AppColors.white,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  moodCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.goldSoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  modalName: { fontSize: 18, fontWeight: "900", color: C.text, marginBottom: 4 },
  modalSub: { fontSize: 12.5, color: C.muted, marginBottom: 14, textAlign: "center", fontWeight: "600" },
  modalStars: { flexDirection: "row", gap: 4, marginBottom: 18, justifyContent: "center" },
  modalQuestion: { fontSize: 13.5, fontWeight: "800", color: C.text, alignSelf: "flex-end", marginBottom: 10 },
  chipsWrap: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, marginBottom: 16, width: "100%" },
  chip: {
    borderWidth: 1.2,
    borderColor: C.border,
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 9,
    backgroundColor: AppColors.white,
  },
  chipSelected: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 12, fontWeight: "700", color: C.muted },
  chipTextSelected: { color: AppColors.white },
  modalInputLabel: { fontSize: 12.5, fontWeight: "800", color: C.text, alignSelf: "flex-end", marginBottom: 8 },
  modalInput: {
    width: "100%",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13.5,
    marginBottom: 18,
    backgroundColor: AppColors.white,
    minHeight: 84,
    textAlignVertical: "top",
    color: C.text,
  },
});