import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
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
      "هل أنتِ متأكدة من إلغاء هذا الطلب؟",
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
      "هل ترغبين في إعادة تفعيل هذا الطلب واستقبال العروض مرة أخرى؟ (الحد الأقصى 3 مرات)",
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
      "سيتم إغلاق هذا الطلب نهائياً ولن يستقبل عروضاً جديدة. هل تريدين المتابعة؟",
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

    return (
      <View style={[styles.card, isInactiveCard && styles.cardRejected]}>
        <View style={styles.cardTopHeader}>
          <View style={styles.priceBadge}>
            <Text style={styles.priceNum}>{priceText}</Text>
            <Text style={styles.priceCurrency}>ج.م</Text>
          </View>

          <View
            style={[
              styles.typeBadge,
              isBroadcast ? styles.typeBadgeBroadcast : styles.typeBadgeDirect,
            ]}
          >
            <Ionicons
              name={isBroadcast ? "megaphone-outline" : "person-outline"}
              size={12}
              color={isBroadcast ? THEME.gold : THEME.primary}
            />
            <Text
              style={[
                styles.typeBadgeText,
                { color: isBroadcast ? THEME.gold : THEME.primary },
              ]}
            >
              {isBroadcast ? "طلب عام للجميع" : "طلب مباشر لمرافق"}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.cardBody}
          activeOpacity={0.85}
          onPress={() => handleCardPress(item)}
        >
          <View style={styles.cardMeta}>
            <Text style={styles.requestTitle}>
              {item.title || (isBroadcast ? "جلسة استشارة ومرافقة مظهر" : "طلب حجز موعد خاص")}
            </Text>

            {isDirect && stylistName ? (
              <Text style={styles.stylistSubName}>
                المرافق المطلوب: <Text style={styles.boldName}>{stylistName}</Text>
              </Text>
            ) : null}

            <View style={styles.dateRow}>
              <Ionicons name="calendar-outline" size={13} color={THEME.textMuted} />
              <Text style={styles.dateText}>{formattedDate}</Text>
              <Text style={styles.dot}>•</Text>
              <Ionicons name="time-outline" size={13} color={THEME.textMuted} />
              <Text style={styles.dateText}>{item.time || "18:00"}</Text>
            </View>
          </View>

          {isBroadcast ? (
            <View style={styles.broadcastIconCircle}>
              <Feather name="shopping-bag" size={20} color={THEME.primary} />
            </View>
          ) : stylistAvatar ? (
            <Image source={{ uri: stylistAvatar }} style={styles.avatarImg} />
          ) : (
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitial}>
                {(stylistName || "M").charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* سطر الحالة الدقيقة للطلب */}
        <View style={styles.actionRow}>
          {isCompleted ? (
            <View style={styles.statusInfoWrap}>
              <Ionicons name="checkmark-done-circle" size={16} color={THEME.success} />
              <Text style={styles.statusTextCompleted}>{completedStatusText}</Text>
            </View>
          ) : isBooked ? (
            <View style={styles.statusInfoWrap}>
              <Ionicons name="shield-checkmark" size={16} color={THEME.gold} />
              <Text style={styles.statusTextBooked}>{bookedStatusText}</Text>
            </View>
          ) : isRejected ? (
            <View style={styles.statusInfoWrap}>
              <View style={[styles.statusDot, { backgroundColor: THEME.danger }]} />
              <Text style={styles.statusTextRejected}>اعتذر المرافق عن هذا الموعد</Text>
            </View>
          ) : isCancelled ? (
            <View style={styles.statusInfoWrap}>
              <View style={[styles.statusDot, { backgroundColor: THEME.danger }]} />
              <Text style={styles.statusTextRejected}>تم إلغاء الطلب</Text>
            </View>
          ) : isClosed ? (
            <View style={styles.statusInfoWrap}>
              <View style={[styles.statusDot, { backgroundColor: THEME.slate }]} />
              <Text style={styles.statusTextClosed}>تم إغلاق الطلب نهائياً</Text>
            </View>
          ) : isPaused ? (
            <View style={styles.statusInfoWrap}>
              <Ionicons name="pause-circle-outline" size={15} color={THEME.slate} />
              <Text style={styles.statusTextClosed}>الطلب متوقف مؤقتاً</Text>
            </View>
          ) : hasExpiredOfferOnly ? (
            <View style={styles.statusInfoWrap}>
              <Ionicons name="hourglass-outline" size={15} color={THEME.slate} />
              <Text style={styles.statusTextClosed}>انتهت صلاحية العرض السابق</Text>
            </View>
          ) : hasActiveOffers ? (
            <>
              <View style={styles.statusInfoWrap}>
                <View style={styles.statusDotLive} />
                <Text style={styles.statusTextLive}>
                  {`متوفر (${offersCount || 1}) عروض جاهزة`}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.confirmActionButton,
                  isBroadcast && styles.viewOffersButton,
                ]}
                activeOpacity={0.88}
                onPress={() => handleCardPress(item)}
              >
                <Text
                  style={[
                    styles.confirmActionButtonText,
                    isBroadcast && styles.viewOffersButtonText,
                  ]}
                >
                  {isDirect ? "تأكيد الحجز" : "العروض"}
                </Text>
                <Ionicons name="chevron-back" size={14} color={C.onLime} />
              </TouchableOpacity>
            </>
          ) : isWaitingForOffers ? (
            <View style={styles.statusInfoWrap}>
              <Ionicons name="time-outline" size={14} color={THEME.gold} />
              <Text style={styles.statusTextWaiting}>
                {isBroadcast ? "بانتظار تقديم العروض..." : "بانتظار رد وموافقة المرافق..."}
              </Text>
            </View>
          ) : (
            <View style={styles.statusInfoWrap}>
              <Ionicons name="information-circle-outline" size={15} color={THEME.slate} />
              <Text style={styles.statusTextClosed}>الطلب غير نشط</Text>
            </View>
          )}
        </View>

        {/* شريط أزرار إدارة الطلب */}
        {(canEdit || canReactivate || canCancel || canClose) ? (
          <View style={styles.manageButtonsRow}>
            {isRowBusy ? (
              <ActivityIndicator size="small" color={THEME.primary} />
            ) : (
              <>
                {canEdit ? (
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleEditRequest(item)}
                    activeOpacity={0.85}
                  >
                    <Feather name="edit-2" size={13} color={THEME.primary} />
                    <Text style={styles.secondaryBtnText}>تعديل</Text>
                  </TouchableOpacity>
                ) : null}

                {canReactivate ? (
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleReactivateRequest(item)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="refresh-outline" size={14} color={THEME.primary} />
                    <Text style={styles.secondaryBtnText}>إعادة تفعيل</Text>
                  </TouchableOpacity>
                ) : null}

                {canCancel ? (
                  <TouchableOpacity
                    style={styles.dangerBtn}
                    onPress={() => handleCancelRequest(item)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="close-circle-outline" size={14} color={THEME.danger} />
                    <Text style={styles.dangerBtnText}>إلغاء</Text>
                  </TouchableOpacity>
                ) : null}

                {canClose ? (
                  <TouchableOpacity
                    style={styles.closeBtn}
                    onPress={() => handleCloseRequest(item)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="lock-closed-outline" size={13} color={THEME.slate} />
                    <Text style={styles.closeBtnText}>إغلاق</Text>
                  </TouchableOpacity>
                ) : null}
              </>
            )}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* العنوان، وسايب مكان على اليمين لزرار الرجوع اللي في الركن */}
      <View style={[styles.header, { paddingRight: CORNER_BLOB_WIDTH }]}>
        <Text style={styles.headerTitle}>طلباتي</Text>
        {!loading && requests.length > 0 ? (
          <View style={styles.countChip}>
            <Text style={styles.countChipText}>{requests.length}</Text>
          </View>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.lavender} />
        </View>
      ) : requests.length === 0 ? (
        <View style={styles.centered}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="calendar-outline" size={32} color={C.lavender} />
          </View>
          <Text style={styles.emptyTitle}>لا توجد لديكِ طلبات حالية</Text>
          <Text style={styles.emptySubtitle}>
            عندما تقومين بحجز موعد خاص أو نشر طلب عام ستتمكنين من متابعة حالة العروض هنا.
          </Text>
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => String(item.id || item._id)}
          renderItem={renderItem}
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
  header: {
    height: HEADER_HEIGHT,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  headerTitle: { ...Type.display, color: C.text },
  countChip: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: C.lime,
    justifyContent: "center",
    alignItems: "center",
  },
  countChipText: { ...Type.label, color: C.onLime },
  listContent: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },

  // كارت الطلب: رمادي فاتح، أركانه مدورة، من غير حدود ولا ظل
  card: {
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  cardRejected: { opacity: 0.6 },
  cardTopHeader: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  typeBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  typeBadgeBroadcast: { backgroundColor: C.lime },
  typeBadgeDirect: { backgroundColor: C.lavenderSoft },
  typeBadgeText: { ...Type.caption, fontSize: 11, lineHeight: 16, fontFamily: Type.label.fontFamily },
  priceBadge: { flexDirection: "row-reverse", alignItems: "baseline", gap: 3 },
  priceNum: { ...Type.title, color: C.text },
  priceCurrency: { ...Type.caption, color: C.textMuted },
  cardBody: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.md },
  cardMeta: { flex: 1, alignItems: "flex-end" },
  requestTitle: { ...Type.subtitle, color: C.text, textAlign: "right" },
  stylistSubName: { ...Type.caption, color: C.textMuted, marginTop: 2 },
  boldName: { color: C.text, fontFamily: Type.label.fontFamily },
  dateRow: { flexDirection: "row-reverse", alignItems: "center", gap: 4, marginTop: Spacing.xs },
  dateText: { ...Type.caption, fontSize: 11.5, color: C.textMuted },
  dot: { color: C.textMuted, fontSize: 10 },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImg: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.border },
  broadcastIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitial: { ...Type.title, color: C.lavenderText },

  // سطر الحالة: خط رفيع فوقه، وعلى الشمال زرار العروض
  actionRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  statusInfoWrap: { flexDirection: "row-reverse", alignItems: "center", gap: 6, flexShrink: 1 },
  statusDotLive: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.lavender },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusTextLive: { ...Type.label, fontSize: 12, color: C.text },
  statusTextWaiting: { ...Type.caption, fontSize: 12, color: C.textMuted },
  statusTextRejected: { ...Type.label, fontSize: 12, color: AppColors.danger },
  statusTextClosed: { ...Type.label, fontSize: 12, color: C.textMuted },
  statusTextBooked: { ...Type.label, fontSize: 12, color: C.text },
  statusTextCompleted: { ...Type.label, fontSize: 12, color: "#15803D" },

  // أزرار الإدارة (تعديل / إعادة تفعيل / إلغاء / إغلاق): حبوب بيضا صغيرة
  manageButtonsRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    alignItems: "center",
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  secondaryBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: C.card,
  },
  secondaryBtnText: { ...Type.label, fontSize: 12, color: C.lavenderText },
  dangerBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: C.card,
  },
  dangerBtnText: { ...Type.label, fontSize: 12, color: AppColors.danger },
  closeBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: C.card,
  },
  closeBtnText: { ...Type.label, fontSize: 12, color: C.textMuted },

  // زرار العروض / تأكيد الحجز: ليموني
  confirmActionButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: C.lime,
    paddingVertical: 7,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    gap: 4,
  },
  confirmActionButtonText: { ...Type.label, fontSize: 12.5, color: C.onLime },
  viewOffersButton: {},
  viewOffersButtonText: {},

  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: Spacing.xl },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyTitle: { ...Type.title, color: C.text, marginTop: Spacing.md, textAlign: "center" },
  emptySubtitle: {
    ...Type.caption,
    color: C.textMuted,
    textAlign: "center",
    marginTop: Spacing.xs,
    lineHeight: 22,
  },
});
