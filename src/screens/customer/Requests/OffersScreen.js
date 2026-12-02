import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  RefreshControl,
  Platform,
  AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useIsFocused } from "@react-navigation/native";
import useFocusRefresh from "../../../hooks/useFocusRefresh";
import Ionicons from "@expo/vector-icons/Ionicons";

import { getOffersForRequest, acceptOffer, rejectOffer } from "../../../api/offers";
import axiosInstance from "../../../liv/axios";
import { useNotification } from "../../../context/NotificationContext";
import { useAppAlert } from "../../../context/AlertContext";
import { formatAverageRating, getRatingSummary } from "../../../utils/reviewUtils";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import BackButton from "../../../components/shared/BackButton";
import { FEATURES } from "../../../config/appMode";
import { AppColors } from "../../../styles/colors";
const LUXURY_PALETTE = {
  primary: AppColors.primary,
  primaryLight: AppColors.primaryLight,
  gold: AppColors.goldDark,
  goldLight: AppColors.cream,
  bg: AppColors.backgroundLavender,
  cardBg: AppColors.white,
  textMain: AppColors.text,
  textMuted: AppColors.textMuted,
  border: AppColors.border,
};

const MIN_FETCH_GAP_MS = 30000;
const OFFERS_POLL_INTERVAL_MS = 60000;

const getOfferId = (offer) => String(offer?._id || offer?.id || "");

const isDirectRequestContext = (routeParams, offer) => {
  const reqObj = routeParams?.request || offer?.request || offer?.requestId || {};
  if (typeof routeParams?.isDirect === "boolean") return routeParams.isDirect;
  if (
    String(reqObj?.visibility || offer?.visibility || "").toLowerCase() === "direct"
  ) {
    return true;
  }
  if (
    Boolean(reqObj?.stylist || reqObj?.stylistId || reqObj?.targetStylistId) ||
    Boolean(offer?.isDirect || offer?.direct)
  ) {
    return true;
  }
  return false;
};

const offersCountText = (count) => {
  if (count === 1) return "لديك عرض واحد جاهز للمراجعة";
  if (count === 2) return "لديك عرضان جاهزان للمقارنة";
  if (count <= 10) return `لديك ${count} عروض جاهزة للمقارنة`;
  return `لديك ${count} عرضاً جاهزاً للمقارنة`;
};

