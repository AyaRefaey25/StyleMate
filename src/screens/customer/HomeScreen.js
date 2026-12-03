import React, { useState, useContext, useCallback, useRef } from "react";
import {
  View,
  ScrollView,
  StyleSheet,
  FlatList,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";

import { AuthContext } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";
import { useUserLocation } from "../../hooks/useUserLocation";
import { getNearbyStylists, searchStylists } from "../../api/stylists";
import { getRatingSummary } from "../../utils/reviewUtils";
import { TrialColors as C } from "../../styles/colors";
import { Spacing, Radius, Type } from "../../styles/design";
import HelperPhotoCard from "../../components/ui/HelperPhotoCard";

// أقل مدة بين تحميلين لقايمة المرافقين لما اليوزر يرجع للرئيسية
const STYLISTS_REFETCH_MS = 30000;

// صور البانرات (نفس الصور اللي كانت في الرئيسية القديمة)
const AI_BANNER_PHOTO =
  "https://plus.unsplash.com/premium_photo-1664202526559-e21e9c0fb46a?w=600&auto=format&fit=crop&q=60";
const REQUEST_BANNER_PHOTO =
  "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=600&auto=format&fit=crop&q=60";

const extractStylistList = (response) => {
  let payload = response?.data ?? response;

  for (let depth = 0; depth < 4 && payload && !Array.isArray(payload); depth += 1) {
    const list = payload.stylists || payload.items || payload.results;
    if (Array.isArray(list)) return list;
    payload = payload.data;
  }

  return Array.isArray(payload) ? payload : [];
};

// ترتيب المرافقين: الأعلى تقييماً الأول، ولو التقييم متساوي فالأكثر تقييمات
const sortByRating = (list) =>
  [...list].sort((a, b) => {
    const ra = getRatingSummary(a);
    const rb = getRatingSummary(b);
    return (rb.averageRating || 0) - (ra.averageRating || 0) || (rb.totalReviews || 0) - (ra.totalReviews || 0);
  });

// زرار دايري أبيض بحرف رفيع (الإشعارات والبلانر)
function RoundIconButton({ icon, onPress, showDot, label }) {
  return (
    <TouchableOpacity
      style={styles.roundButton}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={20} color={C.text} />
      {showDot ? <View style={styles.dot} /> : null}
    </TouchableOpacity>
  );
}

export default function HomeScreen({ navigation }) {
  const { user, isGuest } = useContext(AuthContext);
  const { notifications = [] } = useNotification();
  const [stylists, setStylists] = useState([]);
  const [loadingStylists, setLoadingStylists] = useState(true);
  // هل القايمة جاية من "القريبين مني" ولا القايمة العامة؟ (عشان نختار عنوان صح)
  const [isNearbyList, setIsNearbyList] = useState(false);

  // إحداثيات العميل الحالية
  const { location, loadingLocation } = useUserLocation();
  // قيم بسيطة بدل الـ objects، عشان الـ effect مايتعادش لما نفس البيانات ترجع في object جديد
  const lat = location?.lat;
  const lng = location?.lng;
  const rawCity = user?.governorate || user?.city || "";
  const cityQuery = typeof rawCity === "string" ? rawCity : "";
  // آخر تحميل: إمتى، وبأنهي موقع/مدينة (لو اتغيروا نحمّل على طول)
  const lastStylistsFetchRef = useRef({ at: 0, key: "" });

  const displayName =
    user?.name || user?.fullName || user?.email?.split("@")[0] || (isGuest ? "ضيفنا" : "مستخدم");
  const firstName = String(displayName).trim().split(" ")[0];
  const unreadCount = notifications.filter(
    (n) => n.isRead === false || n.read === false || n.status === "unread"
  ).length;

  const handlePostRequest = () => navigation.navigate("PostRequest");
  const handleNotificationPress = () => navigation.navigate("Notifications");
  const handleChatWithAI = () => navigation.navigate("AIChatScreen");
  const handleOpenExplore = () => navigation.navigate("ExploreMain");

  const handleHelperPress = (helper) => {
    navigation.navigate("HelperProfile", { helper, id: helper.id || helper._id });
  };

  // جلب المرافقين الأقرب للعميل
  useFocusEffect(
    useCallback(() => {
      let active = true;
      // نستنى الموقع يتحدد (أو يفشل) الأول، بدل ما نطلب مرة من غيره ومرة بيه
      if (loadingLocation) return undefined;
      const fetchKey = `${lat},${lng},${cityQuery}`;
      const last = lastStylistsFetchRef.current;
      if (last.key === fetchKey && Date.now() - last.at < STYLISTS_REFETCH_MS) return undefined;
      lastStylistsFetchRef.current = { at: Date.now(), key: fetchKey };
      const fetchStylistsData = async () => {
        setLoadingStylists(true);
        try {
          let dataList = [];
          if (lat && lng) {
            const res = await getNearbyStylists(lat, lng);
            dataList = extractStylistList(res);
          }

          const nearby = dataList.length > 0;
          if (!nearby) {
            const generalRes = await searchStylists({ city: cityQuery });
            // القايمة العامة: نرتبها بالتقييم (القريبين بيفضلوا مترتبين بالمسافة)
            dataList = sortByRating(extractStylistList(generalRes));
          }
          if (active) {
            setIsNearbyList(nearby);
            setStylists(dataList);
          }
        } catch (error) {
          console.log("خطأ في جلب المرافقين القريبين:", error?.response?.data || error.message);
        } finally {
          if (active) setLoadingStylists(false);
        }
      };

      fetchStylistsData();
      return () => {
        active = false;
      };
    }, [loadingLocation, lat, lng, cityQuery])
  );

  const sectionTitle = isNearbyList
    ? "مرافقون قريبون منك"
    : stylists.some((s) => getRatingSummary(s).totalReviews > 0)
      ? "الأعلى تقييماً"
      : "مرافقون معتمدون";

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* ===== فوق: صورتك وترحيب، وعلى الشمال الإشعارات والبلانر ===== */}
        <View style={styles.topRow}>
          <TouchableOpacity
            style={styles.avatar}
            onPress={() => navigation.navigate("ProfileStack")}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="حسابي"
          >
            {user?.profileImage ? (
              <Image source={{ uri: user.profileImage }} style={styles.avatarImage} />
            ) : (
              <Ionicons name="person" size={22} color={C.lavender} />
            )}
          </TouchableOpacity>

          <View style={styles.greeting}>
            <Text style={styles.greetingSmall}>أهلاً </Text>
            <Text style={styles.greetingName} numberOfLines={1}>
              {firstName}
            </Text>
          </View>

          <View style={styles.topActions}>
            <RoundIconButton
              icon="notifications-outline"
              onPress={handleNotificationPress}
              showDot={unreadCount > 0}
              label="الإشعارات"
            />
            <RoundIconButton
              icon="calendar-outline"
              onPress={() => navigation.navigate("PlannerStack")}
              label="المخطط"
            />
          </View>
        </View>

        {/* ===== خانة بحث (زي التصميم): بتفتح الاستكشاف ===== */}
        <TouchableOpacity
          style={styles.searchPill}
          onPress={handleOpenExplore}
          activeOpacity={0.8}
          accessibilityRole="search"
        >
          <Ionicons name="search-outline" size={18} color={C.textMuted} />
          <Text style={styles.searchPlaceholder}>ابحث عن مرافق بالاسم أو الخدمة...</Text>
        </TouchableOpacity>

        {/* ===== بانر المساعد الذكي: بنفسجي فاتح، وصورة على الشمال، وزرار ليموني ===== */}
        <View style={styles.banner}>
          <View style={styles.bannerText}>
            <Text style={styles.bannerTitle}>المساعد الذكي</Text>
            <Text style={styles.bannerSubtitle}>نصائح فورية لتنسيق إطلالتك لمناسباتك القادمة</Text>
            <TouchableOpacity style={styles.limePill} onPress={handleChatWithAI} activeOpacity={0.85}>
              <Ionicons name="sparkles" size={14} color={C.onLime} />
              <Text style={styles.limePillText}>اسأل المساعد</Text>
            </TouchableOpacity>
          </View>
          <Image source={{ uri: AI_BANNER_PHOTO }} style={styles.bannerPhoto} />
        </View>

        {/* ===== المرافقين: صف كروت بالصور ===== */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>{sectionTitle}</Text>
          <TouchableOpacity onPress={handleOpenExplore} activeOpacity={0.7} style={styles.seeAll}>
            <Text style={styles.seeAllText}>عرض الكل</Text>
            <Ionicons name="chevron-back" size={14} color={C.lavenderText} />
          </TouchableOpacity>
        </View>

        {loadingStylists ? (
          <ActivityIndicator color={C.lavender} style={styles.loader} />
        ) : stylists.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={24} color={C.lavender} />
            <Text style={styles.emptyText}>لا يوجد مرافقون متاحون في منطقتك الآن</Text>
          </View>
        ) : (
          <FlatList
            horizontal
            inverted
            data={stylists}
            keyExtractor={(item) => String(item.id || item._id)}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.helpersRow}
            ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
            renderItem={({ item }) => (
              <HelperPhotoCard helper={item} onPress={() => handleHelperPress(item)} style={styles.helperCard} />
            )}
          />
        )}

        {/* ===== بانر نشر طلب: أسود بزرار ليموني ===== */}
        <View style={styles.requestBanner}>
          <Image source={{ uri: REQUEST_BANNER_PHOTO }} style={styles.requestPhoto} />
          <View style={styles.requestText}>
            <Text style={styles.requestTitle}>تحتاج مرافقاً؟</Text>
            <Text style={styles.requestSubtitle}>انشر طلبك واستقبل عروضاً من المرافقين مجاناً</Text>
            <TouchableOpacity style={styles.limePill} onPress={handlePostRequest} activeOpacity={0.85}>
              <Ionicons name="add" size={16} color={C.onLime} />
              <Text style={styles.limePillText}>انشر طلب</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.card },
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.xl },

  // فوق
  topRow: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.md },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  greeting: { flex: 1 },
  greetingSmall: { ...Type.caption, color: C.textMuted, textAlign: "right" },
  greetingName: { ...Type.title, fontSize: 19, color: C.text, textAlign: "right" },
  topActions: { flexDirection: "row-reverse", gap: Spacing.sm },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    justifyContent: "center",
    alignItems: "center",
  },
  dot: {
    position: "absolute",
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: C.lavender,
    borderWidth: 1.5,
    borderColor: C.card,
  },

  // البحث
  searchPill: {
    marginTop: Spacing.lg,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    height: 46,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: C.border,
  },
  searchPlaceholder: { ...Type.body, color: C.textMuted, flex: 1, textAlign: "right" },

  // بانر المساعد الذكي
  banner: {
    marginTop: Spacing.lg,
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: C.lavenderSoft,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  bannerText: { flex: 1, alignItems: "flex-end" },
  bannerTitle: { ...Type.title, fontSize: 18, color: C.text, textAlign: "right" },
  bannerSubtitle: { ...Type.caption, color: C.textMuted, textAlign: "right", marginBottom: Spacing.md },
  bannerPhoto: { width: 104, height: 124, borderRadius: Radius.md, backgroundColor: C.border },

  // الزرار الليموني (في البانرين)
  limePill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: C.lime,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
  },
  limePillText: { ...Type.label, color: C.onLime },

  // المرافقين
  sectionRow: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.md,
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: { ...Type.title, color: C.text },
  seeAll: { flexDirection: "row-reverse", alignItems: "center", gap: 2 },
  seeAllText: { ...Type.label, color: C.lavenderText },
  helpersRow: { paddingVertical: Spacing.xs },
  helperCard: { width: 150, height: 200 },
  loader: { marginVertical: Spacing.xl },
  empty: {
    alignItems: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
    borderRadius: Radius.lg,
    backgroundColor: C.background,
  },
  emptyText: { ...Type.caption, color: C.textMuted, textAlign: "center" },

  // بانر نشر طلب
  requestBanner: {
    marginTop: Spacing.xl,
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: C.ink,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  requestPhoto: { width: 92, height: 112, borderRadius: Radius.md, backgroundColor: C.text },
  requestText: { flex: 1, alignItems: "flex-end" },
  requestTitle: { ...Type.title, fontSize: 18, color: C.card, textAlign: "right" },
  requestSubtitle: { ...Type.caption, color: C.textOnInkMuted, textAlign: "right", marginBottom: Spacing.md },
});
