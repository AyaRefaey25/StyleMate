import React, { useState, useContext, useCallback } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { AuthContext } from "../../context/AuthContext";
import axiosInstance from "../../liv/axios";

export default function ConversationsListScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchConversations = useCallback(async () => {
    try {
      setLoading(true);
      // دعم كافة مسميات حساب المرافق طبقاً لتقرير الفرونت إند
      const isStylistRole =
        user?.role === "stylist" ||
        user?.role === "companion" ||
        user?.role === "helper";

      const endpoint = isStylistRole ? "/bookings/stylist" : "/bookings/mine";
      const res = await axiosInstance.get(endpoint);
      const resData = res?.data;

      let bookingsList = [];
      if (Array.isArray(resData)) bookingsList = resData;
      else if (Array.isArray(resData?.data)) bookingsList = resData.data;
      else if (Array.isArray(resData?.items)) bookingsList = resData.items;
      else if (Array.isArray(resData?.bookings)) bookingsList = resData.bookings;

      if (Array.isArray(bookingsList) && bookingsList.length > 0) {
        // ترتيب الحجوزات من الأحدث إلى الأقدم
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

          // اعتماد معرف الحجز bookingId كمعرف حصري للمحادثة طبقاً لقواعد الباك إند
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
              ? new Date(b.createdAt).toLocaleDateString("ar-EG", {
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

  useFocusEffect(
    useCallback(() => {
      fetchConversations();
    }, [fetchConversations])
  );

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

    // تجربة الانتقال لاسم الشاشة الموحد مع تأمين الـ Fallback لتفادي خطأ Unhandled Action
    try {
      navigation.navigate("ChatScreen", chatParams);
    } catch {
      navigation.navigate("Chat", chatParams);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
          <Ionicons name="chevron-forward" size={20} color="#2A1820" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>محادثاتك</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#A82D60" />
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
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#A82D60" />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="chatbubbles-outline" size={36} color="#A82D60" />
              </View>
              <Text style={styles.emptyTitle}>لا توجد محادثات نشطة حالياً</Text>
              <Text style={styles.emptySubText}>
                {user?.role === "stylist" || user?.role === "companion" || user?.role === "helper"
                  ? "ستظهر محادثاتك هنا تلقائياً بمجرد تأكيد مواعيد الجلسات مع العملاء."
                  : "ستظهر محادثاتك هنا مع مرافق المظهر فور قبولك لأحد العروض المقدمة وتأكيد الموعد."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.chatCard}
              onPress={() => handleOpenChat(item)}
              activeOpacity={0.85}
            >
              <View style={styles.cardTopRow}>
                <Text style={styles.cardTime}>{item.time}</Text>
                <View style={styles.serviceBadge}>
                  <Text style={styles.serviceBadgeText}>🛍️ {item.serviceType}</Text>
                </View>
              </View>

              <View style={styles.cardBodyRow}>
                <View style={styles.cardInfoCol}>
                  <Text style={styles.clientName}>{item.name}</Text>
                  <Text style={styles.clientLastMsg} numberOfLines={1}>
                    {item.lastMessage}
                  </Text>
                </View>

                {item.avatar ? (
                  <Image source={{ uri: item.avatar }} style={styles.clientAvatar} />
                ) : (
                  <View style={styles.clientAvatarFallback}>
                    <Text style={styles.clientAvatarLetter}>
                      {item.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF5F8" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 34 : 12,
    paddingBottom: 14,
    backgroundColor: "#FAF5F8",
  },
  headerTitle: { fontSize: 24, fontWeight: "900", color: "#2A1820" },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FCE7F3",
  },
  listContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 30 },
  listContentEmpty: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  chatCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#FCE7F3",
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  serviceBadge: {
    backgroundColor: "#FAF0F4",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  serviceBadgeText: { fontSize: 11, fontWeight: "700", color: "#8E7D87" },
  cardTime: { fontSize: 11, color: "#A89AA3", fontWeight: "600" },
  cardBodyRow: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  clientAvatar: { width: 48, height: 48, borderRadius: 16 },
  clientAvatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FDF2F8",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#FCE7F3",
  },
  clientAvatarLetter: { fontSize: 18, fontWeight: "800", color: "#A82D60" },
  cardInfoCol: { flex: 1, alignItems: "flex-end" },
  clientName: { fontSize: 15, fontWeight: "800", color: "#2A1820", marginBottom: 4 },
  clientLastMsg: { fontSize: 13, color: "#6B5964", textAlign: "right" },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 10,
    marginTop: -40,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#FDF2F8",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: "#FCE7F3",
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#2A1820",
    textAlign: "center",
  },
  emptySubText: {
    fontSize: 13,
    color: "#8E7D87",
    textAlign: "center",
    lineHeight: 22,
  },
});