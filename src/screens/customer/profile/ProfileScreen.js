import React, { useContext, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import useFocusRefresh from "../../../hooks/useFocusRefresh";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AuthContext } from "../../../context/AuthContext";
import axiosInstance from "../../../liv/axios";
import { getMyReviews } from "../../../api/reviews";
import { getReviewList } from "../../../utils/reviewUtils";
import { DATE_LOCALE } from "../../../utils/locale";
import { CornerBackButton, CORNER_BLOB_WIDTH } from "../../../components/shared/BackButton";
import { TrialColors as C } from "../../../styles/colors";
import { Spacing, Radius, Type } from "../../../styles/design";
import SoftGradient from "../../../components/ui/SoftGradient";

// طول العنوان اللي فوق، وزرار الرجوع اللي في الركن بياخد نفس الطول
const HEADER_HEIGHT = 70;

const stylistMenuItems = [
  { icon: "person-outline", label: "تعديل الملف المهني", screen: "EditProfile" },
  { icon: "calendar-outline", label: "طلبات وحجوزات العملاء", screen: "Bookings" },
  { icon: "shield-checkmark-outline", label: "توثيق الهوية والبيانات", screen: "Verification" },
  { icon: "chatbubble-outline", label: " دردش مع مرافقك الذكي   ", screen: "AIChatScreen", hasBadge: true },
];

const clientMenuItems = [
  { icon: "person-outline", label: "تعديل البيانات الشخصية", screen: "EditProfile" },
  { icon: "calendar-outline", label: "طلباتي ومواعيدي", screen: "ClientRequests" },
  { icon: "chatbubble-outline", label: " دردش مع مرافقك الذكي   ", screen: "AIChatScreen", hasBadge: true },
];

// شكل كل مربع من المربعات الكبيرة (اللون والوصف الصغير)
const TILE_INFO = {
  ClientRequests: { caption: "تابع طلباتك والعروض", from: "#F3F0FF", to: "#DCD5FF", icon: "calendar" },
  AIChatScreen: { caption: "اسأل عن أي إطلالة", from: "#FAFDEB", to: "#E2F59B", icon: "sparkles" },
  Bookings: { caption: "حجوزات عملائك", from: "#F3F0FF", to: "#DCD5FF", icon: "calendar" },
  Verification: { caption: "وثّق بياناتك", from: "#FAFDEB", to: "#E2F59B", icon: "shield-checkmark" },
};
const DEFAULT_TILE = { caption: "", from: "#F3F0FF", to: "#DCD5FF", icon: "apps" };

const VERIFICATION_LABEL = {
  verified: "موثق",
  pending: "قيد المراجعة",
  unverified: "غير موثق",
};