export default function OffersScreen({ navigation, route }) {
  const { socket } = useNotification();
  const { showAlert } = useAppAlert();
  const isFocused = useIsFocused();
  const routeParams = route?.params || {};
  const requestId =
    routeParams.requestId ||
    routeParams.request?._id ||
    routeParams.request?.id;

  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  // الكوبون
  const [couponCode, setCouponCode] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const lastFetchRef = useRef(0);
  const inFlightRef = useRef(null);
  const hasLoadedRef = useRef(false);
  const activeRequestIdRef = useRef(String(requestId || ""));

  const getFinalPrice = (offer) =>
    Math.max(0, Number(offer?.price || 0) - appliedDiscount);

  const fetchOffers = useCallback(
    async ({ force = false } = {}) => {
      const requestKey = String(requestId || "");
      if (activeRequestIdRef.current !== requestKey) {
        activeRequestIdRef.current = requestKey;
        lastFetchRef.current = 0;
        hasLoadedRef.current = false;
        setOffers([]);
        setLoading(true);
      }
      if (!requestId) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (inFlightRef.current?.requestKey === requestKey) {
        return inFlightRef.current.promise;
      }
      if (
        !force &&
        hasLoadedRef.current &&
        Date.now() - lastFetchRef.current < MIN_FETCH_GAP_MS
      ) {
        return;
      }

      lastFetchRef.current = Date.now();
      const pendingRequest = { requestKey, promise: null };
      pendingRequest.promise = (async () => {
        try {
          setLoadFailed(false);
          const res = await getOffersForRequest(requestId);
          const list =
            res?.data?.offers ||
            res?.data?.items ||
            (Array.isArray(res?.data) ? res.data : null) ||
            res?.offers ||
            [];
          if (activeRequestIdRef.current === requestKey) {
            setOffers(Array.isArray(list) ? list : []);
            hasLoadedRef.current = true;
          }
        } catch (err) {
          console.log("Error loading offers:", err?.response?.status, err?.response?.data || err?.message);
          if (activeRequestIdRef.current === requestKey) setLoadFailed(true);
        } finally {
          if (inFlightRef.current === pendingRequest) inFlightRef.current = null;
          if (activeRequestIdRef.current === requestKey) {
            setLoading(false);
            setRefreshing(false);
          }
        }
      })();
      inFlightRef.current = pendingRequest;
      return pendingRequest.promise;
    },
    [requestId]
  );

  useFocusRefresh(() => {
      fetchOffers();
  }, [fetchOffers]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOffers({ force: true });
  };

  const handleRetry = () => {
    setLoading(true);
    fetchOffers({ force: true });
  };

  useEffect(() => {
    if (!socket || !requestId) return undefined;

    const handleNewOffer = (payload) => {
      const offer = payload?.offer || payload?.data?.offer || payload?.data || payload;
      const offerRequestId =
        offer?.requestId?._id ||
        offer?.requestId?.id ||
        offer?.request?._id ||
        offer?.request?.id ||
        offer?.requestId ||
        offer?.request ||
        payload?.requestId ||
        payload?.data?.requestId;
      if (offerRequestId && String(offerRequestId) !== String(requestId)) return;

      const id = getOfferId(offer);
      if (!id || !offerRequestId) {
        fetchOffers();
        return;
      }
      setOffers((previous) =>
        previous.some((item) => getOfferId(item) === id)
          ? previous.map((item) => (getOfferId(item) === id ? { ...item, ...offer } : item))
          : [offer, ...previous]
      );
    };

    socket.on("offer:new", handleNewOffer);
    return () => socket.off("offer:new", handleNewOffer);
  }, [socket, requestId, fetchOffers]);

  useEffect(() => {
    if (!isFocused) return undefined;
    const interval = setInterval(() => {
      if (AppState.currentState === "active") fetchOffers();
    }, OFFERS_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isFocused, fetchOffers]);

  // POST /coupons/validate
  const handleApplyCoupon = async () => {
    const code = couponCode.trim();
    if (!code || validatingCoupon) return;

    setValidatingCoupon(true);
    try {
      const res = await axiosInstance.post("/coupons/validate", { code, requestId });
      const discount = Number(res?.data?.data?.discount ?? res?.data?.discount);

      if (!Number.isFinite(discount) || discount <= 0) {
        setAppliedDiscount(0);
        showAlert("كود غير صالح", "لم يتم تطبيق أي خصم.", { type: "warning" });
        return;
      }

      setAppliedDiscount(discount);
      showAlert("تم تطبيق الخصم", `تم خصم ${discount} ج.م من قيمة أي عرض تختاره.`, {
        type: "success",
      });
    } catch (err) {
      setAppliedDiscount(0);
      showAlert(
        "كود غير صالح",
        getArabicErrorMessage(err, "كود الخصم غير صحيح أو منتهي"),
        { type: "error" }
      );
    } finally {
      setValidatingCoupon(false);
    }
  };

  // PATCH /offers/{id}/reject
  const handleReject = async (offer) => {
    const offerId = getOfferId(offer);
    if (actionLoadingId) return;

    try {
      setActionLoadingId(offerId);
      await rejectOffer(offerId);
      setOffers((prev) => prev.filter((o) => getOfferId(o) !== offerId));
      showAlert("تم الاستبعاد", "تم استبعاد هذا العرض بنجاح.", { type: "success" });
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "تعذر رفض العرض"), {
        type: "error",
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const goToBooking = (bookingData) => {
    const bookingId = bookingData?._id || bookingData?.id;
    if (bookingId) {
      navigation.navigate("BookingDetails", {
        booking: bookingData,
        bookingId: String(bookingId),
      });
    } else {
      navigation.navigate("ClientRequests");
    }
  };

  // PATCH /offers/{id}/accept
  const handleAccept = (offer) => {
    if (actionLoadingId) return;
    const offerId = getOfferId(offer);
    const finalPrice = getFinalPrice(offer);
    const isDirectOffer = isDirectRequestContext(routeParams, offer);

    const executeAccept = async () => {
      try {
        setActionLoadingId(offerId);
        const res = await acceptOffer(offerId);
        const bookingData = res?.data?.booking || res?.data;

        showAlert(
          isDirectOffer ? "تم تأكيد الحجز" : "تمت الموافقة على العرض",
          "تم تأكيد اختيارك للمنسق بنجاح!",
          {
            type: "success",
            confirmText: "متابعة الحجز",
            onOk: () => goToBooking(bookingData),
          }
        );
      } catch (err) {
        console.log("Error accepting offer:", err?.response?.data || err?.message);
        showAlert("تنبيه", getArabicErrorMessage(err, "حدث خطأ أثناء معالجة العرض"), {
          type: "error",
        });
      } finally {
        setActionLoadingId(null);
      }
    };

    const message =
      `قيمة الجلسة: ${finalPrice} ج.م` +
      (appliedDiscount > 0 ? ` (شامل خصم ${appliedDiscount} ج.م)` : "") +
      "\nهل ترغب في المتابعة؟";

    showAlert(isDirectOffer ? "تأكيد الحجز" : "تأكيد الموافقة على العرض", message, {
      type: "info",
      buttons: [
        { text: "إلغاء", style: "cancel" },
        { text: isDirectOffer ? "تأكيد" : "موافقة", onPress: executeAccept },
      ],
    });
  };

  const renderOfferCard = ({ item }) => {
    const offerId = getOfferId(item);
    const stylist = item.stylist || item.stylistId || {};
    const stylistName = stylist.name || stylist.user?.name || item.stylistName || "منسق معتمد";
    const stylistImage = stylist.profileImage || stylist.user?.profileImage;
    const rating = getRatingSummary(stylist);
    const completedSessions = stylist.completedOrdersCount || stylist.sessionsCount || 0;
    const durationHours = item.duration ? Math.round(Number(item.duration) / 60) || 1 : 1;
    const finalPrice = getFinalPrice(item);
    const isBusy = actionLoadingId === offerId;
    const anyBusy = Boolean(actionLoadingId);

    // تحديد نص الزرار: "تأكيد" للطلب المباشر، و"موافقة" للطلب العام
    const isDirectOffer = isDirectRequestContext(routeParams, item);
    const acceptLabel = isDirectOffer ? "تأكيد" : "موافقة";

    return (
      <View style={styles.offerCard}>
        <View style={styles.cardHeader}>
          <View style={styles.stylistMeta}>
            <Text style={styles.stylistName}>{stylistName}</Text>
            <View style={styles.ratingRow}>
              {completedSessions > 0 && (
                <Text style={styles.sessionCount}>({completedSessions} جلسة سابقة)</Text>
              )}
              <Text style={styles.ratingNum}>
                ⭐ {formatAverageRating(rating.averageRating)} ({rating.totalReviews})
              </Text>
            </View>
            <View style={styles.specsRow}>
              <Text style={styles.priceHighlight}>{finalPrice} ج.م</Text>
              {appliedDiscount > 0 && <Text style={styles.oldPrice}>{item.price} ج.م</Text>}
              <Text style={styles.specDot}>•</Text>
              <Ionicons name="time-outline" size={13} color={AppColors.textSubtle} />
              <Text style={styles.durationText}>{durationHours} ساعة مرافقة</Text>
            </View>
          </View>

          {stylistImage ? (
            <Image source={{ uri: stylistImage }} style={styles.stylistAvatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarFallbackText}>
                {stylistName.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.messageBox}>
          <Text style={styles.messageLabel}>خطة وتفاصيل المنسق:</Text>
          <Text style={styles.messageContent}>
            {item.message?.trim() || "يسعدني مرافقتك ومساعدتك في اختيار وتنسيق أفضل الإطلالات."}
          </Text>
        </View>

        <View style={styles.btnRow}>
          <TouchableOpacity
            style={[styles.rejectBtn, anyBusy && styles.btnDisabled]}
            disabled={anyBusy}
            onPress={() => handleReject(item)}
          >
            <Ionicons name="close-circle-outline" size={17} color={AppColors.dangerDark} />
            <Text style={styles.rejectBtnText}>استبعاد</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.acceptBtn, anyBusy && !isBusy && styles.btnDisabled]}
            activeOpacity={0.85}
            disabled={anyBusy}
            onPress={() => handleAccept(item)}
          >
            {isBusy ? (
              <ActivityIndicator color={AppColors.white} size="small" />
            ) : (
              <>
                <Ionicons name="shield-checkmark-outline" size={17} color={AppColors.white} />
                <Text style={styles.acceptBtnText}>{acceptLabel}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderBody = () => {
    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={LUXURY_PALETTE.primary} />
        </View>
      );
    }

    if (loadFailed && offers.length === 0) {
      return (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="cloud-offline-outline" size={32} color={LUXURY_PALETTE.primary} />
          </View>
          <Text style={styles.emptyTitle}>تعذر تحميل العروض</Text>
          <Text style={styles.emptySub}>تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={handleRetry} activeOpacity={0.85}>
            <Text style={styles.retryBtnText}>إعادة المحاولة</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (offers.length === 0) {
      return (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="hourglass-outline" size={32} color={LUXURY_PALETTE.primary} />
          </View>
          <Text style={styles.emptyTitle}>في انتظار تقديم العروض</Text>
          <Text style={styles.emptySub}>
            طلبك منشور الآن لخبراء المظهر، وستصلك العروض هنا فور تقديمها.
          </Text>
        </View>
      );
    }

    return (
      <FlatList
        data={offers}
        keyExtractor={getOfferId}
        renderItem={renderOfferCard}
        extraData={{ appliedDiscount, actionLoadingId }}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={LUXURY_PALETTE.primary}
            colors={[LUXURY_PALETTE.primary]}
          />
        }
      />
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <BackButton variant="onDark" onPress={() =>
              navigation.canGoBack() ? navigation.goBack() : navigation.navigate("ClientRequests")} />
          <Text style={styles.headerTitle}>عروض الأسعار المتاحة</Text>
          <View style={{ width: 38 }} />
        </View>
        <Text style={styles.headerSub}>
          {offers.length > 0 ? offersCountText(offers.length) : "متابعة العروض المقدمة لطلبك"}
        </Text>
      </View>

      {/* أكواد الخصم موجودة في v1 بس (في الديمو الدفع كاش ومفيش /coupons) */}
      {FEATURES.coupons ? (
      <View style={styles.couponBar}>
        <TouchableOpacity
          style={styles.applyCouponBtn}
          onPress={handleApplyCoupon}
          disabled={validatingCoupon}
        >
          {validatingCoupon ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.applyCouponText}>تطبيق</Text>
          )}
        </TouchableOpacity>
        <TextInput
          style={styles.couponInput}
          placeholder="كود خصم (اختياري)..."
          placeholderTextColor={AppColors.placeholder}
          value={couponCode}
          onChangeText={setCouponCode}
          autoCapitalize="characters"
          autoCorrect={false}
          textAlign="right"
        />
      </View>
      ) : null}

      {renderBody()}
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
  },
  headerTop: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontSize: 18, fontWeight: "800", color: AppColors.white },
  headerSub: { color: AppColors.border, fontSize: 12.5, textAlign: "right", marginTop: 8, fontWeight: "600" },
  couponBar: {
    flexDirection: "row-reverse",
    paddingHorizontal: 20,
    paddingTop: 14,
    gap: 8,
  },
  couponInput: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 1.2,
    borderColor: LUXURY_PALETTE.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
  },
  applyCouponBtn: {
    backgroundColor: LUXURY_PALETTE.gold,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  applyCouponText: { color: "#fff", fontWeight: "700", fontSize: 12.5 },
  listContent: { padding: 18, paddingBottom: 40 },
  offerCard: {
    backgroundColor: LUXURY_PALETTE.cardBg,
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1.2,
    borderColor: LUXURY_PALETTE.border,
  },
  cardHeader: { flexDirection: "row-reverse", alignItems: "center", marginBottom: 14 },
  stylistAvatar: { width: 56, height: 56, borderRadius: 28, marginLeft: 14 },
  avatarFallback: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: LUXURY_PALETTE.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 14,
  },
  avatarFallbackText: { fontSize: 20, fontWeight: "800", color: LUXURY_PALETTE.primary },
  stylistMeta: { flex: 1, alignItems: "flex-end" },
  stylistName: { fontSize: 15.5, fontWeight: "800", color: LUXURY_PALETTE.textMain },
  ratingRow: { flexDirection: "row-reverse", alignItems: "center", gap: 5, marginTop: 4 },
  ratingNum: { fontSize: 12, fontWeight: "700", color: LUXURY_PALETTE.textMain },
  sessionCount: { fontSize: 11, color: LUXURY_PALETTE.textMuted },
  specsRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6, marginTop: 6 },
  priceHighlight: { fontSize: 16, fontWeight: "900", color: LUXURY_PALETTE.primary },
  oldPrice: { fontSize: 13, color: AppColors.textSubtle, textDecorationLine: "line-through" },
  specDot: { color: AppColors.gold },
  durationText: { fontSize: 12, color: LUXURY_PALETTE.textMuted, fontWeight: "600" },
  messageBox: {
    backgroundColor: LUXURY_PALETTE.goldLight,
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  messageLabel: { fontSize: 11, fontWeight: "800", color: LUXURY_PALETTE.gold, textAlign: "right", marginBottom: 4 },
  messageContent: { fontSize: 12.5, color: LUXURY_PALETTE.textMain, textAlign: "right", lineHeight: 19 },
  btnRow: { flexDirection: "row-reverse", gap: 8 },
  btnDisabled: { opacity: 0.55 },
  rejectBtn: {
    paddingHorizontal: 12,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: AppColors.dangerMuted,
    backgroundColor: AppColors.dangerSoft,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },
  rejectBtnText: { color: AppColors.dangerDark, fontSize: 12, fontWeight: "700" },
  acceptBtn: {
    flex: 1,
    backgroundColor: LUXURY_PALETTE.primary,
    height: 46,
    borderRadius: 14,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  acceptBtnText: { color: AppColors.white, fontSize: 13, fontWeight: "800" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    marginTop: 80,
    gap: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1,
    borderColor: AppColors.border,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: LUXURY_PALETTE.textMain },
  emptySub: { fontSize: 12.5, color: LUXURY_PALETTE.textMuted, textAlign: "center", lineHeight: 19 },
  retryBtn: {
    marginTop: 10,
    backgroundColor: LUXURY_PALETTE.primary,
    paddingHorizontal: 22,
    height: 42,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  retryBtnText: { color: AppColors.white, fontSize: 13, fontWeight: "800" },
});