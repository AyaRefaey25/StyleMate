import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Feather from "@expo/vector-icons/Feather";
import useFocusRefresh from "../../../hooks/useFocusRefresh";

import axiosInstance from "../../../liv/axios";
import { getMyClientRequests } from "../../../api/requests";
import { getOffersForRequest } from "../../../api/offers";
import { useAppAlert } from "../../../context/AlertContext";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import { DATE_LOCALE } from "../../../utils/locale";
import { CornerBackButton, CORNER_BLOB_WIDTH } from "../../../components/shared/BackButton";
import { AppColors, TrialColors as C } from "../../../styles/colors";
import { Spacing, Radius, Type } from "../../../styles/design";
import SoftGradient from "../../../components/ui/SoftGradient";
import RingAvatar from "../../../components/ui/RingAvatar";

// فلاتر الطلبات اللي فوق القايمة
const FILTERS = [
  { key: "all", label: "الكل" },
  { key: "active", label: "نشطة" },
  { key: "booked", label: "محجوزة" },
  { key: "ended", label: "منتهية" },
];

// طول العنوان اللي فوق، وزرار الرجوع اللي في الركن بياخد نفس الطول
const HEADER_HEIGHT = 70;

// ألوان الشاشة، بقت من ألوان التصميم الجديد (نفس الأسامي القديمة عشان الكود اللي تحت ما يتغيرش)
const THEME = {
  primary: C.lavenderText,
  primaryLight: C.lavenderSoft,
  primaryBorder: C.lavenderSoft,
  gold: C.text,
  goldLight: C.limeSoft,
  goldBorder: C.limeSoft,
  success: "#15803D",
  danger: AppColors.danger,
  dangerLight: AppColors.dangerSoft,
  slate: C.textMuted,
  textDark: C.text,
  textMuted: C.textMuted,
  border: C.border,
  bg: C.card,
  card: C.background,
};

const extractOffers = (response) => {
  const payload = response?.data?.data ?? response?.data ?? response;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.offers)) return payload.offers;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const getReportedOffersCount = (request) => {
  const value =
    request?.offersCount ??
    request?.offers_count ??
    request?.activeOffersCount ??
    (Array.isArray(request?.offers) ? request.offers.length : undefined);
  const count = Number(value);
  return value !== undefined && value !== null && value !== "" && Number.isFinite(count) && count >= 0
    ? count
    : null;
};

const normalizeUpper = (val) => String(val || "").toUpperCase().trim();

