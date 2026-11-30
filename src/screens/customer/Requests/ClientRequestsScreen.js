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
  Platform,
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
const THEME = {
  primary: "#7C313D",
  primaryLight: "#FAF3F5",
  primaryBorder: "#EAD7DC",
  gold: "#9E7844",
  goldLight: "#FAF6F0",
  goldBorder: "#EFE8DE",
  success: "#15803D",
  successLight: "#F0FDF4",
  successBorder: "#BBF7D0",
  danger: "#DC2626",
  dangerLight: "#FEF2F2",
  dangerBorder: "#FECACA",
  slate: "#475569",
  slateLight: "#F1F5F9",
  slateBorder: "#CBD5E1",
  textDark: "#1F1A1B",
  textMuted: "#6B6264",
  border: "#ECE5DE",
  bg: "#FAF8FC",
  card: "#FFFFFF",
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
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-forward" size={22} color={THEME.textDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>طلبات الحجز الخاصة بي</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={THEME.primary} />
        </View>
      ) : requests.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="calendar-outline" size={54} color={THEME.border} />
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
              tintColor={THEME.primary}
            />
          }
        />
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
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 16,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.goldLight,
    borderWidth: 1,
    borderColor: THEME.border,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: THEME.textDark },
  listContent: { padding: 16 },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: THEME.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 6,
  },
  cardRejected: { opacity: 0.88, borderColor: "#FEE2E2" },
  cardTopHeader: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  typeBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  typeBadgeBroadcast: { backgroundColor: THEME.goldLight, borderWidth: 1, borderColor: THEME.goldBorder },
  typeBadgeDirect: { backgroundColor: THEME.primaryLight, borderWidth: 1, borderColor: THEME.primaryBorder },
  typeBadgeText: { fontSize: 11, fontWeight: "800" },
  priceBadge: { flexDirection: "row-reverse", alignItems: "baseline", gap: 3 },
  priceNum: { fontSize: 17, fontWeight: "900", color: THEME.primary },
  priceCurrency: { fontSize: 11, fontWeight: "800", color: THEME.primary },
  cardBody: { flexDirection: "row-reverse", alignItems: "center" },
  cardMeta: { flex: 1, alignItems: "flex-end" },
  requestTitle: { fontSize: 15, fontWeight: "800", color: THEME.textDark, textAlign: "right" },
  stylistSubName: { fontSize: 12, color: THEME.textMuted, marginTop: 3 },
  boldName: { color: THEME.textDark, fontWeight: "700" },
  dateRow: { flexDirection: "row-reverse", alignItems: "center", gap: 4, marginTop: 6 },
  dateText: { fontSize: 11.5, color: THEME.textMuted },
  dot: { color: "#CBD5E1", fontSize: 10 },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginLeft: 12,
    backgroundColor: THEME.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: THEME.primaryBorder,
  },
  avatarImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginLeft: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  broadcastIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginLeft: 12,
    backgroundColor: THEME.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  avatarInitial: { fontSize: 18, fontWeight: "800", color: THEME.primary },
  actionRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F4EDE6",
  },
  statusInfoWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  statusDotLive: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.gold,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusTextLive: {
    fontSize: 12,
    fontWeight: "700",
    color: THEME.textDark,
  },
  statusTextWaiting: {
    fontSize: 12,
    fontWeight: "600",
    color: THEME.gold,
  },
  statusTextRejected: {
    fontSize: 12,
    fontWeight: "700",
    color: THEME.danger,
  },
  statusTextClosed: {
    fontSize: 12,
    fontWeight: "700",
    color: THEME.slate,
  },
  statusTextBooked: {
    fontSize: 12,
    fontWeight: "800",
    color: THEME.gold,
  },
  statusTextCompleted: {
    fontSize: 12,
    fontWeight: "800",
    color: THEME.success,
  },
  manageButtonsRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#FAF5F0",
  },
  secondaryBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
    backgroundColor: THEME.primaryLight,
  },
  secondaryBtnText: { color: THEME.primary, fontSize: 11.5, fontWeight: "800" },
  dangerBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.dangerBorder,
    backgroundColor: THEME.dangerLight,
  },
  dangerBtnText: { color: THEME.danger, fontSize: 11.5, fontWeight: "800" },
  closeBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.slateBorder,
    backgroundColor: THEME.slateLight,
  },
  closeBtnText: { color: THEME.slate, fontSize: 11.5, fontWeight: "800" },
  confirmActionButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: THEME.primary,
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 6,
    elevation: 2,
    shadowColor: THEME.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  confirmActionButtonText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "800",
  },
  viewOffersButton: {
    backgroundColor: THEME.goldLight,
    borderWidth: 1.2,
    borderColor: THEME.goldBorder,
    shadowOpacity: 0,
    elevation: 0,
  },
  viewOffersButtonText: {
    color: THEME.gold,
    fontWeight: "800",
  },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: THEME.textDark, marginTop: 14 },
  emptySubtitle: {
    fontSize: 13,
    color: THEME.textMuted,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 20,
  },
});