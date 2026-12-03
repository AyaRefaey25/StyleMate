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
  AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useIsFocused } from "@react-navigation/native";
import useFocusRefresh from "../../../hooks/useFocusRefresh";
import Ionicons from "@expo/vector-icons/Ionicons";

import { getOffersForRequest, acceptOffer, rejectOffer } from "../../../api/offers";
import { cancelClientRequest } from "../../../api/requests";
import axiosInstance from "../../../liv/axios";
import { useNotification } from "../../../context/NotificationContext";
import { useAppAlert } from "../../../context/AlertContext";
import { formatAverageRating, getRatingSummary } from "../../../utils/reviewUtils";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import { CornerBackButton, CORNER_BLOB_WIDTH } from "../../../components/shared/BackButton";
import { FEATURES } from "../../../config/appMode";
import { AppColors, TrialColors as C } from "../../../styles/colors";
import { Spacing, Radius, Type } from "../../../styles/design";
import SoftGradient from "../../../components/ui/SoftGradient";
import RingAvatar from "../../../components/ui/RingAvatar";
import { DATE_LOCALE } from "../../../utils/locale";

// طول العنوان اللي فوق (العنوان + سطر صغير تحته)، وزرار الرجوع اللي في الركن بياخد نفس الطول
const HEADER_HEIGHT = 84;

// ألوان الشاشة من التصميم الجديد (نفس الأسامي القديمة عشان الكود ما يتغيرش)
const LUXURY_PALETTE = {
  primary: C.lavender,
  primaryLight: C.lavenderSoft,
  gold: C.ink,
  goldLight: C.card,
  bg: C.card,
  cardBg: C.background,
  textMain: C.text,
  textMuted: C.textMuted,
  border: C.border,
};

const MIN_FETCH_GAP_MS = 30000;
const OFFERS_POLL_INTERVAL_MS = 60000;

const getOfferId = (offer) => String(offer?._id || offer?.id || "");

// حالة العرض الحقيقية. العرض بينتهي أول ما ميعاد الجلسة ييجي، فلو لسه مكتوب PENDING
// بس ميعاده فات، بنعتبره منتهي (السيرفر هيقول كده برده لو حاولنا نقبله)
const getOfferState = (offer) => {
  const status = String(offer?.status || "PENDING").toUpperCase();
  const expiresAt = offer?.expiresAt ? new Date(offer.expiresAt).getTime() : null;
  if (status === "PENDING" && expiresAt && expiresAt < Date.now()) return "EXPIRED";
  return status;
};

// الكلام اللي بيظهر مكان الزراير لما العرض ميبقاش متاح
const OFFER_STATE_TEXT = {
  EXPIRED: { icon: "hourglass-outline", text: "انتهت صلاحية العرض لأن موعد الجلسة قد مضى" },
  ACCEPTED: { icon: "checkmark-circle-outline", text: "تم قبول هذا العرض" },
  REJECTED: { icon: "close-circle-outline", text: "استبعدت هذا العرض" },
  WITHDRAWN: { icon: "arrow-undo-outline", text: "سحب المرافق هذا العرض" },
  CLOSED: { icon: "lock-closed-outline", text: "تم إغلاق هذا العرض" },
};

