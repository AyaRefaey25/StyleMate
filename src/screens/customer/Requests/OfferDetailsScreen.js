import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

import {
  acceptOffer,
  getOfferById,
  getOffersForRequest,
  rejectOffer,
} from "../../../api/offers";
import { useAppAlert } from "../../../context/AlertContext";
import { formatAverageRating, getRatingSummary } from "../../../utils/reviewUtils";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import { DATE_LOCALE } from "../../../utils/locale";
import BackButton from "../../../components/shared/BackButton";
import { AppColors } from "../../../styles/colors";
const LUXURY_PALETTE = {
  primary: AppColors.primary,
  primaryLight: AppColors.primaryLight,
  gold: AppColors.goldDark,
  goldLight: AppColors.cream,
  bg: AppColors.backgroundLavender,
  card: AppColors.white,
  text: AppColors.text,
  subText: AppColors.textMuted,
  border: AppColors.border,
};

const STATUS_META = {
  pending: { label: "قيد الانتظار", color: AppColors.warning, background: AppColors.warningSoft },
  accepted: { label: "مقبول", color: "#166534", background: AppColors.successSoft },
  rejected: { label: "مرفوض", color: AppColors.dangerDark, background: AppColors.dangerSoft },
  withdrawn: { label: "تم سحبه", color: AppColors.gray500, background: AppColors.gray100 },
  expired: { label: "منتهي", color: AppColors.gray500, background: AppColors.gray100 },
  closed: { label: "مغلق بعد اختيار عرض آخر", color: AppColors.gray500, background: AppColors.gray100 },
};

const getId = (value) => {
  if (!value) return null;
  if (typeof value === "object") {
    const id = value._id || value.id;
    return id ? String(id) : null;
  }
  return String(value);
};

const getOfferList = (response) => {
  const payload = response?.data ?? response;
  const data = payload?.data ?? payload;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.offers)) return data.offers;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(payload?.offers)) return payload.offers;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
};

const getOfferFromResponse = (response) => {
  const payload = response?.data ?? response;
  const data = payload?.data ?? payload;
  const wrappedOffer = data?.offer || data?.item || payload?.offer;
  if (getId(wrappedOffer?._id || wrappedOffer?.id)) return wrappedOffer;

  const directOffer = data;
  const hasOfferFields =
    directOffer?.price != null ||
    directOffer?.amount != null ||
    directOffer?.stylist != null ||
    directOffer?.stylistId != null;
  return hasOfferFields && getId(directOffer?._id || directOffer?.id)
    ? directOffer
    : null;
};

const formatDuration = (duration) => {
  const minutes = Number(duration);
  if (!Number.isFinite(minutes) || minutes <= 0) return "غير محددة";
  if (minutes < 60) return `${Math.round(minutes)} دقيقة`;

  const hours = Math.round(minutes / 60);
  if (hours === 1) return "ساعة";
  if (hours === 2) return "ساعتان";
  if (hours <= 10) return `${hours} ساعات`;
  return `${hours} ساعة`;
};

const getStatusMessage = (status) => {
  switch (status) {
    case "accepted":
      return "تم قبول هذا العرض. لن تتوفر إجراءات القبول أو الرفض.";
    case "rejected":
      return "تم رفض هذا العرض. لا يمكن تنفيذ إجراءات إضافية عليه.";
    case "withdrawn":
      return "تم سحب هذا العرض من مقدّمه، لذلك لم يعد متاحاً.";
    case "expired":
      return "انتهت صلاحية هذا العرض، لذلك لم يعد متاحاً للقبول.";
    case "closed":
      return "أُغلق هذا العرض بعد اختيار عرض آخر.";
    default:
      return "هذا العرض غير متاح للإجراء حالياً.";
  }
};

// رسالة عربي للخطأ (بدل رسالة السيرفر الإنجليزي)
const getErrorMessage = (error, fallback) => getArabicErrorMessage(error, fallback);

const isUnavailableError = (error) => {
  const statusCode = error?.response?.status;
  if (![400, 404, 409].includes(statusCode)) return false;

  const message = String(
    error?.response?.data?.message || error?.response?.data?.error || ""
  ).toLowerCase();
  return (
    statusCode === 404 ||
    statusCode === 409 ||
    /offer.{0,40}(unavailable|no longer|expired|withdrawn|closed|accepted|rejected)|(?:unavailable|no longer available|expired|withdrawn|closed|already accepted)/i.test(
      message
    ) ||
    /العرض.{0,30}(غير متاح|انتهى|سحب|مقبول|مرفوض|أغلق)/.test(message)
  );
};