export default function ProfileScreen({ navigation }) {
  const { user, refreshUserProfile } = useContext(AuthContext);
  const isStylist = ["stylist", "companion", "helper"].includes(
    String(user?.role || "").toLowerCase()
  );
  const menuItems = isStylist ? stylistMenuItems : clientMenuItems;
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [myReviews, setMyReviews] = useState([]);

  useFocusRefresh(() => {
      let active = true;
      const loadProfileAndBadges = async () => {
        try {
          if (refreshUserProfile) await refreshUserProfile();
          const [res, reviewsResponse] = await Promise.all([
            axiosInstance.get("/notifications/unread-count"),
            getMyReviews({ page: 1, limit: 10 }),
          ]);
          if (!active) return;

          const count =
            res?.data?.unreadCount ??
            res?.data?.count ??
            res?.data?.data?.count ??
            0;
          setUnreadCount(Number(count));
          
          const allReviews = getReviewList(reviewsResponse);
          
          // فلترة التقييمات حسب دور المستخدم لمنع التداخل:
          // - لو المرافق هو اللي فاتح البروفايل: يرى التقييمات التي كتبها العملاء له (direction === 'client' أو الواردة إليه)
          // - لو العميل هو اللي فاتح البروفايل: يرى التقييمات التي كتبها المرافقون له (direction === 'stylist')
          const filteredReviews = allReviews.filter((review) => {
            const direction = String(review.direction || review.reviewType || "").toLowerCase();
            if (isStylist) {
              return direction.includes("client") || review.reviewerRole === "client";
            } else {
              return direction.includes("stylist") || direction.includes("companion") || review.reviewerRole === "stylist";
            }
          });

          setMyReviews(filteredReviews);
        } catch (error) {
          if (active) {
            console.log("Profile & badges load error:", error?.message);
          }
        } finally {
          if (active) setLoading(false);
        }
      };

      loadProfileAndBadges();
      return () => {
        active = false;
      };
  }, [refreshUserProfile, isStylist]);

  const verificationStatus = user?.verification?.status || user?.verificationStatus || "unverified";

  const canGoBack = navigation.canGoBack();
  const isVerified = verificationStatus === "verified";
  const isPending = verificationStatus === "pending";

  // متوسط التقييمات اللي وصلتك
  const ratings = myReviews.map((rv) => Number(rv.rating)).filter((n) => n > 0);
  const avgRating = ratings.length
    ? (ratings.reduce((sum, n) => sum + n, 0) / ratings.length).toFixed(1)
    : "—";

  // المربعات الكبيرة: كل الاختيارات ما عدا «تعديل البيانات» (ده ليه زرار في الكارت اللي فوق)
  const tiles = menuItems.filter((item) => item.screen !== "EditProfile");

  if (loading) {
    return (
      <SafeAreaView style={[styles.screenContainer, styles.centered]}>
        <ActivityIndicator size="large" color={C.lavender} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screenContainer} edges={["top"]}>
      <View style={[styles.topHeader, canGoBack && { paddingRight: CORNER_BLOB_WIDTH }]}>
        <Text style={styles.topHeaderTitle}>حسابي</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ١) الكارت الكبير: تدرّج بنفسجي ناعم، الصورة في النص، وتحتها 3 أرقام */}
        <View style={styles.hero}>
          <SoftGradient id="heroGrad" from="#EFEBFF" to="#F8FCE9" />
          <View style={styles.heroBlob} />

          <TouchableOpacity
            style={styles.avatarRing}
            onPress={() => navigation.navigate("EditProfile")}
            activeOpacity={0.9}
          >
            {user?.profileImage ? (
              <Image source={{ uri: user.profileImage }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={40} color={C.lavender} />
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={14} color={C.onLime} />
            </View>
          </TouchableOpacity>

          <View style={styles.nameRow}>
            <Text style={styles.userName} numberOfLines={1}>{user?.name || "عميل مرافق"}</Text>
            {isVerified ? <Ionicons name="checkmark-circle" size={20} color={C.lavender} /> : null}
          </View>
          {user?.email || user?.phone ? (
            <Text style={styles.userContact} numberOfLines={1}>{user?.email || user?.phone}</Text>
          ) : null}

          <TouchableOpacity
            style={styles.editPill}
            onPress={() => navigation.navigate("EditProfile")}
            activeOpacity={0.85}
          >
            <Text style={styles.editPillText}>تعديل البيانات</Text>
          </TouchableOpacity>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <View style={styles.statValueRow}>
                <Text style={styles.statValue}>{avgRating}</Text>
                <Ionicons name="star" size={13} color={C.star} />
              </View>
              <Text style={styles.statLabel}>تقييمك</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{myReviews.length}</Text>
              <Text style={styles.statLabel}>تقييمات</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { fontSize: 13 }]} numberOfLines={1}>
                {VERIFICATION_LABEL[verificationStatus] || VERIFICATION_LABEL.unverified}
              </Text>
              <Text style={styles.statLabel}>الحساب</Text>
            </View>
          </View>
        </View>

        {/* ٢) كارت التوثيق (بيظهر بس لو الحساب لسه مش موثق) */}
        {!isVerified ? (
          <TouchableOpacity
            style={styles.promoCard}
            activeOpacity={0.9}
            onPress={() =>
              isPending
                ? navigation.navigate("VerificationPending", { fromProfile: true })
                : navigation.navigate("Verification")
            }
          >
            <SoftGradient id="promoGrad" from="#E7E2FF" to="#C9C0FF" />
            <View style={styles.promoText}>
              <Text style={styles.promoTitle}>
                {isPending ? "مستنداتك تحت المراجعة" : "وثّق حسابك"}
              </Text>
              <Text style={styles.promoSub}>
                {isPending
                  ? "هنبلغك أول ما الإدارة تراجعها"
                  : "عشان المرافقين يثقوا في طلباتك أكتر"}
              </Text>
              <View style={[styles.promoBtn, isPending && styles.promoBtnSoft]}>
                <Text style={styles.promoBtnText}>{isPending ? "التفاصيل" : "وثّق الآن"}</Text>
              </View>
            </View>
            <View style={styles.promoArt}>
              <View style={styles.promoArtHalo} />
              <View style={styles.promoArtCircle}>
                <Ionicons
                  name={isPending ? "time" : "shield-checkmark"}
                  size={34}
                  color={C.lavender}
                />
              </View>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* ٣) المربعات الكبيرة: كل مربع بتدرّج لون */}
        <View style={styles.tilesGrid}>
          {tiles.map((item) => {
            const info = TILE_INFO[item.screen] || DEFAULT_TILE;
            const showBadge = item.hasBadge && unreadCount > 0;
            return (
              <TouchableOpacity
                key={item.screen}
                style={styles.tile}
                activeOpacity={0.9}
                onPress={() => navigation.navigate(item.screen)}
              >
                <SoftGradient id={`tile-${item.screen}`} from={info.from} to={info.to} />
                <View style={styles.tileTop}>
                  <View style={styles.tileIcon}>
                    <Ionicons name={info.icon} size={22} color={C.lavenderText} />
                  </View>
                  {showBadge ? (
                    <View style={styles.countBadge}>
                      <Text style={styles.countBadgeText}>{unreadCount > 99 ? "+99" : unreadCount}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.tileTitle} numberOfLines={1}>{item.label.trim()}</Text>
                {info.caption ? <Text style={styles.tileCaption}>{info.caption}</Text> : null}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ٤) التقييمات: كروت جنب بعض بتتسحب يمين وشمال */}
        {myReviews.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>تقييماتك</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.reviewsRow}
            >
              {myReviews.map((review, index) => (
                <View key={review.id || review._id || index} style={styles.reviewCard}>
                  <View style={styles.reviewStars}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Ionicons
                        key={star}
                        name={star <= Number(review.rating) ? "star" : "star-outline"}
                        size={13}
                        color={C.star}
                      />
                    ))}
                  </View>
                  <Text style={styles.reviewProviderName} numberOfLines={1}>
                    {review.stylist?.name ||
                      review.provider?.name ||
                      review.stylistId?.name ||
                      review.providerName ||
                      review.stylistName ||
                      review.client?.name ||
                      (isStylist ? "عميل" : "خبير المظهر")}
                  </Text>
                  {!!(review.comment || review.text || review.feedback) && (
                    <Text style={styles.reviewComment} numberOfLines={2}>
                      {review.comment || review.text || review.feedback}
                    </Text>
                  )}
                  {review.createdAt ? (
                    <Text style={styles.reviewDate}>
                      {new Date(review.createdAt).toLocaleDateString(DATE_LOCALE)}
                    </Text>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          </>
        ) : null}

        {/* ٥) الإعدادات */}
        <Text style={styles.sectionTitle}>الإعدادات</Text>
        <View style={styles.listCard}>
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => navigation.navigate("EditProfile")}
          >
            <View style={styles.menuItemRight}>
              <View style={styles.iconCircle}>
                <Ionicons name="person-outline" size={19} color={C.lavenderText} />
              </View>
              <Text style={styles.menuLabel}>البيانات الشخصية</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color={C.textMuted} />
          </TouchableOpacity>
          <View style={styles.separator} />
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => navigation.navigate("Settings")}
          >
            <View style={styles.menuItemRight}>
              <View style={styles.iconCircle}>
                <Ionicons name="settings-outline" size={19} color={C.lavenderText} />
              </View>
              <Text style={styles.menuLabel}>الإعدادات العامة</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color={C.textMuted} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {canGoBack ? <CornerBackButton height={HEADER_HEIGHT} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screenContainer: { flex: 1, backgroundColor: C.card },
  centered: { justifyContent: "center", alignItems: "center" },

  topHeader: { height: HEADER_HEIGHT, justifyContent: "center", paddingHorizontal: Spacing.lg },
  topHeaderTitle: { ...Type.display, color: C.text, textAlign: "right" },

  scrollContent: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: Spacing.xxl },

  // ١) الكارت الكبير
  hero: {
    borderRadius: Radius.xl,
    overflow: "hidden",
    alignItems: "center",
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  // دايرة بيضا باهتة كبيرة في الركن، بتدي عمق
  heroBlob: {
    position: "absolute",
    top: -70,
    left: -50,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  avatarRing: {
    width: 104,
    height: 104,
    borderRadius: 52,
    padding: 4,
    backgroundColor: C.card,
  },
  avatarImage: { width: "100%", height: "100%", borderRadius: 48, resizeMode: "cover" },
  avatarPlaceholder: {
    flex: 1,
    borderRadius: 48,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  cameraBadge: {
    position: "absolute",
    bottom: 2,
    left: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.lime,
    borderWidth: 3,
    borderColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },
  nameRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6, marginTop: Spacing.md },
  userName: { ...Type.display, color: C.text, textAlign: "center", maxWidth: 260 },
  userContact: { ...Type.caption, color: C.textMuted },
  editPill: {
    marginTop: Spacing.md,
    backgroundColor: C.lime,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
  },
  editPillText: { ...Type.label, color: C.onLime },
  statsRow: { flexDirection: "row-reverse", gap: Spacing.sm, marginTop: Spacing.lg, alignSelf: "stretch" },
  statBox: {
    flex: 1,
    alignItems: "center",
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: "rgba(255,255,255,0.75)",
  },
  statValueRow: { flexDirection: "row-reverse", alignItems: "center", gap: 3 },
  statValue: { ...Type.subtitle, color: C.text },
  statLabel: { ...Type.caption, fontSize: 11, color: C.textMuted },

  // ٢) كارت التوثيق
  promoCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    borderRadius: Radius.lg,
    overflow: "hidden",
    padding: Spacing.lg,
    marginTop: Spacing.md,
    minHeight: 128,
  },
  promoText: { flex: 1, alignItems: "flex-end" },
  promoTitle: { ...Type.title, color: C.text, textAlign: "right" },
  promoSub: { ...Type.caption, color: C.text, opacity: 0.7, textAlign: "right", marginTop: 2 },
  promoBtn: {
    marginTop: Spacing.md,
    backgroundColor: C.lime,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 7,
  },
  promoBtnSoft: { backgroundColor: C.card },
  promoBtnText: { ...Type.label, color: C.onLime },
  promoArt: { width: 96, height: 96, justifyContent: "center", alignItems: "center" },
  promoArtHalo: {
    position: "absolute",
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  promoArtCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },

  // ٣) المربعات الكبيرة
  tilesGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: Spacing.md,
    marginTop: Spacing.md,
  },
  tile: {
    width: "48%",
    minHeight: 140,
    borderRadius: Radius.lg,
    overflow: "hidden",
    padding: Spacing.lg,
    justifyContent: "space-between",
  },
  tileTop: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "flex-start" },
  tileIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },
  tileTitle: { ...Type.subtitle, color: C.text, textAlign: "right", marginTop: Spacing.md },
  tileCaption: { ...Type.caption, fontSize: 11.5, color: C.text, opacity: 0.65, textAlign: "right" },
  countBadge: {
    backgroundColor: C.lavender,
    borderRadius: Radius.pill,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  countBadgeText: { ...Type.caption, fontSize: 11, lineHeight: 16, color: C.card, fontFamily: Type.label.fontFamily },

  sectionTitle: { ...Type.title, color: C.text, textAlign: "right", marginTop: Spacing.xl, marginBottom: Spacing.sm },

  // ٤) التقييمات
  reviewsRow: { flexDirection: "row-reverse", gap: Spacing.md, paddingVertical: 2 },
  reviewCard: {
    width: 220,
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  reviewStars: { flexDirection: "row-reverse", gap: 2 },
  reviewProviderName: { ...Type.label, color: C.text, textAlign: "right", marginTop: Spacing.sm },
  reviewComment: { ...Type.caption, color: C.textMuted, textAlign: "right", marginTop: 2 },
  reviewDate: { ...Type.caption, fontSize: 11, color: C.textMuted, textAlign: "right", marginTop: Spacing.xs },

  // ٥) الإعدادات
  listCard: {
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
  },
  menuItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Spacing.md,
  },
  menuItemRight: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.md },
  menuLabel: { ...Type.label, color: C.text, textAlign: "right" },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  separator: { height: 1, backgroundColor: C.border },
});