export default function ClientRequestsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { showAlert } = useAppAlert();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyRequestId, setBusyRequestId] = useState(null);
  const [filter, setFilter] = useState("all"); // الفلتر المختار
  const isFetchingRef = useRef(false);

  const fetchRequests = async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const res = await getMyClientRequests();
      const payload = res?.data;
      let list = [];

      if (Array.isArray(payload)) {
        list = payload;
      } else if (Array.isArray(payload?.items)) {
        list = payload.items;
      } else if (Array.isArray(payload?.requests)) {
        list = payload.requests;
      } else if (Array.isArray(payload?.data)) {
        list = payload.data;
      }

      const checkableRequests = list.filter((req) =>
        ["PENDING", "OPEN", "OFFERED", "MATCHED", "ACCEPTED", "CONFIRMED", "BOOKED", "COMPLETED"].includes(
          normalizeUpper(req.status)
        )
      );

      const offersChecks = await Promise.allSettled(
        checkableRequests.map(async (req) => {
          const reqId = req._id || req.id;
          const offersRes = await getOffersForRequest(reqId);
          const allOffers = extractOffers(offersRes);

          const acceptedOffer =
            allOffers.find((o) =>
              ["ACCEPTED", "APPROVED", "CONFIRMED", "BOOKED"].includes(normalizeUpper(o?.status))
            ) || null;

          const activeOffers = allOffers.filter((o) => {
            const st = normalizeUpper(o?.status);
            return !st || ["PENDING", "ACTIVE", "OPEN", "SENT", "SUBMITTED"].includes(st);
          });

          const hasExpiredOffer = allOffers.some((o) =>
            ["EXPIRED", "TIMED_OUT", "OUTDATED"].includes(normalizeUpper(o?.status))
          );

          return {
            reqId,
            count: activeOffers.length,
            latestOffer: acceptedOffer || activeOffers[0] || allOffers[0] || null,
            hasAcceptedOffer: Boolean(acceptedOffer),
            hasExpiredOfferOnly: !acceptedOffer && activeOffers.length === 0 && hasExpiredOffer,
          };
        })
      );

      const offersMap = {};
      offersChecks.forEach((result) => {
        if (result.status === "fulfilled" && result.value?.reqId) {
          offersMap[String(result.value.reqId)] = result.value;
        } else if (result.status === "rejected") {
          console.log(
            "Error checking request offers:",
            result.reason?.response?.data || result.reason?.message
          );
        }
      });

      const enriched = list.map((item) => {
        const id = String(item._id || item.id);
        const check = offersMap[id];
        const reportedCount = getReportedOffersCount(item);
        return {
          ...item,
          liveOffersCount: check ? check.count : reportedCount ?? 0,
          offersCountVerified: Boolean(check),
          latestOffer: check ? check.latestOffer : item.latestOffer || null,
          hasVerifiedAcceptedOffer: check ? check.hasAcceptedOffer : false,
          hasExpiredOfferOnly: check ? check.hasExpiredOfferOnly : false,
        };
      });

      setRequests(enriched);
    } catch (error) {
      console.log("Error fetching client requests:", error?.response?.data || error.message);
      setRequests([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
      isFetchingRef.current = false;
    }
  };

  useFocusRefresh(() => {
      fetchRequests();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchRequests();
  }, []);

  const getRequestStatusInfo = (item) => {
    const isDirect =
      item.visibility === "direct" ||
      Boolean(item.stylist) ||
      Boolean(item.stylistId) ||
      String(item.title || "").includes("طلب حجز موعد خاص");

    const statusUpper = normalizeUpper(item.status);
    const bookingStatusUpper = normalizeUpper(item.bookingStatus || item.booking?.status);
    const offersCount = Number(item.liveOffersCount ?? getReportedOffersCount(item) ?? 0);

    const isCompleted =
      ["COMPLETED", "DONE", "FINISHED"].includes(statusUpper) ||
      ["COMPLETED", "DONE", "FINISHED"].includes(bookingStatusUpper) ||
      Boolean(item.completedAt);

    const hasAcceptedOffer =
      Boolean(item.hasVerifiedAcceptedOffer) ||
      Boolean(item.acceptedOffer || item.acceptedOfferId || item.accepted_offer) ||
      [item.offer, item.latestOffer, ...(Array.isArray(item.offers) ? item.offers : [])]
        .some((offer) =>
          ["ACCEPTED", "APPROVED", "CONFIRMED", "BOOKED"].includes(normalizeUpper(offer?.status))
        );

    const isBooked =
      !isCompleted &&
      (hasAcceptedOffer ||
        Boolean(item.bookingId || item.hasBooking) ||
        ["ACCEPTED", "CONFIRMED", "BOOKED", "MATCHED"].includes(statusUpper) ||
        ["ACCEPTED", "CONFIRMED", "BOOKED"].includes(bookingStatusUpper));

    const isCancelled = ["CANCELLED", "CANCELED"].includes(statusUpper);
    const isClosed = ["CLOSED", "EXPIRED"].includes(statusUpper);
    const isRejected = ["REJECTED", "DECLINED"].includes(statusUpper);
    const isPaused = ["PAUSED", "SUSPENDED", "INACTIVE"].includes(statusUpper);
    const hasExpiredOfferOnly = Boolean(item.hasExpiredOfferOnly);

    const isFinalState = isCompleted || isBooked || isCancelled || isClosed || isRejected;

    const hasActiveOffers =
      !isFinalState &&
      !isPaused &&
      (offersCount > 0 || statusUpper === "OFFERED");

    const isWaitingForOffers =
      !isFinalState &&
      !isPaused &&
      !hasActiveOffers &&
      !hasExpiredOfferOnly &&
      offersCount === 0;

    const editableStatus = ["PENDING", "OPEN"].includes(statusUpper);
    const reactivateCount = Number(
      item.reactivationsCount ?? item.reactivateCount ?? item.reactivationCount ?? 0
    );

    const bookedStatusText = isDirect
      ? "تم تأكيد الحجز مع المرافق"
      : "تم قبول عرض وتأكيد الحجز";

    const completedStatusText = "اكتمل الحجز بنجاح";

    return {
      isDirect,
      isBroadcast: !isDirect,
      statusUpper,
      offersCount,
      canEdit: editableStatus && offersCount === 0 && item.offersCountVerified === true,
      canCancel: !isFinalState && ["PENDING", "OPEN", "PAUSED"].includes(statusUpper),
      canReactivate: isPaused && reactivateCount < 3,
      canClose: !isFinalState && ["PENDING", "OPEN", "OFFERED", "PAUSED"].includes(statusUpper),
      isCompleted,
      isBooked,
      isRejected,
      isCancelled,
      isClosed,
      isPaused,
      hasExpiredOfferOnly,
      hasActiveOffers,
      isWaitingForOffers,
      bookedStatusText,
      completedStatusText,
    };
  };

  const runRequestPatch = async (item, endpointSuffix, successMessage, nextStatus) => {
    const requestId = item._id || item.id;
    if (!requestId) return;

    setBusyRequestId(String(requestId));
    try {
      const res = await axiosInstance.patch(`/requests/${requestId}/${endpointSuffix}`);
      const updatedFromApi = res?.data?.request || res?.data?.data || null;

      setRequests((prev) =>
        prev.map((req) => {
          if (String(req._id || req.id) !== String(requestId)) return req;
          if (updatedFromApi && typeof updatedFromApi === "object") {
            return { ...req, ...updatedFromApi };
          }
          const prevReactivations = Number(
            req.reactivationsCount ?? req.reactivateCount ?? req.reactivationCount ?? 0
          );
          return {
            ...req,
            status: nextStatus,
            ...(endpointSuffix === "reactivate"
              ? { reactivationsCount: prevReactivations + 1 }
              : {}),
          };
        })
      );

      showAlert("تم بنجاح", successMessage, { type: "success" });
    } catch (error) {
      console.log(`Error calling /requests/${requestId}/${endpointSuffix}:`, error?.response?.data || error.message);
      const errMsg = getArabicErrorMessage(error, "تعذر تنفيذ العملية، حاول مرة أخرى.");
      showAlert("تنبيه", errMsg, { type: "error" });
    } finally {
      setBusyRequestId(null);
    }
  };

  const handleCancelRequest = (item) => {
    showAlert(
      "إلغاء الطلب",
      "هل أنت متأكد من إلغاء هذا الطلب؟",
      {
        type: "warning",
        buttons: [
          { text: "تراجع", style: "cancel" },
          {
            text: "إلغاء الطلب",
            style: "destructive",
            onPress: () =>
              runRequestPatch(item, "cancel", "تم إلغاء الطلب بنجاح.", "CANCELLED"),
          },
        ],
      }
    );
  };

  const handleReactivateRequest = (item) => {
    showAlert(
      "إعادة تفعيل الطلب",
      "هل ترغب في إعادة تفعيل هذا الطلب واستقبال العروض مرة أخرى؟ (الحد الأقصى 3 مرات)",
      {
        type: "info",
        buttons: [
          { text: "إلغاء", style: "cancel" },
          {
            text: "إعادة تفعيل",
            onPress: () =>
              runRequestPatch(item, "reactivate", "تمت إعادة تفعيل الطلب بنجاح.", "OPEN"),
          },
        ],
      }
    );
  };

  const handleCloseRequest = (item) => {
    showAlert(
      "إغلاق الطلب نهائياً",
      "سيتم إغلاق هذا الطلب نهائياً ولن يستقبل عروضاً جديدة. هل تريد المتابعة؟",
      {
        type: "warning",
        buttons: [
          { text: "تراجع", style: "cancel" },
          {
            text: "إغلاق نهائي",
            style: "destructive",
            onPress: () =>
              runRequestPatch(item, "close", "تم إغلاق الطلب نهائياً.", "CLOSED"),
          },
        ],
      }
    );
  };

  const handleEditRequest = async (item) => {
    const requestId = item._id || item.id;
    if (!requestId) return;

    try {
      const latestOffers = extractOffers(await getOffersForRequest(requestId));
      const latestCount = latestOffers.length;
      setRequests((current) =>
        current.map((request) =>
          String(request._id || request.id) === String(requestId)
            ? {
                ...request,
                liveOffersCount: latestCount,
                offersCountVerified: true,
                latestOffer: latestOffers[0] || null,
              }
            : request
        )
      );
      if (latestCount > 0) {
        showAlert(
          "تعذر تعديل الطلب",
          "لم يعد بالإمكان تعديل الطلب بعد استلام عرض واحد أو أكثر.",
          { type: "warning" }
        );
        return;
      }

      navigation.navigate("PostRequest", {
        editRequest: item,
        editRequestId: requestId,
      });
    } catch (error) {
      console.log("Error verifying request offers before edit:", error?.response?.data || error.message);
      showAlert(
        "تعذر التحقق",
        "تعذر التحقق من العروض الحالية، لذلك لم نفتح التعديل. حدّث قائمة الطلبات وحاول مرة أخرى.",
        { type: "error" }
      );
    }
  };

  const handleCardPress = (item) => {
    const requestId = item._id || item.id;
    const { isDirect, hasActiveOffers } = getRequestStatusInfo(item);

    navigation.navigate("OffersScreen", {
      requestId,
      request: item,
      isDirect,
      hasActiveOffers,
    });
  };

  const renderItem = ({ item }) => {
    const requestId = String(item.id || item._id);
    const isRowBusy = busyRequestId === requestId;

    const {
      isDirect,
      isBroadcast,
      offersCount,
      isCompleted,
      isRejected,
      isCancelled,
      isClosed,
      isPaused,
      hasExpiredOfferOnly,
      hasActiveOffers,
      isWaitingForOffers,
      isBooked,
      bookedStatusText,
      completedStatusText,
      canEdit,
      canCancel,
      canReactivate,
      canClose,
    } = getRequestStatusInfo(item);

    const stylistObj = item.stylist || item.stylistId || {};
    const stylistName = stylistObj.name || stylistObj.nameAr || (isDirect ? "خبير مظهر خاص" : null);
    const stylistAvatar = stylistObj.profileImage || stylistObj.user?.profileImage;

    const dateVal = item.date || item.createdAt;
    const formattedDate = dateVal
      ? new Date(dateVal).toLocaleDateString(DATE_LOCALE, {
          weekday: "short",
          month: "short",
          day: "numeric",
        })
      : "موعد مقترح";

    let priceText = "200";
    if (item.budgetRange?.min) {
      const minVal = item.budgetRange.min;
      const maxVal = item.budgetRange.max || minVal;
      priceText = minVal === maxVal ? `${minVal}` : `${minVal} - ${maxVal}`;
    } else if (item.price || item.budget) {
      priceText = `${item.price || item.budget}`;
    }

    const isInactiveCard = isRejected || isCancelled || isClosed;
    const title = item.title || (isBroadcast ? "جلسة استشارة ومرافقة مظهر" : "طلب حجز موعد خاص");

    return (
      <View style={[styles.card, isInactiveCard && styles.cardInactive]}>
        {/* فوق: تدرّج لون (بنفسجي للطلب العام، ليموني للطلب المباشر) */}
        <TouchableOpacity
          style={styles.cardTop}
          activeOpacity={0.9}
          onPress={() => handleCardPress(item)}
        >
          <SoftGradient
            id={`req-${requestId}`}
            from={isBroadcast ? "#F3F0FF" : "#FAFDEB"}
            to={isBroadcast ? "#DCD5FF" : "#E2F59B"}
          />
          {isBroadcast ? (
            <View style={styles.typeIconCircle}>
              <Ionicons name="megaphone" size={22} color={C.lavenderText} />
            </View>
          ) : (
            <RingAvatar uri={stylistAvatar} name={stylistName || "M"} size={52} id={`reqav-${requestId}`} />
          )}
          <View style={styles.cardMeta}>
            <Text style={styles.typeLabel}>
              {isBroadcast ? "طلب عام للجميع" : "طلب مباشر لمرافق"}
            </Text>
            <Text style={styles.requestTitle} numberOfLines={2}>
              {title}
            </Text>
            {isDirect && stylistName ? (
              <Text style={styles.stylistSubName}>
                مع <Text style={styles.boldName}>{stylistName}</Text>
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>

        <View style={styles.cardBottom}>
          {/* التاريخ والوقت والسعر في كبسولات بيضا */}
          <View style={styles.chipsRow}>
            <View style={styles.infoChip}>
              <Ionicons name="calendar-outline" size={13} color={C.lavenderText} />
              <Text style={styles.infoChipText}>{formattedDate}</Text>
            </View>
            <View style={styles.infoChip}>
              <Ionicons name="time-outline" size={13} color={C.lavenderText} />
              <Text style={styles.infoChipText}>{item.time || "18:00"}</Text>
            </View>
            <View style={[styles.infoChip, styles.priceChip]}>
              <Text style={styles.priceChipText}>{priceText} ج.م</Text>
            </View>
          </View>

          {/* حالة الطلب */}
          <View style={styles.statusRow}>
            {isCompleted ? (
              <View style={styles.statusInfoWrap}>
                <Ionicons name="checkmark-done-circle" size={17} color={THEME.success} />
                <Text style={[styles.statusText, { color: THEME.success }]}>{completedStatusText}</Text>
              </View>
            ) : isBooked ? (
              <View style={styles.statusInfoWrap}>
                <Ionicons name="shield-checkmark" size={17} color={C.lavender} />
                <Text style={styles.statusText}>{bookedStatusText}</Text>
              </View>
            ) : isRejected ? (
              <View style={styles.statusInfoWrap}>
                <View style={[styles.statusDot, { backgroundColor: THEME.danger }]} />
                <Text style={[styles.statusText, { color: THEME.danger }]}>اعتذر المرافق عن هذا الموعد</Text>
              </View>
            ) : isCancelled ? (
              <View style={styles.statusInfoWrap}>
                <View style={[styles.statusDot, { backgroundColor: THEME.danger }]} />
                <Text style={[styles.statusText, { color: THEME.danger }]}>تم إلغاء الطلب</Text>
              </View>
            ) : isClosed ? (
              <View style={styles.statusInfoWrap}>
                <View style={[styles.statusDot, { backgroundColor: C.textMuted }]} />
                <Text style={styles.statusTextMuted}>تم إغلاق الطلب نهائياً</Text>
              </View>
            ) : isPaused ? (
              <View style={styles.statusInfoWrap}>
                <Ionicons name="pause-circle-outline" size={16} color={C.textMuted} />
                <Text style={styles.statusTextMuted}>الطلب متوقف مؤقتاً</Text>
              </View>
            ) : hasExpiredOfferOnly ? (
              <View style={styles.statusInfoWrap}>
                <Ionicons name="hourglass-outline" size={16} color={C.textMuted} />
                <Text style={styles.statusTextMuted}>انتهت صلاحية العرض السابق</Text>
              </View>
            ) : hasActiveOffers ? (
              <>
                <View style={styles.statusInfoWrap}>
                  <View style={[styles.statusDot, { backgroundColor: C.lavender }]} />
                  <Text style={styles.statusText}>{`لديك (${offersCount || 1}) عروض`}</Text>
                </View>
                <TouchableOpacity
                  style={styles.offersButton}
                  activeOpacity={0.88}
                  onPress={() => handleCardPress(item)}
                >
                  <Text style={styles.offersButtonText}>{isDirect ? "تأكيد الحجز" : "عرض العروض"}</Text>
                  <Ionicons name="chevron-back" size={14} color={C.onLime} />
                </TouchableOpacity>
              </>
            ) : isWaitingForOffers ? (
              <View style={styles.statusInfoWrap}>
                <Ionicons name="time-outline" size={16} color={C.lavender} />
                <Text style={styles.statusTextMuted}>
                  {isBroadcast ? "بانتظار تقديم العروض..." : "بانتظار رد وموافقة المرافق..."}
                </Text>
              </View>
            ) : (
              <View style={styles.statusInfoWrap}>
                <Ionicons name="information-circle-outline" size={16} color={C.textMuted} />
                <Text style={styles.statusTextMuted}>الطلب غير نشط</Text>
              </View>
            )}
          </View>

          {/* أزرار إدارة الطلب */}
          {canEdit || canReactivate || canCancel || canClose ? (
            <View style={styles.manageButtonsRow}>
              {isRowBusy ? (
                <ActivityIndicator size="small" color={C.lavender} />
              ) : (
                <>
                  {canEdit ? (
                    <TouchableOpacity style={styles.manageBtn} onPress={() => handleEditRequest(item)} activeOpacity={0.85}>
                      <Feather name="edit-2" size={13} color={C.lavenderText} />
                      <Text style={styles.manageBtnText}>تعديل</Text>
                    </TouchableOpacity>
                  ) : null}
                  {canReactivate ? (
                    <TouchableOpacity style={styles.manageBtn} onPress={() => handleReactivateRequest(item)} activeOpacity={0.85}>
                      <Ionicons name="refresh-outline" size={14} color={C.lavenderText} />
                      <Text style={styles.manageBtnText}>إعادة تفعيل</Text>
                    </TouchableOpacity>
                  ) : null}
                  {canCancel ? (
                    <TouchableOpacity style={styles.manageBtn} onPress={() => handleCancelRequest(item)} activeOpacity={0.85}>
                      <Ionicons name="close-circle-outline" size={14} color={THEME.danger} />
                      <Text style={[styles.manageBtnText, { color: THEME.danger }]}>إلغاء</Text>
                    </TouchableOpacity>
                  ) : null}
                  {canClose ? (
                    <TouchableOpacity style={styles.manageBtn} onPress={() => handleCloseRequest(item)} activeOpacity={0.85}>
                      <Ionicons name="lock-closed-outline" size={13} color={C.textMuted} />
                      <Text style={[styles.manageBtnText, { color: C.textMuted }]}>إغلاق</Text>
                    </TouchableOpacity>
                  ) : null}
                </>
              )}
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  // كل طلب بيتحط في قسم من الأقسام بتاعة الفلتر
  const categoryOf = (item) => {
    const info = getRequestStatusInfo(item);
    if (info.isBooked || info.isCompleted) return "booked";
    if (info.isCancelled || info.isClosed || info.isRejected) return "ended";
    return "active";
  };
  const activeCount = requests.filter((req) => categoryOf(req) === "active").length;
  const visibleRequests =
    filter === "all" ? requests : requests.filter((req) => categoryOf(req) === filter);

  // فوق القايمة: كارت متدرّج فيه عدد الطلبات النشطة وزرار «طلب جديد»، وبعده الفلاتر
  const renderListHeader = () => (
    <View>
      <View style={styles.hero}>
        <SoftGradient id="reqHero" from="#EFEBFF" to="#F8FCE9" />
        <View style={styles.heroText}>
          <Text style={styles.heroTitle}>
            {activeCount === 0
              ? "لا توجد طلبات نشطة"
              : activeCount === 1
              ? "لديك طلب نشط"
              : `لديك ${activeCount} طلبات نشطة`}
          </Text>
          <Text style={styles.heroSub}>تابع العروض واحجز مرافقك من هنا</Text>
          <TouchableOpacity
            style={styles.heroBtn}
            onPress={() => navigation.navigate("PostRequest")}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={16} color={C.onLime} />
            <Text style={styles.heroBtnText}>طلب جديد</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.heroArt}>
          <View style={styles.heroHalo} />
          <View style={styles.heroIconCircle}>
            <Ionicons name="calendar" size={32} color={C.lavender} />
          </View>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersRow}
      >
        {FILTERS.map((option) => {
          const active = filter === option.key;
          return (
            <TouchableOpacity
              key={option.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilter(option.key)}
              activeOpacity={0.85}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{option.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={[styles.header, { paddingRight: CORNER_BLOB_WIDTH }]}>
        <Text style={styles.headerTitle}>طلباتي</Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.lavender} />
        </View>
      ) : (
        <FlatList
          data={visibleRequests}
          keyExtractor={(item) => String(item.id || item._id)}
          renderItem={renderItem}
          ListHeaderComponent={renderListHeader}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="file-tray-outline" size={30} color={C.lavender} />
              <Text style={styles.emptyTitle}>
                {requests.length === 0 ? "لم تنشر أي طلب بعد" : "لا توجد طلبات في هذا القسم"}
              </Text>
              {requests.length === 0 ? (
                <Text style={styles.emptySubtitle}>
                  انشر طلبك من زر «طلب جديد»، وتابع جميع العروض من هنا.
                </Text>
              ) : null}
            </View>
          }
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom + 96, 112) },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={C.lavender}
              colors={[C.lavender]}
            />
          }
        />
      )}

      <CornerBackButton height={HEADER_HEIGHT} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.card },
  header: { height: HEADER_HEIGHT, justifyContent: "center", paddingHorizontal: Spacing.lg },
  headerTitle: { ...Type.display, color: C.text, textAlign: "right" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  listContent: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs },

  // الكارت المتدرّج اللي فوق
  hero: {
    flexDirection: "row-reverse",
    alignItems: "center",
    borderRadius: Radius.xl,
    overflow: "hidden",
    padding: Spacing.lg,
    minHeight: 140,
  },
  heroText: { flex: 1, alignItems: "flex-end" },
  heroTitle: { ...Type.title, fontSize: 19, color: C.text, textAlign: "right" },
  heroSub: { ...Type.caption, color: C.textMuted, textAlign: "right", marginTop: 2 },
  heroBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    marginTop: Spacing.md,
    backgroundColor: C.lime,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  heroBtnText: { ...Type.label, color: C.onLime },
  heroArt: { width: 100, height: 100, justifyContent: "center", alignItems: "center" },
  heroHalo: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  heroIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },

  // الفلاتر
  filtersRow: { flexDirection: "row-reverse", gap: Spacing.sm, paddingVertical: Spacing.md },
  filterChip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  filterChipActive: { backgroundColor: C.lime, borderColor: C.lime },
  filterText: { ...Type.label, color: C.textMuted },
  filterTextActive: { color: C.onLime },

  // كارت الطلب
  card: {
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    overflow: "hidden",
    marginBottom: Spacing.md,
  },
  cardInactive: { opacity: 0.6 },
  cardTop: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  typeIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },
  cardMeta: { flex: 1, alignItems: "flex-end" },
  typeLabel: { ...Type.caption, fontSize: 11, color: C.lavenderText },
  requestTitle: { ...Type.subtitle, color: C.text, textAlign: "right" },
  stylistSubName: { ...Type.caption, color: C.textMuted, marginTop: 2 },
  boldName: { color: C.text, fontFamily: Type.label.fontFamily },

  cardBottom: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.lg },
  chipsRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: Spacing.sm },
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
  priceChip: { backgroundColor: C.lavenderSoft },
  priceChipText: { ...Type.label, fontSize: 12.5, color: C.lavenderText },

  statusRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  statusInfoWrap: { flexDirection: "row-reverse", alignItems: "center", gap: 6, flexShrink: 1 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { ...Type.label, fontSize: 12.5, color: C.text },
  statusTextMuted: { ...Type.caption, fontSize: 12.5, color: C.textMuted },
  offersButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.lime,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  offersButtonText: { ...Type.label, fontSize: 12.5, color: C.onLime },

  manageButtonsRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    alignItems: "center",
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  manageBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: C.card,
  },
  manageBtnText: { ...Type.label, fontSize: 12, color: C.lavenderText },

  emptyBox: {
    alignItems: "center",
    gap: Spacing.xs,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.lg,
    backgroundColor: C.background,
  },
  emptyTitle: { ...Type.subtitle, color: C.text, textAlign: "center" },
  emptySubtitle: { ...Type.caption, color: C.textMuted, textAlign: "center", lineHeight: 20 },
});
