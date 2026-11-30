import React, { useState, useCallback } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import useFocusRefresh from "../../../hooks/useFocusRefresh";
import axiosInstance from "../../../liv/axios";
import ClientReputationBadge from "../../../components/ClientReputationBadge";
import { getRatingSummary } from "../../../utils/reviewUtils";
import { DATE_LOCALE } from "../../../utils/locale";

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

export default function BookingRequestsScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState("incoming");
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [confirmedBookings, setConfirmedBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // دالة تحويل التاريخ والوقت العربي بدقة
  const formatReceivedTime = (isoString) => {
    if (!isoString) return "مؤخراً";
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return "مؤخراً";

    const formattedDate = date.toLocaleDateString(DATE_LOCALE, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });

    const formattedTime = date.toLocaleTimeString(DATE_LOCALE, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    return `${formattedDate} • ${formattedTime}`;
  };

  const fetchData = async () => {
    try {
      if (activeTab === "incoming") {
        const res = await axiosInstance.get("/requests/incoming");
        const payload = res?.data;
        let list = [];
        if (Array.isArray(payload)) {
          list = payload;
        } else if (Array.isArray(payload?.data)) {
          list = payload.data;
        } else if (Array.isArray(payload?.items)) {
          list = payload.items;
        } else if (Array.isArray(payload?.requests)) {
          list = payload.requests;
        }
        setIncomingRequests(list);
      } else {
        const res = await axiosInstance.get("/bookings/stylist");
        const payload = res?.data;
        let list = [];
        if (Array.isArray(payload)) {
          list = payload;
        } else if (Array.isArray(payload?.data)) {
          list = payload.data;
        } else if (Array.isArray(payload?.items)) {
          list = payload.items;
        } else if (Array.isArray(payload?.bookings)) {
          list = payload.bookings;
        }
        setConfirmedBookings(list);
      }
    } catch (err) {
      console.log("Error fetching stylist bookings data:", err?.response?.data || err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusRefresh(() => {
      fetchData();
  }, [activeTab]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // دالة التنقل الآمن للتعامل مع أسماء الشاشات في النفيجيتور
  const handleCardPress = (item) => {
    if (activeTab === "incoming") {
      try {
        navigation.navigate("RequestDetails", {
          request: item,
          requestId: item._id || item.id,
          isDirect: true,
        });
      } catch {
        navigation.navigate("RequestDetailsScreen", {
          request: item,
          requestId: item._id || item.id,
          isDirect: true,
        });
      }
    } else {
      try {
        navigation.navigate("BookingDetails", {
          booking: item,
          bookingId: item._id || item.id,
        });
      } catch {
        navigation.navigate("BookingDetailsScreen", {
          booking: item,
          bookingId: item._id || item.id,
        });
      }
    }
  };

  // رسم كارت الطلب الوارد
  const renderIncomingCard = ({ item }) => {
    const client = item.client || item.clientId || item.user || {};
    const clientName = client.name || client.nameAr || "عميل مرافق";
    const clientId =
      client._id ||
      client.id ||
      (typeof item.clientId === "string" ? item.clientId : null) ||
      item.clientUserId ||
      item.userId;
    const clientRating = getRatingSummary(
      {
        ...client,
        averageRating:
          client.averageRating ??
          client.avgRating ??
          item.clientAverageRating ??
          item.averageClientRating,
        ratingCount: client.ratingCount ?? item.clientRatingCount,
        reviewsCount: client.reviewsCount ?? item.clientReviewsCount,
      },
      client.reviews
    ).averageRating;
    const clientAvatar = client.profileImage || client.avatar;

    const receivedAt = formatReceivedTime(item.createdAt);

    const meetingDate = item.date || item.scheduledDate;
    const formattedMeetingDate = meetingDate
      ? new Date(meetingDate).toLocaleDateString(DATE_LOCALE, {
          weekday: "long",
          day: "numeric",
          month: "long",
        })
      : "تاريخ محدد";

    const budget = item.budgetRange?.min || item.price || item.budget || 150;

    return (
      <TouchableOpacity
        style={styles.ticketCard}
        activeOpacity={0.88}
        onPress={() => handleCardPress(item)}
      >
        <View style={styles.ticketTopBar}>
          <View style={styles.primaryBadge}>
            <Ionicons name="sparkles" size={13} color={THEME.primary} />
            <Text style={styles.primaryBadgeText}>طلب جديد موجه لك </Text>
          </View>
          <Text style={styles.ticketTimeAgo}>{receivedAt}</Text>
        </View>

        <View style={styles.ticketMainRow}>
          <View style={styles.ticketPriceBox}>
            <Text style={styles.ticketPriceNum}>{budget}</Text>
            <Text style={styles.ticketPriceSub}>ج.م</Text>
          </View>

          <View style={styles.ticketMeta}>
            <View style={styles.clientHeadingRow}>
              <Text style={styles.ticketClientName}>{clientName}</Text>
              <ClientReputationBadge
                clientId={clientId}
                rating={clientRating}
                onPress={(event) => {
                  event?.stopPropagation?.();
                  navigation.navigate("ClientReviews", { clientId });
                }}
              />
            </View>
            <Text style={styles.ticketSubTitle} numberOfLines={1}>
              {item.title || "طلب مرافقة وتنسيق خاص"}
            </Text>
          </View>

          {clientAvatar ? (
            <Image source={{ uri: clientAvatar }} style={styles.ticketAvatar} />
          ) : (
            <View style={styles.ticketAvatarFallback}>
              <Text style={styles.ticketAvatarText}>{clientName.charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </View>

        <View style={styles.ticketDivider} />

        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={14} color={THEME.gold} />
          <Text style={styles.locationText} numberOfLines={1}>
            {item.meetingLocation?.address || item.meetingLocation?.city || "الموقع محدد في الطلب"}
          </Text>
        </View>

        <View style={styles.ticketFooterRow}>
          <View style={styles.meetingTimeSlot}>
            <Ionicons name="time-outline" size={14} color={THEME.primary} />
            <Text style={styles.meetingTimeText}>{item.time || "18:00"}</Text>
          </View>

          <View style={styles.meetingDateSlot}>
            <Ionicons name="calendar-outline" size={14} color={THEME.textMuted} />
            <Text style={styles.meetingDateText}>{formattedMeetingDate}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // رسم كارت الموعد المؤكد
  const renderConfirmedCard = ({ item }) => {
    const client = item.client || item.clientId || {};
    const clientName = client.name || client.nameAr || "عميل مرافق";
    const clientAvatar = client.profileImage || client.avatar;

    const confirmedAt = formatReceivedTime(item.createdAt || item.updatedAt);

    const dateVal = item.scheduledDate || item.date;
    const formattedMeetingDate = dateVal
      ? new Date(dateVal).toLocaleDateString(DATE_LOCALE, {
          weekday: "long",
          day: "numeric",
          month: "long",
        })
      : "موعد مؤكد";

    const price = item.totalPrice || item.price || item.budget || 200;

    return (
      <TouchableOpacity
        style={styles.confirmedTicketCard}
        activeOpacity={0.9}
        onPress={() => handleCardPress(item)}
      >
        <View style={styles.ticketTopBar}>
          <View style={styles.goldBadge}>
            <Ionicons name="sparkles" size={13} color={THEME.gold} />
            <Text style={styles.goldBadgeText}>حجز مؤكد ورسمي</Text>
          </View>
          <Text style={styles.ticketTimeAgo}>{confirmedAt}</Text>
        </View>

        <View style={styles.ticketMainRow}>
          <View style={styles.ticketPriceBox}>
            <Text style={styles.ticketPriceNum}>{price}</Text>
            <Text style={styles.ticketPriceSub}>ج.م</Text>
          </View>

          <View style={styles.ticketMeta}>
            <Text style={styles.ticketClientName}>{clientName}</Text>
            <View style={styles.otpPill}>
              <Ionicons name="lock-closed-outline" size={12} color={THEME.primary} />
              <Text style={styles.otpPillText}>كود البدء (OTP): {item.otpCode || "----"}</Text>
            </View>
          </View>

          {clientAvatar ? (
            <Image source={{ uri: clientAvatar }} style={styles.ticketAvatar} />
          ) : (
            <View style={styles.ticketAvatarFallback}>
              <Text style={styles.ticketAvatarText}>{clientName.charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </View>

        <View style={styles.ticketDivider} />

        <View style={styles.ticketFooterRow}>
          <View style={styles.goldTimeSlot}>
            <Ionicons name="time-outline" size={14} color={THEME.gold} />
            <Text style={styles.goldTimeText}>{item.scheduledTime || item.time || "18:00"}</Text>
          </View>

          <View style={styles.meetingDateSlot}>
            <Ionicons name="calendar-outline" size={14} color={THEME.gold} />
            <Text style={styles.meetingDateText}>{formattedMeetingDate}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-forward" size={22} color={THEME.textDark} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>جدول المواعيد والطلبات</Text>
          <View style={{ width: 38 }} />
        </View>

        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === "incoming" && styles.tabItemActive]}
            onPress={() => setActiveTab("incoming")}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, activeTab === "incoming" && styles.tabTextActive]}>
              طلبات بانتظار ردك
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === "confirmed" && styles.tabItemActive]}
            onPress={() => setActiveTab("confirmed")}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, activeTab === "confirmed" && styles.tabTextActive]}>
              المواعيد المؤكدة
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={THEME.primary} />
        </View>
      ) : activeTab === "incoming" ? (
        incomingRequests.length === 0 ? (
          <View style={styles.centered}>
            <Ionicons name="mail-open-outline" size={48} color={THEME.border} />
            <Text style={styles.emptyTitle}>لا توجد طلبات جديدة حالياً</Text>
            <Text style={styles.emptySub}>عندما يطلب أحد العملاء موعداً خاصاً معكِ سيظهر هنا.</Text>
          </View>
        ) : (
          <FlatList
            data={incomingRequests}
            keyExtractor={(item) => String(item._id || item.id)}
            renderItem={renderIncomingCard}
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
        )
      ) : confirmedBookings.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="calendar-outline" size={48} color={THEME.border} />
          <Text style={styles.emptyTitle}>لا توجد مواعيد مؤكدة حتى الآن</Text>
          <Text style={styles.emptySub}>
            المواعيد التي تقبلينها ويعتمدها العميل ستظهر في جدولك هنا.
          </Text>
        </View>
      ) : (
        <FlatList
          data={confirmedBookings}
          keyExtractor={(item) => String(item._id || item.id)}
          renderItem={renderConfirmedCard}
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
    backgroundColor: THEME.card,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  headerTop: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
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
  tabBar: {
    flexDirection: "row-reverse",
    backgroundColor: THEME.primaryLight,
    borderRadius: 14,
    padding: 4,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: "center",
  },
  tabItemActive: {
    backgroundColor: THEME.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "700",
    color: THEME.textMuted,
  },
  tabTextActive: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  listContent: { padding: 16, paddingBottom: 40 },
  ticketCard: {
    backgroundColor: THEME.card,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: THEME.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  confirmedTicketCard: {
    backgroundColor: THEME.card,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: THEME.border,
    elevation: 3,
    shadowColor: THEME.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  ticketTopBar: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  primaryBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  primaryBadgeText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: THEME.primary,
  },
  goldBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: THEME.goldLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.goldBorder,
  },
  goldBadgeText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: THEME.gold,
  },
  ticketTimeAgo: {
    fontSize: 11,
    color: "#8C8285",
    fontWeight: "600",
  },
  ticketMainRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  ticketAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginLeft: 12,
  },
  ticketAvatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: THEME.primaryLight,
    marginLeft: 12,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  ticketAvatarText: {
    fontSize: 18,
    fontWeight: "800",
    color: THEME.primary,
  },
  ticketMeta: {
    flex: 1,
    alignItems: "flex-end",
  },
  clientHeadingRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 7,
    marginBottom: 4,
  },
  ticketClientName: {
    fontSize: 16,
    fontWeight: "800",
    color: THEME.textDark,
  },
  ticketSubTitle: {
    fontSize: 12,
    color: THEME.textMuted,
  },
  otpPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  otpPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: THEME.primary,
  },
  ticketPriceBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    backgroundColor: THEME.goldLight,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  ticketPriceNum: {
    fontSize: 17,
    fontWeight: "900",
    color: THEME.primary,
  },
  ticketPriceSub: {
    fontSize: 10,
    fontWeight: "700",
    color: THEME.primary,
  },
  ticketDivider: {
    height: 1,
    backgroundColor: "#F4EDE6",
    marginVertical: 12,
  },
  locationRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  locationText: {
    fontSize: 12,
    color: THEME.textMuted,
  },
  ticketFooterRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  meetingDateSlot: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  meetingDateText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: THEME.textDark,
  },
  meetingTimeSlot: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  meetingTimeText: {
    fontSize: 12,
    fontWeight: "800",
    color: THEME.primary,
  },
  goldTimeSlot: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: THEME.goldLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.goldBorder,
  },
  goldTimeText: {
    fontSize: 12,
    fontWeight: "800",
    color: THEME.gold,
  },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: THEME.textDark, marginTop: 12 },
  emptySub: { fontSize: 13, color: THEME.textMuted, textAlign: "center", marginTop: 4 },
});