export default function OfferDetailsScreen({ navigation, route }) {
  const { showAlert } = useAppAlert();

  const params = route?.params || {};
  const offerId = getId(params.offerId);
  const requestId = getId(params.requestId);
  const notificationTargetId = getId(params.notificationTargetId);
  const initialOffer = params.offer || null;
  const targetPrice = params.targetPrice;
  const fetchKey = `${requestId || ""}:${offerId || ""}:${notificationTargetId || ""}`;

  const [offer, setOffer] = useState(initialOffer);
  const [loading, setLoading] = useState(
    !initialOffer && Boolean(requestId || offerId || notificationTargetId)
  );
  const [loadError, setLoadError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [acceptedBookingId, setAcceptedBookingId] = useState(() =>
    getId(initialOffer?.bookingId || initialOffer?.booking)
  );

  const inFlightRef = useRef(null);
  const attemptedKeyRef = useRef(null);
  const activeKeyRef = useRef(fetchKey);
  const actionInProgressRef = useRef(false);

  const loadOffer = useCallback(
    async ({ retry = false } = {}) => {
      if (initialOffer) {
        setOffer(initialOffer);
        setLoadError(null);
        setLoading(false);
        setAcceptedBookingId(getId(initialOffer.bookingId || initialOffer.booking));
        return;
      }

      if (!requestId && !offerId && !notificationTargetId) {
        setOffer(null);
        setLoadError("بيانات العرض غير مكتملة. ارجع إلى طلباتك وافتح العرض من جديد.");
        setLoading(false);
        return;
      }

      if (!retry && attemptedKeyRef.current === fetchKey) return;
      if (inFlightRef.current?.key === fetchKey) return inFlightRef.current.promise;

      attemptedKeyRef.current = fetchKey;
      activeKeyRef.current = fetchKey;
      setLoading(true);
      setLoadError(null);

      const request = (async () => {
        try {
          let matchedOffer;
          if (notificationTargetId) {
            try {
              const response = await getOfferById(notificationTargetId);
              matchedOffer = getOfferFromResponse(response);
            } catch (error) {
              if (error?.response?.status !== 404) throw error;
            }

            if (!matchedOffer) {
              const response = await getOffersForRequest(notificationTargetId);
              const offers = getOfferList(response);
              matchedOffer = offers.length === 1 ? offers[0] : null;
              if (offers.length > 1) {
                navigation.navigate("OffersScreen", {
                  requestId: notificationTargetId,
                });
                return;
              }
            }
          } else if (offerId && (!requestId || requestId === offerId)) {
            const response = await getOfferById(offerId);
            matchedOffer = getOfferFromResponse(response);
          }

          if (!matchedOffer && requestId) {
            const response = await getOffersForRequest(requestId);
            const offers = getOfferList(response);
            matchedOffer = offerId
              ? offers.find((item) => getId(item?._id || item?.id) === offerId) ||
                (requestId === offerId && offers.length === 1 ? offers[0] : null)
              : offers.length === 1
                ? offers[0]
                : null;
            if ((!offerId || requestId === offerId) && offers.length > 1) {
              navigation.navigate("OffersScreen", { requestId });
              return;
            }
            if (!matchedOffer && offerId && requestId !== offerId) {
              const directResponse = await getOfferById(offerId);
              matchedOffer = getOfferFromResponse(directResponse);
            }
          } else if (!matchedOffer && offerId && !requestId) {
            const response = await getOfferById(offerId);
            matchedOffer = getOfferFromResponse(response);
          }

          if (activeKeyRef.current !== fetchKey) return;

          if (matchedOffer) {
            setOffer(matchedOffer);
            setAcceptedBookingId(getId(matchedOffer.bookingId || matchedOffer.booking));
            setLoadError(null);
          } else {
            setOffer(null);
            setLoadError(
              offerId || notificationTargetId
                ? "لم يتم العثور على العرض المرتبط بهذا الإشعار."
                : "لم يتم العثور على عرض لهذا الطلب."
            );
          }
        } catch (error) {
          if (activeKeyRef.current !== fetchKey) return;
          setOffer(null);
          setLoadError(
            getErrorMessage(error, "تعذر تحميل تفاصيل العرض. تحقق من الاتصال ثم حاول مجدداً.")
          );
        } finally {
          if (activeKeyRef.current === fetchKey) setLoading(false);
          if (inFlightRef.current?.key === fetchKey) inFlightRef.current = null;
        }
      })();

      inFlightRef.current = { key: fetchKey, promise: request };
      return request;
    },
    [fetchKey, initialOffer, navigation, notificationTargetId, offerId, requestId]
  );

  useEffect(() => {
    activeKeyRef.current = initialOffer ? `${fetchKey}:provided` : fetchKey;
    void loadOffer();
  }, [fetchKey, initialOffer, loadOffer]);

  const releaseAction = () => {
    actionInProgressRef.current = false;
    setActionLoading(false);
  };

  const confirmAction = (title, message, onConfirm, type = "info") => {
    if (actionInProgressRef.current) return;
    actionInProgressRef.current = true;
    setActionLoading(true);

    showAlert(title, message, {
      type,
      buttons: [
        { text: "تراجع", style: "cancel", onPress: releaseAction },
        {
          text: "تأكيد",
          style: type === "warning" ? "destructive" : undefined,
          onPress: () => void onConfirm(),
        },
      ],
    });
  };

  const handleAccept = () => {
    if (!offer || String(offer.status || "").toLowerCase() !== "pending") return;

    const currentOfferId = getId(offer._id || offer.id || offerId);
    if (!currentOfferId) {
      showAlert("تعذر قبول العرض", "معرّف العرض غير متوفر.", { type: "error" });
      return;
    }

    confirmAction(
      "تأكيد قبول العرض",
      `هل ترغب في قبول هذا العرض بقيمة ${offer.price ?? "—"} ج.م؟`,
      async () => {
        try {
          const response = await acceptOffer(currentOfferId);
          const payload = response?.data ?? response;
          const booking =
            payload?.booking ||
            payload?.data?.booking ||
            payload?.data ||
            payload;
          const bookingId = getId(booking?._id || booking?.id);

          setOffer((current) => ({
            ...current,
            status: "accepted",
            ...(bookingId ? { bookingId } : {}),
          }));
          setAcceptedBookingId(bookingId);

          if (bookingId) {
            try {
              navigation.navigate("BookingDetails", {
                booking,
                bookingId: String(bookingId),
              });
            } catch (navErr) {
              navigation.goBack();
            }
          } else {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate("HomeTab");
            }
          }
        } catch (error) {
          if (isUnavailableError(error)) {
            const serverStatus = String(
              error?.response?.data?.status ||
                error?.response?.data?.offer?.status ||
                "closed"
            ).toLowerCase();
            const nextStatus = STATUS_META[serverStatus] ? serverStatus : "closed";
            setOffer((current) => ({ ...current, status: nextStatus }));
          }
          showAlert(
            "تعذر قبول العرض",
            getErrorMessage(error, "حدث خطأ أثناء معالجة قبول العرض."),
            { type: "error" }
          );
        } finally {
          releaseAction();
        }
      },
      "info"
    );
  };

  const handleReject = () => {
    if (!offer || String(offer.status || "").toLowerCase() !== "pending") return;

    const currentOfferId = getId(offer._id || offer.id || offerId);
    if (!currentOfferId) {
      showAlert("تعذر رفض العرض", "معرّف العرض غير متوفر.", { type: "error" });
      return;
    }

    confirmAction(
      "رفض العرض",
      "هل ترغب في رفض هذا العرض؟",
      async () => {
        try {
          await rejectOffer(currentOfferId);
          setOffer((current) => ({ ...current, status: "rejected" }));
          navigation.goBack();
        } catch (error) {
          if (isUnavailableError(error)) {
            const serverStatus = String(
              error?.response?.data?.status ||
                error?.response?.data?.offer?.status ||
                "closed"
            ).toLowerCase();
            const nextStatus = STATUS_META[serverStatus] ? serverStatus : "closed";
            setOffer((current) => ({ ...current, status: nextStatus }));
          }
          showAlert(
            "تعذر رفض العرض",
            getErrorMessage(error, "حدث خطأ أثناء رفض العرض."),
            { type: "error" }
          );
        } finally {
          releaseAction();
        }
      },
      "warning"
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={LUXURY_PALETTE.primary} />
          <Text style={styles.loadingText}>جاري تحميل تفاصيل العرض...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError || !offer) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="alert-circle-outline" size={32} color={LUXURY_PALETTE.primary} />
          </View>
          <Text style={styles.errorTitle}>
            {requestId ? "تعذر تحميل هذا العرض" : "بيانات العرض غير مكتملة"}
          </Text>
          <Text style={styles.errorSub}>
            {loadError || "لم يتم العثور على العرض المطلوب."}
          </Text>
          {requestId ? (
            <TouchableOpacity
              style={styles.backBtnAlt}
              onPress={() => void loadOffer({ retry: true })}
              activeOpacity={0.85}
            >
              <Text style={styles.backBtnAltText}>إعادة المحاولة</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={[styles.backBtnAlt, requestId && styles.secondaryBackBtn]}
            onPress={() => navigation.navigate("ClientRequests")}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.backBtnAltText,
                requestId && styles.secondaryBackBtnText,
              ]}
            >
              العودة إلى طلباتي
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const status = String(offer.status || "").toLowerCase();
  const statusMeta = STATUS_META[status] || {
    label: String(offer.status || "غير معروف"),
    color: LUXURY_PALETTE.subText,
    background: AppColors.gray100,
  };
  const stylist = offer.stylist || offer.stylistId || {};
  const stylistUser = stylist.user || {};
  const stylistName =
    stylist.name || stylistUser.name || offer.stylistName || "خبير المظهر";
  const stylistImage =
    stylist.profileImage ||
    stylistUser.profileImage ||
    stylist.avatar ||
    stylistUser.avatar;
  const ratingSummary = getRatingSummary({ ...stylistUser, ...stylist });
  const sessionsValue =
    stylist.completedOrdersCount ??
    stylist.sessionsCount ??
    stylist.completedSessions ??
    stylistUser.completedOrdersCount;
  const sessions = Number(sessionsValue);
  const hasSessions =
    sessionsValue !== null && sessionsValue !== undefined && Number.isFinite(sessions);
  const message =
    offer.message || offer.note || offer.notes || offer.comment || offer.description;
  const createdAt = offer.createdAt ? new Date(offer.createdAt) : null;
  const createdDate =
    createdAt && Number.isFinite(createdAt.getTime())
      ? createdAt.toLocaleDateString(DATE_LOCALE, {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : null;
  const price = Number(offer.price);
  const budget = Number(targetPrice);
  const hasBudgetDifference =
    targetPrice !== null &&
    targetPrice !== undefined &&
    targetPrice !== "" &&
    Number.isFinite(price) &&
    Number.isFinite(budget);
  const priceDifference = price - budget;
  const bookingId =
    acceptedBookingId || getId(offer.bookingId || offer.booking);
  const canAct = status === "pending" && Boolean(getId(offer._id || offer.id || offerId));

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <BackButton variant="onDark" />
          <Text style={styles.headerTitle}>تفاصيل العرض المقدم</Text>
          <View style={{ width: 38 }} />
        </View>
        <Text style={styles.headerSubtitle}>
          راجع تفاصيل العرض قبل اتخاذ القرار
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.stylistHeader}>
            <View style={styles.stylistDetails}>
              <View style={styles.nameRow}>
                <Text style={styles.stylistName}>{stylistName}</Text>
                <Ionicons name="shield-checkmark" size={15} color={LUXURY_PALETTE.gold} />
              </View>
              <View style={styles.ratingRow}>
                {hasSessions && (
                  <Text style={styles.sessionsText}>({sessions} جلسة سابقة)</Text>
                )}
                <Text style={styles.ratingNum}>
                  ⭐ {formatAverageRating(ratingSummary.averageRating)} ({ratingSummary.totalReviews})
                </Text>
              </View>
            </View>

            {stylistImage ? (
              <Image source={{ uri: stylistImage }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarFallbackText}>
                  {stylistName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.offerHeading}>
            <Text style={styles.sectionTitle}>العرض المالي والوقت المقترح</Text>
            <View style={[styles.statusBadge, { backgroundColor: statusMeta.background }]}>
              <Text style={[styles.statusText, { color: statusMeta.color }]}>
                {statusMeta.label}
              </Text>
            </View>
          </View>
          <View style={styles.specsGrid}>
            <View style={styles.specBox}>
              <Text style={styles.specLabel}>سعر العرض</Text>
              <View style={styles.priceRow}>
                <Text style={styles.priceCurrency}>ج.م</Text>
                <Text style={styles.priceNum}>{offer.price ?? "—"}</Text>
              </View>
            </View>

            <View style={styles.specBox}>
              <Text style={styles.specLabel}>مدة المرافقة</Text>
              <View style={styles.timeRow}>
                <Ionicons name="time-outline" size={16} color={LUXURY_PALETTE.primary} />
                <Text style={styles.specValue}>{formatDuration(offer.duration)}</Text>
              </View>
            </View>
          </View>

          {hasBudgetDifference && (
            <Text style={styles.budgetDifference}>
              {priceDifference > 0
                ? `أعلى من الميزانية بـ ${priceDifference} ج.م`
                : priceDifference < 0
                  ? `أقل من الميزانية بـ ${Math.abs(priceDifference)} ج.م`
                  : "مطابق للميزانية"}
            </Text>
          )}

          {createdDate ? (
            <View style={styles.dateRow}>
              <Ionicons name="calendar-outline" size={15} color={LUXURY_PALETTE.subText} />
              <Text style={styles.dateText}>تاريخ تقديم العرض: {createdDate}</Text>
            </View>
          ) : null}
          <Text style={styles.discountNote}>تُطبّق الخصومات المتاحة عند الدفع.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>رسالة وخطة المرافق</Text>
          <View style={styles.messageBox}>
            <Text style={styles.messageText}>
              {message && String(message).trim()
                ? message
                : "لم يضف مقدّم العرض رسالة."}
            </Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        {status === "pending" ? (
          canAct ? (
            <>
              <TouchableOpacity
                style={[styles.rejectBtn, actionLoading && styles.btnDisabled]}
                activeOpacity={0.8}
                disabled={actionLoading}
                onPress={handleReject}
              >
                {actionLoading ? (
                  <ActivityIndicator color={LUXURY_PALETTE.primary} size="small" />
                ) : (
                  <Text style={styles.rejectBtnText}>رفض العرض</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.acceptBtn, actionLoading && styles.btnDisabled]}
                activeOpacity={0.88}
                disabled={actionLoading}
                onPress={handleAccept}
              >
                {actionLoading ? (
                  <ActivityIndicator color={AppColors.white} size="small" />
                ) : (
                  <>
                    <Ionicons name="shield-checkmark-outline" size={18} color={AppColors.white} />
                    <Text style={styles.acceptBtnText}>قبول العرض وتأكيد الموعد</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <Text style={styles.readOnlyText}>تعذر تنفيذ الإجراء لعدم توفر معرّف العرض.</Text>
          )
        ) : (
          <>
            {status === "accepted" && bookingId ? (
              <TouchableOpacity
                style={styles.chatBtn}
                activeOpacity={0.8}
                onPress={() =>
                  navigation.navigate("ChatScreen", {
                    bookingId: String(bookingId),
                    conversationId: String(bookingId),
                    recipientName: stylistName,
                    recipientAvatar: stylistImage || null,
                  })
                }
              >
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={20}
                  color={LUXURY_PALETTE.primary}
                />
              </TouchableOpacity>
            ) : null}
            <Text style={styles.readOnlyText}>{getStatusMessage(status)}</Text>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: LUXURY_PALETTE.bg },
  header: {
    backgroundColor: LUXURY_PALETTE.primary,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    elevation: 4,
    shadowColor: LUXURY_PALETTE.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  headerTop: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: AppColors.white },
  headerSubtitle: {
    color: AppColors.border,
    fontSize: 12.5,
    textAlign: "right",
    marginTop: 8,
    fontWeight: "600",
  },
  scrollContent: { padding: 16, paddingBottom: 110 },
  card: {
    backgroundColor: LUXURY_PALETTE.card,
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: LUXURY_PALETTE.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  stylistHeader: { flexDirection: "row-reverse", alignItems: "center", gap: 14 },
  avatar: { width: 62, height: 62, borderRadius: 31 },
  avatarFallback: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: LUXURY_PALETTE.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  avatarFallbackText: { fontSize: 22, fontWeight: "800", color: LUXURY_PALETTE.primary },
  stylistDetails: { flex: 1, alignItems: "flex-end" },
  nameRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
  stylistName: { fontSize: 16.5, fontWeight: "800", color: LUXURY_PALETTE.text },
  ratingRow: { flexDirection: "row-reverse", alignItems: "center", gap: 5, marginTop: 4 },
  ratingNum: { fontSize: 12.5, fontWeight: "700", color: LUXURY_PALETTE.text },
  sessionsText: { fontSize: 11, color: LUXURY_PALETTE.subText },
  offerHeading: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: LUXURY_PALETTE.text,
    textAlign: "right",
  },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: "800" },
  specsGrid: { flexDirection: "row-reverse", gap: 12 },
  specBox: {
    flex: 1,
    backgroundColor: LUXURY_PALETTE.card,
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: LUXURY_PALETTE.border,
    gap: 4,
  },
  specLabel: { fontSize: 11.5, color: LUXURY_PALETTE.subText, fontWeight: "600" },
  priceRow: { flexDirection: "row-reverse", alignItems: "baseline", gap: 4, marginTop: 2 },
  priceNum: { fontSize: 20, fontWeight: "900", color: LUXURY_PALETTE.primary },
  priceCurrency: { fontSize: 12, fontWeight: "700", color: LUXURY_PALETTE.primary },
  timeRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6, marginTop: 2 },
  specValue: { fontSize: 15, fontWeight: "800", color: LUXURY_PALETTE.text },
  budgetDifference: {
    color: LUXURY_PALETTE.gold,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "right",
    marginTop: 12,
  },
  dateRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  dateText: { fontSize: 11.5, color: LUXURY_PALETTE.subText },
  discountNote: {
    color: LUXURY_PALETTE.subText,
    fontSize: 11,
    textAlign: "right",
    marginTop: 10,
  },
  messageBox: {
    backgroundColor: LUXURY_PALETTE.goldLight,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
    marginTop: 12,
  },
  messageText: {
    fontSize: 13,
    color: LUXURY_PALETTE.text,
    lineHeight: 21,
    textAlign: "right",
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: AppColors.white,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 30 : 16,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: LUXURY_PALETTE.border,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  acceptBtn: {
    flex: 1,
    backgroundColor: LUXURY_PALETTE.primary,
    height: 48,
    borderRadius: 16,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    elevation: 2,
    shadowColor: LUXURY_PALETTE.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  acceptBtnText: { color: AppColors.white, fontSize: 14, fontWeight: "800" },
  rejectBtn: {
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: LUXURY_PALETTE.primaryLight,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  rejectBtnText: { color: LUXURY_PALETTE.primary, fontSize: 13, fontWeight: "800" },
  chatBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: LUXURY_PALETTE.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  readOnlyText: {
    flex: 1,
    color: LUXURY_PALETTE.subText,
    fontSize: 12.5,
    fontWeight: "600",
    lineHeight: 19,
    textAlign: "right",
  },
  btnDisabled: { opacity: 0.6 },
  centerLoading: { flex: 1, justifyContent: "center", alignItems: "center", gap: 10 },
  loadingText: { fontSize: 13, color: LUXURY_PALETTE.subText, fontWeight: "600" },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AppColors.surfaceSoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
    borderWidth: 1,
    borderColor: LUXURY_PALETTE.border,
  },
  errorTitle: { fontSize: 16, fontWeight: "800", color: LUXURY_PALETTE.text },
  errorSub: {
    fontSize: 12.5,
    color: LUXURY_PALETTE.subText,
    textAlign: "center",
    lineHeight: 18,
  },
  backBtnAlt: {
    backgroundColor: LUXURY_PALETTE.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 10,
  },
  backBtnAltText: { color: AppColors.white, fontWeight: "800", fontSize: 13 },
  secondaryBackBtn: {
    backgroundColor: LUXURY_PALETTE.primaryLight,
    borderWidth: 1,
    borderColor: LUXURY_PALETTE.border,
  },
  secondaryBackBtnText: { color: LUXURY_PALETTE.primary },
});