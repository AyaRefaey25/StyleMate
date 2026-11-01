import React, { useState, useRef, useContext, useCallback, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Alert,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";
import axiosInstance from "../../liv/axios";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { signInWithCustomToken } from "firebase/auth";
import { db, auth } from "../../config/firebase";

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

const msgId = (m) => String(m.id || m._id || "");

const getRouteId = (value) => {
  if (!value) return "";
  if (typeof value === "object") {
    return String(value._id || value.id || "");
  }
  const id = String(value).trim();
  return id === "undefined" || id === "null" ? "" : id;
};

const extractList = (res) => {
  const body = res?.data?.data ?? res?.data;
  const messages = Array.isArray(body) ? body : body?.items || body?.messages || [];
  return Array.isArray(messages) ? messages : [];
};

const extractCustomToken = (response) => {
  const token =
    response?.data?.customToken ||
    response?.data?.firebaseCustomToken ||
    response?.data?.firebaseToken ||
    response?.data?.token ||
    response?.data?.data?.customToken ||
    response?.data?.data?.firebaseCustomToken ||
    response?.data?.data?.firebaseToken ||
    response?.data?.data?.token ||
    response?.customToken ||
    null;

  // التأكد من أن التوكن حقيقي وليس mock_firebase_token
  if (typeof token === "string" && !token.startsWith("mock_")) {
    return token;
  }
  return null;
};

const mergeMessages = (prev, incoming) => {
  const byId = new Map(prev.map((m) => [msgId(m), m]));
  incoming.forEach((m) => {
    const id = msgId(m);
    if (id) byId.set(id, { ...byId.get(id), ...m });
  });
  return [...byId.values()].sort(
    (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)
  );
};

export default function ChatScreen({ route, navigation }) {
  const { user } = useContext(AuthContext);
  const { socket } = useNotification();
  const isFocused = useIsFocused();
  const currentUserId = String(user?.id || user?._id || "");
  const isStylist =
    user?.role === "stylist" || user?.role === "companion" || user?.role === "helper";

  const routeParams = route?.params || {};
  const booking = routeParams.booking;
  const activeBookingId = getRouteId(
    routeParams.bookingId ||
      routeParams.conversationId ||
      routeParams.id ||
      booking?._id ||
      booking?.id
  );
  const bookingId = activeBookingId;
  const targetId = activeBookingId;

  const extractAvatar = (target) => {
    if (!target) return null;
    if (typeof target === "string" && target.startsWith("http")) return target;
    if (typeof target === "object") {
      return (
        target.profileImage ||
        target.avatar ||
        target.photo ||
        target.user?.profileImage ||
        target.user?.avatar ||
        null
      );
    }
    return null;
  };

  const [participantsData, setParticipantsData] = useState({
    client: {
      id: "",
      name: isStylist ? "العميل" : user?.name || "العميل",
      avatar: !isStylist ? extractAvatar(user) : null,
    },
    stylist: {
      id: "",
      name: isStylist ? user?.name || "خبير المظهر" : "خبير المظهر",
      avatar: isStylist ? extractAvatar(user) : null,
    },
  });

  const [recipientInfo, setRecipientInfo] = useState({
    name: route?.params?.recipientName || (isStylist ? "العميل" : "خبير المظهر"),
    avatar: route?.params?.recipientAvatar || extractAvatar(route?.params?.recipient) || null,
  });

  const [messages, setMessages] = useState([]);
  const [chatError, setChatError] = useState("");
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);

  const flatListRef = useRef(null);

  // إعادة التهيئه عند تغيير رقم المحادثة
  useEffect(() => {
    setMessages([]);
    setChatError("");
    setLoading(Boolean(activeBookingId));

    if (!activeBookingId) {
      setChatError("تعذر تحديد المحادثة. أغلقي الشاشة وافتحيها من تفاصيل الحجز مرة أخرى.");
      setLoading(false);
    }
  }, [activeBookingId]);

  // جلب تفاصيل الحجز وتحديث أسماء الأطراف
  useEffect(() => {
    const fetchBookingDetails = async () => {
      if (!bookingId) return;
      try {
        const res = await axiosInstance.get(`/bookings/${bookingId}`);
        const b = res?.data?.data || res?.data?.booking || res?.data;

        if (b) {
          const clientObj = b.clientId || b.client || b.customer || b.user || {};
          const clientUser = clientObj.user || clientObj;
          const stylistObj = b.stylistId || b.stylist || b.companion || {};
          const stylistUser = stylistObj.user || stylistObj;

          const clientName = clientUser.name || clientObj.name || "العميل";
          const clientAvatar = clientUser.profileImage || clientUser.avatar || clientObj.profileImage;
          const clientId = String(clientUser._id || clientUser.id || clientObj._id || clientObj || "");

          const stylistName = stylistUser.name || stylistObj.name || "خبير المظهر";
          const stylistAvatar = stylistUser.profileImage || stylistUser.avatar || stylistObj.profileImage;
          const stylistId = String(stylistUser._id || stylistUser.id || stylistObj._id || stylistObj || "");

          setParticipantsData({
            client: { id: clientId, name: clientName, avatar: clientAvatar },
            stylist: { id: stylistId, name: stylistName, avatar: stylistAvatar },
          });

          if (isStylist) {
            setRecipientInfo({ name: clientName, avatar: clientAvatar });
          } else {
            setRecipientInfo({ name: stylistName, avatar: stylistAvatar });
          }
        }
      } catch (e) {
        console.log("Booking details fetch notice:", e.message);
      }
    };

    fetchBookingDetails();
  }, [bookingId, isStylist]);

  // محاولة تسجيل الدخول في فايربيس في حال وجود توكن حقيقي
  useEffect(() => {
    let isCurrent = true;
    const initFirebaseAuth = async () => {
      try {
        const res = await axiosInstance.post("/chat/token", {});
        const realToken = extractCustomToken(res);
        if (realToken && isCurrent) {
          await signInWithCustomToken(auth, realToken);
        }
      } catch (err) {
        console.log("Chat Firebase Auth notice:", err.message);
      }
    };

    initFirebaseAuth();
    return () => {
      isCurrent = false;
    };
  }, []);

  // جلب الرسائل عبر REST API
  const fetchMessagesOnce = useCallback(
    async (showLoader = false) => {
      if (!targetId) return;
      try {
        if (showLoader) setLoading(true);
        const res = await axiosInstance.get(`/chat/${encodeURIComponent(targetId)}/messages`);
        const incoming = extractList(res);
        if (incoming.length > 0) {
          setMessages((prev) => mergeMessages(prev, incoming));
        }
        setChatError("");
      } catch (err) {
        // إذا كان خطأ 403 نتجاهله ونعتمد على فايربيس
        if (err?.response?.status !== 403) {
          console.warn("REST load error:", err?.response?.data || err.message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [targetId]
  );

  useFocusEffect(
    useCallback(() => {
      fetchMessagesOnce(true);
    }, [fetchMessagesOnce])
  );

  // استماع فايربيس في الوقت الفعلي
  useEffect(() => {
    if (!isFocused || !targetId) return undefined;

    let isCurrent = true;
    let unsubscribe;

    try {
      const messagesQuery = query(
        collection(db, "conversations", targetId, "messages"),
        orderBy("createdAt", "asc")
      );

      unsubscribe = onSnapshot(
        messagesQuery,
        (snapshot) => {
          if (!isCurrent) return;
          const incoming = snapshot.docs.map((docSnap) => {
            const data = docSnap.data();
            return {
              ...data,
              id: docSnap.id,
              _id: docSnap.id,
              content: data.content || data.text || data.message || "",
              createdAt:
                typeof data.createdAt?.toDate === "function"
                  ? data.createdAt.toDate().toISOString()
                  : data.createdAt || new Date().toISOString(),
            };
          });

          setMessages((prev) => mergeMessages(prev, incoming));
          setChatError("");
          setLoading(false);
        },
        (error) => {
          if (!isCurrent) return;
          // عدم تعطيل الشاشة في حال قيود أمان فايربيس
          console.log("Firestore sync notice:", error.message);
          setLoading(false);
        }
      );
    } catch (e) {
      setLoading(false);
    }

    return () => {
      isCurrent = false;
      unsubscribe?.();
    };
  }, [isFocused, targetId]);

  // استماع Socket.IO
  useEffect(() => {
    if (!socket || !isFocused) return undefined;

    const handleNewMessage = (payload) => {
      const msg = payload?.message || payload?.data?.message || payload?.data || payload;
      const convId =
        payload?.conversationId ||
        payload?.bookingId ||
        payload?.chatId ||
        msg?.conversationId ||
        msg?.bookingId;

      const eventConvId = typeof convId === "object" ? convId?._id || convId?.id : convId;
      if (eventConvId && String(eventConvId) !== targetId) return;

      if (msg && typeof msg === "object" && msgId(msg)) {
        setMessages((prev) => mergeMessages(prev, [msg]));
      }
    };

    socket.on("message:new", handleNewMessage);
    return () => socket.off("message:new", handleNewMessage);
  }, [socket, isFocused, targetId]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchMessagesOnce(false);
  };

  // إرسال الرسالة بالهيكل المتوافق مع Zod Strict
 const handleSend = async () => {
    if (!inputText.trim() || sending || !targetId) return;

    const messageText = inputText.trim();
    setInputText("");
    setSending(true);

    try {
      // إرسال الحقل الوحيد الذي ينتظره الباك إند بدقة دون أي حقول مرفوضة
      await axiosInstance.post(
        `/chat/${encodeURIComponent(targetId)}/messages`,
        {
          content: messageText,
        }
      );
    } catch (backendErr) {
      console.warn("Backend send rejected, fallback to Firestore:", backendErr?.message);
      
      // في حال رفض السيرفر فقط، نكتب مباشرة في فايربيس
      try {
        await addDoc(collection(db, "conversations", targetId, "messages"), {
          content: messageText,
          senderId: currentUserId,
          senderName: user?.name || (isStylist ? "المرافق" : "العميل"),
          senderAvatar: extractAvatar(user),
          createdAt: new Date().toISOString(),
          timestamp: serverTimestamp(),
        });
      } catch (fsErr) {
        console.error("Firestore fallback failed:", fsErr.message);
        if (Platform.OS === "web") window.alert("تعذر إرسال الرسالة");
        else Alert.alert("خطأ", "تعذر إرسال الرسالة");
      }
    } finally {
      setSending(false);
    }
  };

  const isMyMessage = (item) => {
    const sId = String(
      (typeof item.sender === "object" ? item.sender?._id || item.sender?.id : null) ||
        item.senderId ||
        item.sender ||
        ""
    );
    return Boolean(sId && currentUserId && sId === currentUserId);
  };

  const getSenderDetails = (item, isMe) => {
    if (isMe) {
      return {
        name: user?.name || (isStylist ? "المرافق" : "العميل"),
        avatar: extractAvatar(user),
      };
    }

    const senderObj = typeof item.sender === "object" ? item.sender : null;
    const sId = String(senderObj?._id || senderObj?.id || item.senderId || item.sender || "");

    if (senderObj && senderObj.name) {
      return {
        name: senderObj.name,
        avatar: extractAvatar(senderObj),
      };
    }

    if (item.senderName) {
      return {
        name: item.senderName,
        avatar: item.senderAvatar || null,
      };
    }

    if (sId && participantsData.client.id && sId === participantsData.client.id) {
      return {
        name: participantsData.client.name,
        avatar: participantsData.client.avatar,
      };
    }

    if (sId && participantsData.stylist.id && sId === participantsData.stylist.id) {
      return {
        name: participantsData.stylist.name,
        avatar: participantsData.stylist.avatar,
      };
    }

    return {
      name: isStylist ? participantsData.client.name : participantsData.stylist.name,
      avatar: isStylist ? participantsData.client.avatar : participantsData.stylist.avatar,
    };
  };

  const myContextAvatar = extractAvatar(user);
  const myDisplayName = user?.name || (isStylist ? "المرافق" : "العميل");

  return (
    <SafeAreaView style={styles.container}>
      {/* الرأس */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.headerBackBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-forward" size={20} color={THEME.textDark} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          {recipientInfo.avatar ? (
            <Image source={{ uri: recipientInfo.avatar }} style={styles.headerAvatar} />
          ) : (
            <View style={styles.headerAvatarFallback}>
              <Text style={styles.headerAvatarText}>
                {(recipientInfo.name || "M").charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle}>{recipientInfo.name}</Text>
            <Text style={styles.headerSub}>محادثة تنسيق الموعد</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => fetchMessagesOnce(true)}
          style={styles.headerActionBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="reload-outline" size={18} color={THEME.primary} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
        style={{ flex: 1 }}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={THEME.primary} />
            <Text style={styles.loadingText}>جاري فتح المحادثة...</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, index) => msgId(item) || String(index)}
            contentContainerStyle={styles.cardListContainer}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={THEME.primary}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons
                  name={chatError ? "alert-circle-outline" : "chatbubbles-outline"}
                  size={44}
                  color={chatError ? THEME.primary : THEME.border}
                />
                <Text style={styles.emptyText}>
                  {chatError ? "تعذر تحميل المحادثة" : "غرفة الموعد جاهزة"}
                </Text>
                <Text style={styles.emptySubText}>
                  {chatError || "أرسلي رسالة لبدء التنسيق بينكما."}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isMe = isMyMessage(item);
              const sender = getSenderDetails(item, isMe);

              const timeFormatted = item.createdAt
                ? new Date(item.createdAt).toLocaleTimeString("ar-EG", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "";

              return (
                <View style={[styles.consultationCard, isMe && styles.myCardBorder]}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.senderInfo}>
                      <Text style={styles.senderName}>{sender.name}</Text>
                      {timeFormatted ? (
                        <Text style={styles.cardTime}>{timeFormatted}</Text>
                      ) : null}
                    </View>

                    {sender.avatar ? (
                      <Image source={{ uri: sender.avatar }} style={styles.cardAvatar} />
                    ) : (
                      <View style={[styles.cardAvatarFallback, isMe && styles.myAvatarBg]}>
                        <Text style={[styles.cardAvatarText, isMe && styles.myAvatarText]}>
                          {(sender.name || "U").charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.cardContent}>
                    {item.content || item.text || item.message}
                  </Text>
                </View>
              );
            }}
          />
        )}

        {/* حقل الإدخال وزر الإرسال */}
        <View style={styles.pillInputWrapper}>
          <View style={styles.pillContainer}>
            {myContextAvatar ? (
              <Image source={{ uri: myContextAvatar }} style={styles.inputUserAvatar} />
            ) : (
              <View style={styles.inputUserAvatarFallback}>
                <Text style={styles.inputUserAvatarText}>
                  {myDisplayName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            <TextInput
              style={styles.pillTextInput}
              placeholder="اكتبي رسالتك هنا..."
              placeholderTextColor="#A89F97"
              value={inputText}
              onChangeText={setInputText}
              textAlign="right"
              editable={true}
            />

            <TouchableOpacity
              style={[
                styles.pillSendBtn,
                (!inputText.trim() || sending) && styles.pillSendBtnDisabled,
              ]}
              onPress={handleSend}
              disabled={!inputText.trim() || sending || !targetId}
              activeOpacity={0.85}
            >
              {sending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons
                  name="arrow-up"
                  size={18}
                  color={!inputText.trim() ? "#C2B8B2" : "#FFFFFF"}
                />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  center: { flex: 1, justifyContent: "center", alignItems: "center", gap: 10 },
  loadingText: { fontSize: 13, color: THEME.textMuted, fontWeight: "600" },
  emptyContainer: { alignItems: "center", justifyContent: "center", marginTop: 70, gap: 8 },
  emptyText: { fontSize: 15, fontWeight: "800", color: THEME.textDark },
  emptySubText: { fontSize: 12.5, color: THEME.textMuted },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 14,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.goldLight,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: THEME.border,
  },
  headerCenter: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
  headerAvatar: { width: 36, height: 36, borderRadius: 18 },
  headerAvatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  headerAvatarText: { fontSize: 14, fontWeight: "800", color: THEME.primary },
  headerTextWrap: { alignItems: "flex-end" },
  headerTitle: { fontSize: 15, fontWeight: "800", color: THEME.textDark },
  headerSub: { fontSize: 11, color: THEME.gold, fontWeight: "700" },
  headerActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  cardListContainer: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24, gap: 12 },
  consultationCard: {
    backgroundColor: THEME.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.2,
    borderColor: THEME.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  myCardBorder: { borderColor: THEME.primaryBorder, backgroundColor: "#FFFDFE" },
  cardHeaderRow: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 10 },
  cardAvatar: { width: 38, height: 38, borderRadius: 19 },
  cardAvatarFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  myAvatarBg: { backgroundColor: THEME.primary },
  cardAvatarText: { fontSize: 14, fontWeight: "800", color: THEME.primary },
  myAvatarText: { color: "#FFFFFF" },
  senderInfo: { flex: 1, alignItems: "flex-end" },
  senderName: { fontSize: 14, fontWeight: "800", color: THEME.textDark },
  cardTime: { fontSize: 11, color: THEME.textMuted, marginTop: 2 },
  cardContent: { fontSize: 14, lineHeight: 22, color: THEME.textDark, textAlign: "right" },
  pillInputWrapper: {
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === "ios" ? 20 : 12,
    backgroundColor: THEME.bg,
  },
  pillContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: THEME.card,
    height: 52,
    borderRadius: 26,
    paddingHorizontal: 8,
    borderWidth: 1.2,
    borderColor: THEME.border,
    elevation: 3,
  },
  inputUserAvatar: { width: 36, height: 36, borderRadius: 18 },
  inputUserAvatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  inputUserAvatarText: { fontSize: 14, fontWeight: "800", color: THEME.primary },
  pillTextInput: {
    flex: 1,
    fontSize: 13.5,
    color: THEME.textDark,
    paddingHorizontal: 12,
    textAlign: "right",
  },
  pillSendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  pillSendBtnDisabled: { backgroundColor: THEME.primaryBorder },
});