// حالات الطلب اللي خلاص انتهى فيها (مفيش داعي لزرار إلغاء)
const FINISHED_REQUEST_STATUSES = ["CANCELLED", "CLOSED", "FULFILLED", "DECLINED"];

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
  const [cancelling, setCancelling] = useState(false);
  // حالة الطلب لو جاتلنا من الشاشة اللي قبلها (من الإشعار بتيجي من غيرها)
  const requestStatus = String(routeParams.request?.status || "").toUpperCase();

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

  // إلغاء الطلب كله من هنا، من غير ما العميلة تدوّر عليه في «طلباتي»
  const handleCancelRequest = () => {
    if (cancelling || !requestId) return;
    showAlert("إلغاء الطلب", "هل أنت متأكد من إلغاء هذا الطلب؟ سيتم إغلاق جميع العروض المقدمة عليه.", {
      type: "warning",
      buttons: [
        { text: "رجوع", style: "cancel" },
        {
          text: "إلغاء الطلب",
          onPress: async () => {
            try {
              setCancelling(true);
              await cancelClientRequest(requestId);
              showAlert("تم إلغاء الطلب", "يمكنك الآن نشر طلب جديد.", {
                type: "success",
                onOk: () => navigation.navigate("ClientRequests"),
              });
            } catch (err) {
              showAlert("تعذر إلغاء الطلب", getArabicErrorMessage(err, "حاول مرة أخرى بعد قليل."), {
                type: "error",
              });
            } finally {
              setCancelling(false);
            }
          },
        },
      ],
    });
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
    const offerState = getOfferState(item);

    // تحديد نص الزرار: "تأكيد" للطلب المباشر، و"موافقة" للطلب العام
    const isDirectOffer = isDirectRequestContext(routeParams, item);
    const acceptLabel = isDirectOffer ? "تأكيد" : "موافقة";

    return (
      <View style={styles.offerCard}>
        {/* فوق: صورة المرافق بحلقة ملونة، الاسم والتقييم، والسعر على الشمال */}
        <View style={styles.cardHeader}>
          <RingAvatar uri={stylistImage} name={stylistName} size={62} id={`offer-${offerId}`} />
          <View style={styles.stylistMeta}>
            <Text style={styles.stylistName} numberOfLines={1}>{stylistName}</Text>
            <View style={styles.ratingRow}>
              <View style={styles.ratingChip}>
                <Ionicons name="star" size={12} color={C.star} />
                <Text style={styles.ratingNum}>
                  {formatAverageRating(rating.averageRating)} ({rating.totalReviews})
                </Text>
              </View>
              {completedSessions > 0 ? (
                <Text style={styles.sessionCount}>{completedSessions} جلسة سابقة</Text>
              ) : null}
            </View>
          </View>
          <View style={styles.priceBox}>
            <Text style={styles.priceHighlight}>{finalPrice}</Text>
            <Text style={styles.priceCurrency}>ج.م</Text>
            {appliedDiscount > 0 ? <Text style={styles.oldPrice}>{item.price}</Text> : null}
          </View>
        </View>

        <View style={styles.chipsRow}>
          <View style={styles.infoChip}>
            <Ionicons name="time-outline" size={13} color={C.lavenderText} />
            <Text style={styles.infoChipText}>{durationHours} ساعة مرافقة</Text>
          </View>
        </View>

        {/* رسالة المرافق في فقاعة بيضا */}
        <View style={styles.messageBox}>
          <Ionicons name="chatbubble-ellipses" size={16} color={C.lavender} />
          <Text style={styles.messageContent}>
            {item.message?.trim() || "يسعدني مرافقتك ومساعدتك في اختيار وتنسيق أفضل الإطلالات."}
          </Text>
        </View>

        {offerState !== "PENDING" ? (
          <View style={styles.offerStateRow}>
            <Ionicons
              name={(OFFER_STATE_TEXT[offerState] || OFFER_STATE_TEXT.CLOSED).icon}
              size={16}
              color={C.textMuted}
            />
            <Text style={styles.offerStateText}>
              {(OFFER_STATE_TEXT[offerState] || OFFER_STATE_TEXT.CLOSED).text}
            </Text>
          </View>
        ) : (
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[styles.acceptBtn, anyBusy && !isBusy && styles.btnDisabled]}
              activeOpacity={0.85}
              disabled={anyBusy}
              onPress={() => handleAccept(item)}
            >
              {isBusy ? (
                <ActivityIndicator color={C.onLime} size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={18} color={C.onLime} />
                  <Text style={styles.acceptBtnText}>{acceptLabel}</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.rejectBtn, anyBusy && styles.btnDisabled]}
              disabled={anyBusy}
              onPress={() => handleReject(item)}
              activeOpacity={0.85}
            >
              <Ionicons name="close" size={16} color={AppColors.dangerDark} />
              <Text style={styles.rejectBtnText}>استبعاد</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const openOffersCount = offers.filter((o) => getOfferState(o) === "PENDING").length;
  const hasAcceptedOffer = offers.some((o) => getOfferState(o) === "ACCEPTED");
  const allOffersExpired = offers.length > 0 && offers.every((o) => getOfferState(o) === "EXPIRED");
  // زرار الإلغاء يظهر طول ما الطلب مخلصش ومفيش عرض اتقبل
  const canCancelRequest =
    Boolean(requestId) && !hasAcceptedOffer && !FINISHED_REQUEST_STATUSES.includes(requestStatus);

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
          <SoftGradient id="offersEmpty" from="#EFEBFF" to="#F8FCE9" />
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
          <SoftGradient id="offersEmpty" from="#EFEBFF" to="#F8FCE9" />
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
        ListHeaderComponent={
          <View>
            <View style={styles.hero}>
              <SoftGradient id="offersHero" from="#EFEBFF" to="#F8FCE9" />
              <View style={styles.heroText}>
                <Text style={styles.heroKicker}>طلبك</Text>
                <Text style={styles.heroTitle} numberOfLines={2}>
                  {routeParams.request?.title || "طلب مرافقة"}
                </Text>
                <View style={styles.heroChips}>
                  {routeParams.request?.date ? (
                    <View style={styles.infoChip}>
                      <Ionicons name="calendar-outline" size={13} color={C.lavenderText} />
                      <Text style={styles.infoChipText}>
                        {new Date(routeParams.request.date).toLocaleDateString(DATE_LOCALE, {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </Text>
                    </View>
                  ) : null}
                  {routeParams.request?.time ? (
                    <View style={styles.infoChip}>
                      <Ionicons name="time-outline" size={13} color={C.lavenderText} />
                      <Text style={styles.infoChipText}>{routeParams.request.time}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              <View style={styles.heroCount}>
                <Text style={styles.heroCountNum}>{openOffersCount}</Text>
                <Text style={styles.heroCountLabel}>عروض</Text>
              </View>
            </View>
          {allOffersExpired ? (
            <View style={styles.expiredNotice}>
              <Ionicons name="information-circle-outline" size={18} color={C.lavenderText} />
              <Text style={styles.expiredNoticeText}>
                انتهت جميع العروض لأن موعد الجلسة قد مضى. الطلب ما زال مفتوحاً ويشغل مكانك، فألغِه من الزر بالأسفل لتتمكن من نشر طلب جديد بموعد آخر.
              </Text>
            </View>
          ) : null}
          </View>
        }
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
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      {/* العنوان وتحته عدد العروض، وسايب مكان على اليمين لزرار الرجوع */}
      <View style={[styles.header, { paddingRight: CORNER_BLOB_WIDTH }]}>
        <Text style={styles.headerTitle}>العروض</Text>
        <Text style={styles.headerSub}>
          {openOffersCount > 0 ? offersCountText(openOffersCount) : "متابعة العروض المقدمة لطلبك"}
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
            <ActivityIndicator size="small" color={C.onLime} />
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

      {/* تحت: إلغاء الطلب، وطريق سريع لـ«طلباتي» */}
      {!loading ? (
        <View style={styles.requestActions}>
          {canCancelRequest ? (
            <TouchableOpacity
              style={[styles.cancelRequestBtn, cancelling && styles.btnDisabled]}
              onPress={handleCancelRequest}
              disabled={cancelling}
              activeOpacity={0.85}
            >
              {cancelling ? (
                <ActivityIndicator size="small" color={AppColors.dangerDark} />
              ) : (
                <>
                  <Ionicons name="close-circle-outline" size={17} color={AppColors.dangerDark} />
                  <Text style={styles.cancelRequestText}>إلغاء الطلب</Text>
                </>
              )}
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={styles.myRequestsBtn}
            onPress={() => navigation.navigate("ClientRequests")}
            activeOpacity={0.85}
          >
            <Ionicons name="list-outline" size={17} color={C.lavenderText} />
            <Text style={styles.myRequestsText}>طلباتي</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* لو جاية من إشعار ومفيش صفحة قبلها، الرجوع يوديها لـ«طلباتي» */}
      <CornerBackButton
        height={HEADER_HEIGHT}
        onPress={() =>
          navigation.canGoBack() ? navigation.goBack() : navigation.navigate("ClientRequests")
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.card },
  header: {
    height: HEADER_HEIGHT,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: Spacing.lg,
  },
  headerTitle: { ...Type.display, color: C.text, textAlign: "right" },
  headerSub: { ...Type.caption, color: C.textMuted, textAlign: "right" },

  couponBar: { flexDirection: "row-reverse", paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.sm },
  couponInput: {
    flex: 1,
    backgroundColor: C.background,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    height: 46,
    ...Type.body,
    color: C.text,
  },
  applyCouponBtn: {
    backgroundColor: C.lime,
    height: 46,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  applyCouponText: { ...Type.label, color: C.onLime },

  listContent: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: Spacing.xl },

  // الكارت المتدرّج اللي فوق
  hero: {
    flexDirection: "row-reverse",
    alignItems: "center",
    borderRadius: Radius.xl,
    overflow: "hidden",
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  heroText: { flex: 1, alignItems: "flex-end" },
  heroKicker: { ...Type.caption, color: C.lavenderText },
  heroTitle: { ...Type.title, color: C.text, textAlign: "right" },
  heroChips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: Spacing.sm, marginTop: Spacing.sm },
  heroCount: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },
  heroCountNum: { ...Type.display, fontSize: 26, lineHeight: 32, color: C.lavenderText },
  heroCountLabel: { ...Type.caption, fontSize: 11, lineHeight: 14, color: C.textMuted },

  infoChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: C.card,
  },
  infoChipText: { ...Type.caption, color: C.text },

  // كارت العرض
  offerCard: {
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  cardHeader: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.md },
  stylistMeta: { flex: 1, alignItems: "flex-end" },
  stylistName: { ...Type.subtitle, color: C.text, textAlign: "right" },
  ratingRow: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.sm, marginTop: 4 },
  ratingChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: C.card,
  },
  ratingNum: { ...Type.caption, fontSize: 11.5, color: C.text },
  sessionCount: { ...Type.caption, fontSize: 11, color: C.textMuted },
  priceBox: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 70,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: C.lime,
  },
  priceHighlight: { ...Type.title, fontSize: 18, lineHeight: 24, color: C.onLime },
  priceCurrency: { ...Type.caption, fontSize: 11, lineHeight: 14, color: C.onLime },
  oldPrice: { ...Type.caption, fontSize: 11, color: C.onLime, opacity: 0.6, textDecorationLine: "line-through" },
  chipsRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: Spacing.sm, marginTop: Spacing.md },
  messageBox: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: Spacing.sm,
    backgroundColor: C.card,
    borderRadius: Radius.md,
    borderTopRightRadius: 6,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  messageContent: { flex: 1, ...Type.caption, fontSize: 12.5, lineHeight: 20, color: C.text, textAlign: "right" },

  // الزراير: موافقة ليموني كبير، واستبعاد كبسولة بيضا
  btnRow: { flexDirection: "row-reverse", gap: Spacing.sm, marginTop: Spacing.md },
  btnDisabled: { opacity: 0.55 },
  acceptBtn: {
    flex: 1,
    backgroundColor: C.lime,
    height: 48,
    borderRadius: Radius.pill,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  acceptBtnText: { ...Type.subtitle, fontSize: 14, color: C.onLime },
  rejectBtn: {
    height: 48,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    backgroundColor: C.card,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },
  rejectBtnText: { ...Type.label, fontSize: 12.5, color: AppColors.dangerDark },
  offerStateRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: C.card,
  },
  offerStateText: { ...Type.label, fontSize: 12.5, color: C.textMuted },
  expiredNotice: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: Spacing.sm,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: C.lavenderSoft,
  },
  expiredNoticeText: { flex: 1, ...Type.caption, fontSize: 12.5, lineHeight: 20, color: C.text, textAlign: "right" },

  // الشريط اللي تحت
  requestActions: {
    flexDirection: "row-reverse",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    backgroundColor: C.card,
  },
  cancelRequestBtn: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 48,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: AppColors.dangerBorder,
    backgroundColor: C.card,
  },
  cancelRequestText: { ...Type.label, color: AppColors.dangerDark },
  myRequestsBtn: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 48,
    borderRadius: Radius.pill,
    backgroundColor: C.lavenderSoft,
  },
  myRequestsText: { ...Type.label, color: C.lavenderText },

  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyContainer: {
    margin: Spacing.lg,
    borderRadius: Radius.xl,
    overflow: "hidden",
    alignItems: "center",
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Spacing.xs,
  },
  emptyTitle: { ...Type.title, color: C.text, textAlign: "center" },
  emptySub: { ...Type.caption, color: C.textMuted, textAlign: "center", lineHeight: 22 },
  retryBtn: {
    marginTop: Spacing.sm,
    backgroundColor: C.lime,
    paddingHorizontal: Spacing.xl,
    height: 46,
    borderRadius: Radius.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  retryBtnText: { ...Type.label, color: C.onLime },
});
