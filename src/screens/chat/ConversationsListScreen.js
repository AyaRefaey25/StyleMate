import React, { useState, useContext, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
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

// طول الجزء اللي فوق (العنوان): زرار الرجوع اللي في الركن بياخد نفس الطول
const HEADER_HEIGHT = 70;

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

        const formattedConversations = [];

        sortedList.forEach((b) => {
          const bookingId = String(b._id || b.id || "");
          if (!bookingId) return;

          const stylistObj = b.stylistId || b.stylist || {};
          const stylistUser = stylistObj.user || stylistObj;
          const clientObj = b.clientId || b.client || b.user || {};
          const clientUser = clientObj.user || clientObj;

          const otherName = isStylistRole
            ? clientUser.name || clientObj.name || "العميل"
            : stylistUser.name || stylistObj.name || "خبير المظهر";

          const otherAvatar = isStylistRole
            ? clientUser.profileImage || clientUser.avatar || clientObj.profileImage
            : stylistUser.profileImage || stylistUser.avatar || stylistObj.profileImage;

          formattedConversations.push({
            id: bookingId,
            bookingId: bookingId,
            conversationId: bookingId,
            requestId: b.requestId?._id || b.requestId || b.request,
            name: otherName,
            avatar: otherAvatar,
            serviceType: b.serviceType || b.serviceTitle || "جلسة تنسيق ومرافقة",
            lastMessage: "جلسة نشطة - انقري لبدء المحادثة والتنسيق",
            time: b.createdAt
              ? new Date(b.createdAt).toLocaleDateString(DATE_LOCALE, {
                  day: "numeric",
                  month: "short",
                })
              : "اليوم",
            status: b.status || "confirmed",
          });
        });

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
    const chatParams = {
      conversationId: String(item.bookingId),
      bookingId: String(item.bookingId),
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

  return (
    <SafeAreaView style={styles.container} edges={safeAreaEdges}>
      {/* العنوان. ولو فيه صفحة نرجعلها، بيسيب مكان لزرار الرجوع اللي في الركن */}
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
          contentContainerStyle={[
            styles.listContent,
            conversations.length === 0 && styles.listContentEmpty,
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
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="chatbubbles-outline" size={32} color={C.lavender} />
              </View>
              <Text style={styles.emptyTitle}>لا توجد محادثات نشطة حالياً</Text>
              <Text style={styles.emptySubText}>
                {isStylistUser
                  ? "ستظهر محادثاتك هنا تلقائياً بمجرد تأكيد مواعيد الجلسات مع العملاء."
                  : "ستظهر محادثاتك هنا مع مرافق المظهر فور قبولك لأحد العروض المقدمة وتأكيد الموعد."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            // كارت المحادثة: الصورة دايرة على اليمين، والاسم والوصف في النص، والتاريخ والسهم على الشمال
            <TouchableOpacity
              style={styles.chatCard}
              onPress={() => handleOpenChat(item)}
              activeOpacity={0.85}
            >
              {item.avatar ? (
                <Image source={{ uri: item.avatar }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarLetter}>{item.name.charAt(0).toUpperCase()}</Text>
                </View>
              )}

              <View style={styles.info}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.lastMessage} numberOfLines={1}>
                  {item.lastMessage}
                </Text>
                <View style={styles.serviceChip}>
                  <Ionicons name="bag-handle-outline" size={12} color={C.lavenderText} />
                  <Text style={styles.serviceChipText} numberOfLines={1}>
                    {item.serviceType}
                  </Text>
                </View>
              </View>

              <View style={styles.side}>
                <Text style={styles.time}>{item.time}</Text>
                <View style={styles.openCircle}>
                  <Ionicons name="chevron-back" size={16} color={C.onLime} />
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
  listContent: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.xxl },
  listContentEmpty: { flexGrow: 1, justifyContent: "center", alignItems: "center" },

  chatCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.md,
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.border },
  avatarFallback: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarLetter: { ...Type.title, color: C.lavenderText },
  info: { flex: 1, alignItems: "flex-end" },
  name: { ...Type.subtitle, color: C.text, textAlign: "right" },
  lastMessage: { ...Type.caption, color: C.textMuted, textAlign: "right" },
  serviceChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: C.lavenderSoft,
    maxWidth: "100%",
  },
  serviceChipText: { ...Type.caption, fontSize: 11, lineHeight: 16, color: C.lavenderText },
  side: { alignItems: "center", gap: Spacing.sm },
  time: { ...Type.caption, fontSize: 11, color: C.textMuted },
  openCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.lime,
    justifyContent: "center",
    alignItems: "center",
  },

  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.xxl,
    gap: Spacing.sm,
    marginTop: -40,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  emptyTitle: { ...Type.title, color: C.text, textAlign: "center" },
  emptySubText: { ...Type.caption, color: C.textMuted, textAlign: "center", lineHeight: 22 },
});
