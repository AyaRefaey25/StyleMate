import React, { useState, useContext, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import useScreenSafeAreaEdges from "../../hooks/useScreenSafeAreaEdges";
import useFocusRefresh from "../../hooks/useFocusRefresh";
import { AuthContext } from "../../context/AuthContext";
import { fetchBookingsList } from "../../api/bookings";
import { DATE_LOCALE } from "../../utils/locale";
import { CornerBackButton, CORNER_BLOB_WIDTH } from "../../components/shared/BackButton";
import { TrialColors as C } from "../../styles/colors";
import { Spacing, Radius, Type } from "../../styles/design";
import SoftGradient from "../../components/ui/SoftGradient";
import RingAvatar from "../../components/ui/RingAvatar";

// طول الجزء اللي فوق (العنوان): زرار الرجوع اللي في الركن بياخد نفس الطول
const HEADER_HEIGHT = 70;

// حالات الحجز اللي الشات فيها لسه مفتوح
const ACTIVE_STATUSES = ["pending_payment", "confirmed", "in-progress"];

export default function ConversationsListScreen({ navigation }) {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { user } = useContext(AuthContext);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchConversations = useCallback(async () => {
    try {
      setLoading(true);
      const isStylistRole =
        user?.role === "stylist" ||
        user?.role === "companion" ||
        user?.role === "helper";

      const res = await fetchBookingsList(isStylistRole);
      const resData = res?.data;

      let bookingsList = [];
      if (Array.isArray(resData)) bookingsList = resData;
      else if (Array.isArray(resData?.data)) bookingsList = resData.data;
      else if (Array.isArray(resData?.items)) bookingsList = resData.items;
      else if (Array.isArray(resData?.bookings)) bookingsList = resData.bookings;

      if (Array.isArray(bookingsList) && bookingsList.length > 0) {
        const sortedList = [...bookingsList].sort(
          (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        );

        // الباك إند بيعمل محادثة جديدة لكل حجز، فنجمّع كل حجوزات نفس الشخص في محادثة واحدة
        const byPerson = new Map();

        sortedList.forEach((b) => {
          const bookingId = String(b._id || b.id || "");
          if (!bookingId) return;

          const stylistObj = b.stylistId || b.stylist || {};
          const stylistUser = stylistObj.user || stylistObj;
          const clientObj = b.clientId || b.client || b.user || {};
          const clientUser = clientObj.user || clientObj;

          const otherObj = isStylistRole ? clientObj : stylistObj;
          const otherUser = isStylistRole ? clientUser : stylistUser;
          // رقم الشخص التاني، ولو مش موجود نستخدم رقم الحجز (يعني محادثة لوحدها)
          const otherId = String(
            otherUser._id || otherUser.id || otherObj._id || otherObj.id || `booking-${bookingId}`
          );

          const otherName = isStylistRole
            ? clientUser.name || clientObj.name || "العميل"
            : stylistUser.name || stylistObj.name || "خبير المظهر";

          const otherAvatar = isStylistRole
            ? clientUser.profileImage || clientUser.avatar || clientObj.profileImage
            : stylistUser.profileImage || stylistUser.avatar || stylistObj.profileImage;

          const status = b.status || "confirmed";
          const isActive = ACTIVE_STATUSES.includes(status);

          const existing = byPerson.get(otherId);
          if (!existing) {
            // القايمة مترتبة من الأحدث، فأول حجز نقابله هو أحدث واحد
            byPerson.set(otherId, {
              id: otherId,
              bookingId,
              bookingIds: [bookingId],
              activeBookingId: isActive ? bookingId : null,
              name: otherName,
              avatar: otherAvatar,
              serviceType: b.serviceType || b.serviceTitle || "جلسة تنسيق ومرافقة",
              time: b.createdAt
                ? new Date(b.createdAt).toLocaleDateString(DATE_LOCALE, {
                    day: "numeric",
                    month: "short",
                  })
                : "اليوم",
              status,
            });
          } else {
            existing.bookingIds.push(bookingId);
            if (!existing.activeBookingId && isActive) existing.activeBookingId = bookingId;
            if (!existing.avatar && otherAvatar) existing.avatar = otherAvatar;
          }
        });

        const formattedConversations = [...byPerson.values()].map((c) => ({
          ...c,
          sessionsCount: c.bookingIds.length,
          lastMessage: c.activeBookingId
            ? "لديكما جلسة قادمة - اضغط للتنسيق"
            : c.bookingIds.length > 1
            ? `${c.bookingIds.length} جلسات سابقة معاً`
            : "انتهت الجلسة - يمكنك مراجعة الرسائل السابقة",
        }));

        setConversations(formattedConversations);
      } else {
        setConversations([]);
      }
    } catch (err) {
      console.log("Conversations load error:", err?.response?.status || err.message);
      setConversations([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusRefresh(() => {
      fetchConversations();
  }, [fetchConversations]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchConversations();
  };

  const handleOpenChat = (item) => {
    // الرسايل الجديدة بتروح لحجز شغّال لو موجود، وإلا لأحدث حجز
    const sendTo = String(item.activeBookingId || item.bookingId);
    const chatParams = {
      conversationId: sendTo,
      bookingId: sendTo,
      // كل حجوزات نفس الشخص (من الأحدث للأقدم) علشان الشات يعرض الرسايل كلها مع بعض
      bookingIds: item.bookingIds,
      canSend: Boolean(item.activeBookingId),
      recipientName: item.name,
      recipientAvatar: item.avatar,
    };

    try {
      navigation.navigate("ChatScreen", chatParams);
    } catch {
      navigation.navigate("Chat", chatParams);
    }
  };

  const canGoBack = navigation.canGoBack();
  const isStylistUser =
    user?.role === "stylist" || user?.role === "companion" || user?.role === "helper";

  // الجزء اللي فوق القايمة: صف صور دايرية للمحادثات (زي الستوريز)، وبعده عنوان القايمة
  const renderListHeader = () =>
    conversations.length > 0 ? (
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.storiesRow}
        >
          {conversations.slice(0, 10).map((item) => (
            <TouchableOpacity
              key={`story-${item.id}`}
              style={styles.story}
              onPress={() => handleOpenChat(item)}
              activeOpacity={0.85}
            >
              <RingAvatar uri={item.avatar} name={item.name} size={64} id={`story-${item.id}`} />
              <Text style={styles.storyName} numberOfLines={1}>
                {String(item.name).split(" ")[0]}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <Text style={styles.sectionTitle}>كل المحادثات</Text>
      </View>
    ) : null;

  return (
    <SafeAreaView style={styles.container} edges={safeAreaEdges}>
      <View style={[styles.header, canGoBack && { paddingRight: CORNER_BLOB_WIDTH }]}>
        <Text style={styles.headerTitle}>محادثاتك</Text>
        {!loading && conversations.length > 0 ? (
          <View style={styles.countChip}>
            <Text style={styles.countChipText}>{conversations.length}</Text>
          </View>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.lavender} />
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={renderListHeader}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={C.lavender}
              colors={[C.lavender]}
            />
          }
          ListEmptyComponent={
            // مفيش محادثات: كارت متدرّج فيه رسمة ورسالة
            <View style={styles.emptyCard}>
              <SoftGradient id="chatEmpty" from="#EFEBFF" to="#F8FCE9" />
              <View style={styles.emptyArt}>
                <View style={styles.emptyHalo} />
                <View style={styles.emptyIconCircle}>
                  <Ionicons name="chatbubbles" size={34} color={C.lavender} />
                </View>
              </View>
              <Text style={styles.emptyTitle}>لا توجد محادثات نشطة حالياً</Text>
              <Text style={styles.emptySubText}>
                {isStylistUser
                  ? "ستظهر محادثاتك هنا تلقائياً بمجرد تأكيد مواعيد الجلسات مع العملاء."
                  : "ستظهر محادثاتك هنا مع المرافق فور قبولك لأحد العروض وتأكيد الموعد."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.chatCard}
              onPress={() => handleOpenChat(item)}
              activeOpacity={0.85}
            >
              <RingAvatar uri={item.avatar} name={item.name} size={58} id={`row-${item.id}`} />

              <View style={styles.info}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.time}>{item.time}</Text>
                </View>
                <Text style={styles.lastMessage} numberOfLines={1}>
                  {item.lastMessage}
                </Text>
                <View style={styles.chipsRow}>
                  <View style={styles.serviceChip}>
                    <Ionicons name="bag-handle-outline" size={12} color={C.lavenderText} />
                    <Text style={styles.serviceChipText} numberOfLines={1}>
                      {item.serviceType}
                    </Text>
                  </View>
                  {item.activeBookingId ? (
                    <View style={[styles.serviceChip, styles.activeChip]}>
                      <View style={styles.activeDot} />
                      <Text style={[styles.serviceChipText, { color: C.onLime }]}>قائمة</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {canGoBack ? <CornerBackButton height={HEADER_HEIGHT} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.card },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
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
  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl },

  // صف الصور الدايرية
  storiesRow: { flexDirection: "row-reverse", gap: Spacing.md, paddingVertical: Spacing.sm },
  story: { alignItems: "center", width: 68 },
  storyName: { ...Type.caption, color: C.text, marginTop: Spacing.xs, maxWidth: 68 },
  sectionTitle: { ...Type.title, color: C.text, textAlign: "right", marginTop: Spacing.md, marginBottom: Spacing.sm },

  // كارت المحادثة
  chatCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.md,
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  info: { flex: 1, alignItems: "flex-end" },
  nameRow: { flexDirection: "row-reverse", alignItems: "center", alignSelf: "stretch", gap: Spacing.sm },
  name: { flex: 1, ...Type.subtitle, color: C.text, textAlign: "right" },
  time: { ...Type.caption, fontSize: 11, color: C.textMuted },
  lastMessage: { ...Type.caption, color: C.textMuted, textAlign: "right", alignSelf: "stretch" },
  serviceChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: C.card,
    maxWidth: "100%",
  },
  chipsRow: { flexDirection: "row-reverse", gap: Spacing.xs, flexWrap: "wrap" },
  activeChip: { backgroundColor: C.lime },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.onLime },
  serviceChipText: { ...Type.caption, fontSize: 11, lineHeight: 16, color: C.lavenderText },

  // لو مفيش محادثات
  emptyCard: {
    borderRadius: Radius.xl,
    overflow: "hidden",
    alignItems: "center",
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  emptyArt: { width: 110, height: 110, justifyContent: "center", alignItems: "center", marginBottom: Spacing.sm },
  emptyHalo: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyTitle: { ...Type.title, color: C.text, textAlign: "center" },
  emptySubText: { ...Type.caption, color: C.textMuted, textAlign: "center", lineHeight: 22 },
});
