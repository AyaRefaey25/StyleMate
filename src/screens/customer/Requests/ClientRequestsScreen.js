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
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Feather from "@expo/vector-icons/Feather";
import { useFocusEffect } from "@react-navigation/native";

import { getMyClientRequests } from "../../../api/requests";
import { getOffersForRequest } from "../../../api/offers";

const THEME = {
  primary: "#7C313D",
  primaryLight: "#FAF3F5",
  primaryBorder: "#EAD7DC",
  gold: "#9E7844",
  goldLight: "#FAF6F0",
  goldBorder: "#EFE8DE",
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

export default function ClientRequestsScreen({ navigation }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const isFetchingRef = useRef(false);

  // جلب الطلبات وفحص العروض للطلبات الحديثة النشطة فقط لتفادي الـ Rate Limit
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

      const editableRequests = list.filter((req) =>
        ["PENDING", "OPEN"].includes(String(req.status || "").toUpperCase())
      );

      const offersChecks = await Promise.allSettled(
        editableRequests.map(async (req) => {
          const reqId = req._id || req.id;
          const offersRes = await getOffersForRequest(reqId);
          const validOffers = extractOffers(offersRes);
          return {
            reqId,
            count: validOffers.length,
            latestOffer: validOffers.length > 0 ? validOffers[0] : null,
          };
        })
      );

      // ربط نتائج العروض بالكروت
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
          latestOffer: check ? check.latestOffer : null,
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

  useFocusEffect(
    useCallback(() => {
      fetchRequests();
    }, [])
  );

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

    const statusUpper = String(item.status || "").toUpperCase();

    const offersCount =
      Number(item.liveOffersCount ?? getReportedOffersCount(item) ?? 0);
    const editableStatus = ["PENDING", "OPEN"].includes(statusUpper);

    const isRejected =
      statusUpper === "REJECTED" ||
      statusUpper === "DECLINED" ||
      statusUpper === "CANCELLED";

    const hasActiveOffers =
      offersCount > 0 ||
      Boolean(item.latestOffer) ||
      statusUpper === "OFFERED" ||
      statusUpper === "MATCHED";

    const isBooked =
      statusUpper === "ACCEPTED" ||
      statusUpper === "CONFIRMED" ||
      statusUpper === "BOOKED";

    return {
      isDirect,
      isBroadcast: !isDirect,
      offersCount,
      canEdit: editableStatus && offersCount === 0 && item.offersCountVerified === true,
      isRejected,
      hasActiveOffers,
      isBooked,
    };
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
        if (Platform.OS === "web") {
          window.alert("لم يعد بالإمكان تعديل الطلب بعد استلام عرض واحد أو أكثر.");
        } else {
          Alert.alert("تعذر تعديل الطلب", "لم يعد بالإمكان تعديل الطلب بعد استلام عرض واحد أو أكثر.");
        }
        return;
      }

      navigation.navigate("PostRequest", {
        editRequest: item,
        editRequestId: requestId,
      });
    } catch (error) {
      console.log("Error verifying request offers before edit:", error?.response?.data || error.message);
      const message =
        "تعذر التحقق من العروض الحالية، لذلك لم نفتح التعديل. حدّث قائمة الطلبات وحاول مرة أخرى.";
      if (Platform.OS === "web") window.alert(message);
      else Alert.alert("تعذر التحقق", message);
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
    const {
      isDirect,
      isBroadcast,
      offersCount,
      isRejected,
      hasActiveOffers,
      isBooked,
      canEdit,
    } = getRequestStatusInfo(item);

    const stylistObj = item.stylist || item.stylistId || {};
    const stylistName = stylistObj.name || stylistObj.nameAr || (isDirect ? "خبير مظهر خاص" : null);
    const stylistAvatar = stylistObj.profileImage || stylistObj.user?.profileImage;

    const dateVal = item.date || item.createdAt;
    const formattedDate = dateVal
      ? new Date(dateVal).toLocaleDateString("ar-EG", {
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

    return (
      <View style={[styles.card, isRejected && styles.cardRejected]}>
        {/* Header الكارت */}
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

        {/* جسم الكارت الرئيسي */}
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

        {/* سطر الإجراء السفلي بناءً على الحالة الحقيقية */}
        {isRejected ? (
          <View style={styles.actionRow}>
            <View style={styles.statusInfoWrap}>
              <View style={[styles.statusDot, { backgroundColor: "#DC2626" }]} />
              <Text style={styles.statusTextRejected}>اعتذر المرافق عن هذا الموعد</Text>
            </View>
          </View>
        ) : isBooked ? (
          <View style={styles.actionRow}>
            <View style={styles.statusInfoWrap}>
              <Ionicons name="shield-checkmark" size={16} color={THEME.gold} />
              <Text style={styles.statusTextBooked}>تم تأكيد هذا الحجز رسمياً</Text>
            </View>
          </View>
        ) : hasActiveOffers ? (
          <View style={styles.actionRow}>
            <View style={styles.statusInfoWrap}>
              <View style={styles.statusDotLive} />
              <Text style={styles.statusTextLive}>
                {isDirect ? "وافق المرافق على طلبك" : `متوفر (${offersCount || 1}) عروض جاهزة`}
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
                {isDirect ? "تأكيد الحجز" : " العروض"}
              </Text>
              {/* <Ionicons
                name="arrow-back"
                size={14}
                color={isBroadcast ? THEME.gold : "#FFFFFF"}
              /> */}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.actionRow}>
            <View style={styles.statusInfoWrap}>
              <Ionicons name="time-outline" size={14} color={THEME.gold} />
              <Text style={styles.statusTextWaiting}>
                {isBroadcast ? "بانتظار تقديم العروض..." : "بانتظار رد وموافقة المرافق..."}
              </Text>
            </View>
            {canEdit ? (
              <TouchableOpacity
                style={styles.editRequestButton}
                onPress={() => handleEditRequest(item)}
                activeOpacity={0.85}
              >
                <Feather name="edit-2" size={13} color={THEME.primary} />
                <Text style={styles.editRequestButtonText}>تعديل الطلب</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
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
          contentContainerStyle={styles.listContent}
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
  listContent: { padding: 16, paddingBottom: 40 },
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
  editRequestButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
    backgroundColor: THEME.primaryLight,
  },
  editRequestButtonText: { color: THEME.primary, fontSize: 11.5, fontWeight: "800" },
  statusTextRejected: {
    fontSize: 12,
    fontWeight: "700",
    color: "#DC2626",
  },
  statusTextBooked: {
    fontSize: 12,
    fontWeight: "800",
    color: THEME.gold,
  },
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