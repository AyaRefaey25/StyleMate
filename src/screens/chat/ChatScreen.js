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
  Alert,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useIsFocused } from "@react-navigation/native";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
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
import { DATE_LOCALE } from "../../utils/locale";
import { CornerBackButton, CORNER_BLOB_WIDTH } from "../../components/shared/BackButton";
import { AppColors, TrialColors as C } from "../../styles/colors";
import { Spacing, Radius, Type } from "../../styles/design";
import SoftGradient from "../../components/ui/SoftGradient";
import RingAvatar from "../../components/ui/RingAvatar";

// طول الجزء اللي فوق: زرار الرجوع اللي في الركن بياخد نفس الطول
const HEADER_HEIGHT = 74;

const msgId = (m) => String(m.id || m._id || "");

const getRouteId = (value) => {
  if (!value) return "";
  if (typeof value === "object") {
    return String(value._id || value.id || "");
  }
  const id = String(value).trim();
  return id === "undefined" || id === "null" ? "" : id;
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
  const {
    setActiveChatConversationId,
    markChatConversationRead,
  } = useNotification();
  const isFocused = useIsFocused();
  // لو الشاشة جوه التابات، الدايرة الليموني بتاعة الشريط بتطلع لفوق شوية، فبنسيب لها مكان
  const tabBarHeight = useContext(BottomTabBarHeightContext);
  const tabBarGap = tabBarHeight ? 24 : 0;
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

  // كل حجوزات نفس الشخص: بنعرض رسايلهم كلهم كأنها محادثة واحدة.
  // لو الشاشة اتفتحت من مكان تاني (زي تفاصيل الحجز) بيبقى فيه حجز واحد بس.
  const routeBookingIds = routeParams.bookingIds;
  const allBookingIds = Array.isArray(routeBookingIds) && routeBookingIds.length > 0
    ? routeBookingIds.map(String)
    : targetId ? [targetId] : [];
  const bookingIdsKey = allBookingIds.join(",");
  // لو مفيش حجز شغّال مع الشخص ده، الشات بيبقى للقراءة بس
  const canSend = routeParams.canSend !== false;

  useEffect(() => {
    if (!isFocused || !targetId) {
      if (!isFocused) setActiveChatConversationId(null);
      return undefined;
    }

    setActiveChatConversationId(targetId);
    allBookingIds.forEach((id) => markChatConversationRead(id));
    return () => setActiveChatConversationId(null);
  }, [
    isFocused,
    targetId,
    bookingIdsKey,
    setActiveChatConversationId,
    markChatConversationRead,
  ]);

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

  useEffect(() => {
    setMessages([]);
    setChatError("");
    setLoading(Boolean(activeBookingId));

    if (!activeBookingId) {
      setChatError("تعذر تحديد المحادثة. أغلق الشاشة وافتحها من تفاصيل الحجز مرة أخرى.");
      setLoading(false);
    }
  }, [activeBookingId]);

  // جلب تفاصيل الحجز وتحديث أسماء الأطراف
  const fetchBookingDetails = useCallback(async () => {
    if (!bookingId) return;
    try {
      const res = await axiosInstance.get(`/bookings/${bookingId}`);
      const b =
        res?.data?.data?.booking ||
        res?.data?.booking ||
        res?.data?.data ||
        res?.data;

      if (b) {
        const clientObj = b.clientId || b.client || b.customer || b.user || {};
        const clientUser = clientObj.user || clientObj;
        const stylistObj = b.stylistId || b.stylist || b.companion || {};
        const stylistUser = stylistObj.user || stylistObj;

        const clientName = clientUser.name || clientObj.name || "العميل";
        const clientAvatar = clientUser.profileImage || clientUser.avatar || clientObj.profileImage;
        const clientId = String(
          clientUser._id || clientUser.id || clientObj._id || clientObj.id || ""
        );

        const stylistName = stylistUser.name || stylistObj.name || "خبير المظهر";
        const stylistAvatar = stylistUser.profileImage || stylistUser.avatar || stylistObj.profileImage;
        const stylistId = String(
          stylistUser._id || stylistUser.id || stylistObj._id || stylistObj.id || ""
        );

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
  }, [bookingId, isStylist]);

  useEffect(() => {
    fetchBookingDetails();
  }, [fetchBookingDetails]);

  // تسجيل دخول مسبق في فايربيس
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

  // استماع فايربيس المباشر والوحيد للمحادثة
  useEffect(() => {
    if (!isFocused || !bookingIdsKey) return undefined;

    let isCurrent = true;
    const unsubscribes = [];
    const ids = bookingIdsKey.split(",").filter(Boolean);

    ids.forEach((convId) => {
      try {
        const messagesQuery = query(
          collection(db, "conversations", convId, "messages"),
          orderBy("createdAt", "asc")
        );

        unsubscribes.push(
          onSnapshot(
            messagesQuery,
            (snapshot) => {
              if (!isCurrent) return;
              const incoming = snapshot.docs.map((docSnap) => {
                const data = docSnap.data();
                return {
                  ...data,
                  // بنحط رقم الحجز في id علشان ما يحصلش تكرار بين محادثتين
                  id: `${convId}:${docSnap.id}`,
                  _id: `${convId}:${docSnap.id}`,
                  bookingId: convId,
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
              setRefreshing(false);
            },
            (error) => {
              if (!isCurrent) return;
              console.log("Firestore sync notice:", error.message);
              setLoading(false);
              setRefreshing(false);
            }
          )
        );
      } catch (e) {
        setLoading(false);
        setRefreshing(false);
      }
    });

    return () => {
      isCurrent = false;
      unsubscribes.forEach((unsub) => unsub?.());
    };
  }, [isFocused, bookingIdsKey]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchBookingDetails().finally(() => setRefreshing(false));
  };

  // إرسال الرسالة مباشرة في Firestore
  const handleSend = async () => {
    if (!inputText.trim() || sending || !targetId) return;

    const messageText = inputText.trim();
    setInputText("");
    setSending(true);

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
      console.error("Firestore send failed:", fsErr.message);
      if (Platform.OS === "web") window.alert("تعذر إرسال الرسالة");
      else Alert.alert("خطأ", "تعذر إرسال الرسالة");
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

  // التاريخ اللي بيظهر في الفاصل بين الجلسات
  const sessionDate = (iso) =>
    iso
      ? new Date(iso).toLocaleDateString(DATE_LOCALE, { day: "numeric", month: "long" })
      : "";

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        {/* فوق: صورة الشخص واسمه وحالة الجلسة، وزرار الرجوع في الركن */}
        <View style={[styles.header, { paddingRight: CORNER_BLOB_WIDTH }]}>
          <RingAvatar uri={recipientInfo.avatar} name={recipientInfo.name} size={48} id="chatHead" />
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {recipientInfo.name}
            </Text>
            <View style={styles.headerStatus}>
              <View style={[styles.statusDot, !canSend && styles.statusDotOff]} />
              <Text style={styles.headerSub}>
                {canSend
                  ? "لديكما جلسة قائمة"
                  : allBookingIds.length > 1
                  ? `${allBookingIds.length} جلسات سابقة`
                  : "انتهت الجلسة"}
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={onRefresh} style={styles.headerActionBtn} activeOpacity={0.7}>
            <Ionicons name="reload" size={18} color={C.lavenderText} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={C.lavender} />
            <Text style={styles.loadingText}>جارٍ فتح المحادثة...</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, index) => msgId(item) || String(index)}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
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
              // مفيش رسايل لسه: كارت متدرّج فيه رسمة
              <View style={styles.emptyCard}>
                <SoftGradient id="chatRoomEmpty" from="#EFEBFF" to="#F8FCE9" />
                <View style={styles.emptyArt}>
                  <View style={styles.emptyHalo} />
                  <View style={styles.emptyIconCircle}>
                    <Ionicons
                      name={chatError ? "alert-circle" : "chatbubbles"}
                      size={32}
                      color={chatError ? AppColors.dangerDark : C.lavender}
                    />
                  </View>
                </View>
                <Text style={styles.emptyTitle}>
                  {chatError ? "تعذر تحميل المحادثة" : "ابدأ المحادثة 👋"}
                </Text>
                <Text style={styles.emptySub}>
                  {chatError || "أرسل أول رسالة واتفقا على تفاصيل الموعد والمكان."}
                </Text>
              </View>
            }
            renderItem={({ item, index }) => {
              const isMe = isMyMessage(item);
              const prev = messages[index - 1];
              // أول رسالة في كل جلسة (لما يكون فيه أكتر من حجز) بيظهر فوقها فاصل بالتاريخ
              const startsNewSession =
                allBookingIds.length > 1 && item.bookingId && (!prev || prev.bookingId !== item.bookingId);
              // لو الرسالة اللي قبلها من نفس الشخص، بنلزقهم في بعض ومش بنكرر الصورة
              const sameSenderAsPrev =
                !startsNewSession && prev && isMyMessage(prev) === isMe;
              const sender = getSenderDetails(item, isMe);

              const timeFormatted = item.createdAt
                ? new Date(item.createdAt).toLocaleTimeString(DATE_LOCALE, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "";

              return (
                <View>
                  {startsNewSession ? (
                    <View style={styles.sessionPill}>
                      <Ionicons name="calendar-outline" size={12} color={C.lavenderText} />
                      <Text style={styles.sessionText}>جلسة {sessionDate(item.createdAt)}</Text>
                    </View>
                  ) : null}

                  {/* رسايلي على الشمال (ليموني)، ورسايل الشخص التاني على اليمين (رمادي) */}
                  <View
                    style={[
                      styles.msgRow,
                      isMe ? styles.msgRowMe : styles.msgRowThem,
                      { marginTop: sameSenderAsPrev ? 3 : Spacing.md },
                    ]}
                  >
                    {!isMe ? (
                      <View style={styles.avatarSlot}>
                        {!sameSenderAsPrev ? (
                          <RingAvatar
                            uri={sender.avatar}
                            name={sender.name}
                            size={32}
                            id={`msg-${msgId(item)}`}
                          />
                        ) : null}
                      </View>
                    ) : null}

                    <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
                      <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>
                        {item.content || item.text || item.message}
                      </Text>
                      {timeFormatted ? (
                        <Text style={[styles.bubbleTime, isMe && styles.bubbleTimeMe]}>
                          {timeFormatted}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}

        {!canSend ? (
          // مفيش حجز شغّال: الشات للقراية بس
          <View style={[styles.lockedBar, { marginBottom: Spacing.md + tabBarGap }]}>
            <View style={styles.lockedIcon}>
              <Ionicons name="lock-closed" size={16} color={C.lavenderText} />
            </View>
            <Text style={styles.lockedText}>
              انتهت الجلسات. عند حجز جلسة جديدة مع الشخص نفسه، ستكتمل المحادثة هنا.
            </Text>
          </View>
        ) : (
          <View style={[styles.inputBar, { paddingBottom: Spacing.md + tabBarGap }]}>
            <TextInput
              style={styles.input}
              placeholder="اكتب رسالتك..."
              placeholderTextColor={C.textMuted}
              value={inputText}
              onChangeText={setInputText}
              textAlign="right"
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!inputText.trim() || sending) && styles.sendBtnDisabled]}
              onPress={handleSend}
              disabled={!inputText.trim() || sending || !targetId}
              activeOpacity={0.85}
            >
              {sending ? (
                <ActivityIndicator color={C.onLime} size="small" />
              ) : (
                <Ionicons
                  name="send"
                  size={18}
                  color={inputText.trim() ? C.onLime : C.textMuted}
                  style={{ transform: [{ scaleX: -1 }] }}
                />
              )}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>

      <CornerBackButton height={HEADER_HEIGHT} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.card },
  center: { flex: 1, justifyContent: "center", alignItems: "center", gap: Spacing.sm },
  loadingText: { ...Type.caption, color: C.textMuted },

  // فوق
  header: {
    height: HEADER_HEIGHT,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  headerTextWrap: { flex: 1, alignItems: "flex-end" },
  headerTitle: { ...Type.title, color: C.text, textAlign: "right" },
  headerStatus: { flexDirection: "row-reverse", alignItems: "center", gap: 5 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#7BC67B" },
  statusDotOff: { backgroundColor: C.textMuted },
  headerSub: { ...Type.caption, fontSize: 11.5, color: C.textMuted },
  headerActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },

  listContent: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.lg, flexGrow: 1 },

  // فاصل الجلسات
  sessionPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    alignSelf: "center",
    gap: 5,
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: C.lavenderSoft,
  },
  sessionText: { ...Type.caption, fontSize: 11.5, lineHeight: 17, color: C.lavenderText },

  // الرسايل
  msgRow: { flexDirection: "row-reverse", alignItems: "flex-end", gap: Spacing.xs },
  msgRowThem: { justifyContent: "flex-start" },
  msgRowMe: { justifyContent: "flex-end" },
  avatarSlot: { width: 32 },
  bubble: {
    maxWidth: "78%",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    borderRadius: 22,
  },
  bubbleThem: { backgroundColor: C.background, borderBottomRightRadius: 6 },
  bubbleMe: { backgroundColor: C.lime, borderBottomLeftRadius: 6 },
  bubbleText: { ...Type.body, color: C.text, textAlign: "right" },
  bubbleTextMe: { color: C.onLime },
  bubbleTime: { ...Type.caption, fontSize: 10, color: C.textMuted, marginTop: 2, textAlign: "left" },
  bubbleTimeMe: { color: C.onLime, opacity: 0.6 },

  // مفيش رسايل
  emptyCard: {
    borderRadius: Radius.xl,
    overflow: "hidden",
    alignItems: "center",
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyArt: { width: 104, height: 104, justifyContent: "center", alignItems: "center", marginBottom: Spacing.sm },
  emptyHalo: {
    position: "absolute",
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyTitle: { ...Type.title, color: C.text, textAlign: "center" },
  emptySub: { ...Type.caption, color: C.textMuted, textAlign: "center", lineHeight: 22 },

  // خانة الكتابة
  inputBar: {
    flexDirection: "row-reverse",
    alignItems: "flex-end",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    backgroundColor: C.card,
  },
  input: {
    flex: 1,
    minHeight: 50,
    maxHeight: 120,
    backgroundColor: C.background,
    borderRadius: 25,
    paddingHorizontal: Spacing.lg,
    paddingTop: 13,
    paddingBottom: 13,
    ...Type.body,
    color: C.text,
  },
  sendBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: C.lime,
    justifyContent: "center",
    alignItems: "center",
  },
  sendBtnDisabled: { backgroundColor: C.background },

  // الشات مقفول
  lockedBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: C.lavenderSoft,
  },
  lockedIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },
  lockedText: { flex: 1, ...Type.caption, color: C.lavenderText, textAlign: "right", lineHeight: 20 },
});
