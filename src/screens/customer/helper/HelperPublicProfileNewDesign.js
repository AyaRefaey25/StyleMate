/**
 * بروفايل المرافق بالتصميم الجديد (تجربة)، على طريقة التصميم اللي اختارته آية:
 * - الصفحة بيضا، والأسود قليل جداً (زرار الرجوع بس).
 * - البطل هو صورة المرافق كبيرة في كارت مدوّر.
 * - كروت من غير ظل ولا حدود، بألوان فاتحة هادية (بنفسجي وليموني ورمادي).
 * - عناوين كلام تقيل من غير أيقونات.
 * - الإحصائيات مربعات ملوّنة، كل واحد فيه رقم كبير.
 * - زرار الحجز كبسولة ليموني عريضة (زي زرار Search في التصميم).
 *
 * الشكل القديم لسه موجود في HelperPublicProfileScreen.js، والتبديل من USE_NEW_DESIGN هناك.
 */
import React, { useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, Image, ActivityIndicator, TouchableOpacity } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { setStatusBarStyle } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";

import useStylistProfile from "../../../hooks/useStylistProfile";
import {
  calculateRatingSummary,
  formatAverageRating,
  getReviewAuthorName,
  getReviewComment,
  getReviewDate,
} from "../../../utils/reviewUtils";
import { DATE_LOCALE } from "../../../utils/locale";
import { CornerBackButton } from "../../../components/shared/BackButton";
import { Chip, PillButton, IconCircle } from "../../../components/ui";
import { TrialColors as C } from "../../../styles/colors";
import { Spacing, Radius, Type, Fonts } from "../../../styles/design";

// ارتفاع الصورة اللي فوق (من غير مساحة الساعة والبطارية)
const HERO_HEIGHT = 380;
// الورقة البيضا بتطلع على الصورة بالمسافة دي
const SHEET_OVERLAP = 32;

const DEFAULT_AVATAR = "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600";

// مربع إحصائية ملوّن: رقم كبير وتحته وصف (زي مربع "05 minute" في التصميم)
function StatTile({ value, label, tone, icon }) {
  return (
    <View style={[styles.statTile, { backgroundColor: tone }]}>
      <View style={styles.statValueRow}>
        {icon ? <Ionicons name={icon} size={16} color={C.text} /> : null}
        <Text style={styles.statValue}>{value}</Text>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// عنوان قسم: كلام تقيل بس (من غير أيقونة)
function SectionTitle({ children }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

function ReviewItem({ review }) {
  const date = getReviewDate(review);
  const comment = getReviewComment(review);
  const author = getReviewAuthorName(review);
  return (
    <View style={styles.review}>
      <View style={styles.reviewTop}>
        <View style={styles.reviewAvatar}>
          <Text style={styles.reviewAvatarText}>{String(author || "ع").trim().charAt(0)}</Text>
        </View>
        <View style={styles.reviewMeta}>
          <Text style={styles.reviewAuthor}>{author}</Text>
          {date ? (
            <Text style={styles.reviewDate}>
              {new Date(date).toLocaleDateString(DATE_LOCALE, { day: "numeric", month: "long", year: "numeric" })}
            </Text>
          ) : null}
        </View>
        <Chip label={Number(review.rating).toFixed(1)} tone="limeStrong" icon="star" />
      </View>
      {comment ? <Text style={styles.reviewComment}>{comment}</Text> : null}
      {review.tags?.length ? (
        <View style={styles.chipsRow}>
          {review.tags.map((tag) => (
            <Chip key={tag} label={tag} tone="outline" />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function HelperPublicProfileNewDesign({ route, navigation }) {
  const { stylistProfile, loading, reviews, reviewsLoading } = useStylistProfile(route);
  const insets = useSafeAreaInsets();

  // الصفحة بيضا، فالساعة والبطارية غامقين (زي باقي التطبيق)
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("dark");
    }, [])
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={C.lavender} />
        <Text style={styles.mutedText}>جاري تحميل ملف المرافق...</Text>
      </SafeAreaView>
    );
  }

  if (!stylistProfile) {
    return (
      <SafeAreaView style={[styles.container, styles.centered]}>
        <IconCircle name="alert-circle-outline" size={64} />
        <Text style={styles.emptyTitle}>تعذر العثور على بيانات هذا المرافق</Text>
        <PillButton label="العودة للبحث" onPress={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }

  const isShopper = stylistProfile.specialty === "personal_shopper";
  const rating = calculateRatingSummary(reviews);
  const location = [stylistProfile.city, stylistProfile.governorate].filter(Boolean).join("، ");
  const price = stylistProfile.hourlyPrice || 150;
  const bookingBarBottom = Spacing.md + insets.bottom;

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bookingBarBottom + 90 }}
      >
        {/* ===== الصورة بعرض الشاشة من فوق خالص (زي الخريطة في التصميم) ===== */}
        {/* الصورة نضيفة: مفيش عليها غير زرار الرجوع في الركن، وكبسولة "موثّق" صغيرة تحت بعيد عن الوش */}
        <View>
          <Image
            source={{ uri: stylistProfile.profileImage || DEFAULT_AVATAR }}
            style={[styles.heroPhoto, { height: HERO_HEIGHT + insets.top }]}
          />
          <View style={styles.photoBadge}>
            <Ionicons name="checkmark-circle" size={14} color={C.card} />
            <Text style={styles.photoBadgeText}>موثّق</Text>
          </View>
        </View>

        {/* ===== ورقة بيضا مدوّرة من فوق، راكبة على آخر الصورة ===== */}
        <View style={styles.sheet}>
          {/* الاسم كبير وجنبه علامة التوثيق، وتحته المكان */}
          <View style={styles.nameRow}>
            <Text style={styles.sheetTitle} numberOfLines={2}>
              {stylistProfile.name || "مرافق معتمد"}
            </Text>
            <Ionicons name="checkmark-circle" size={22} color={C.lavender} />
          </View>
          <View style={[styles.locationRow, styles.sheetLocation]}>
            <Ionicons name="location-outline" size={14} color={C.textMuted} />
            <Text style={styles.locationText}>{location || "مصر"}</Text>
          </View>
          <View style={styles.identityRow}>
            <Chip label={isShopper ? "مرافق تسوق شخصي" : "خبير تنسيق مظهر"} tone="limeStrong" />
          </View>

        {/* ===== الإحصائيات: 3 مربعات ملوّنة ===== */}
        <View style={styles.statsRow}>
          <StatTile
            icon="star"
            value={formatAverageRating(rating.averageRating)}
            label={`${rating.totalReviews} تقييم`}
            tone={C.limeSoft}
          />
          <StatTile
            value={stylistProfile.completedSessions ?? stylistProfile.completedOrdersCount ?? 0}
            label="جلسة مكتملة"
            tone={C.lavenderSoft}
          />
          <StatTile value={`${stylistProfile.experienceYears ?? 2}+`} label="سنوات خبرة" tone={C.background} />
        </View>

        {stylistProfile.bio ? (
          <View style={styles.section}>
            <SectionTitle>نبذة</SectionTitle>
            <Text style={styles.bodyText}>{stylistProfile.bio}</Text>
          </View>
        ) : null}

        {stylistProfile.services?.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle>الخدمات</SectionTitle>
            <View style={styles.chipsRow}>
              {stylistProfile.services.map((service, i) => (
                <Chip key={`${service}-${i}`} label={service} tone="outline" />
              ))}
            </View>
          </View>
        ) : null}

        {stylistProfile.languages?.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle>اللغات</SectionTitle>
            <View style={styles.chipsRow}>
              {stylistProfile.languages.map((lang, i) => (
                <Chip key={`${lang}-${i}`} label={lang} tone="lavender" />
              ))}
            </View>
          </View>
        ) : null}

        {stylistProfile.portfolio?.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle>من أعمالي</SectionTitle>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.portfolioRow}>
              {stylistProfile.portfolio.map((url, i) => (
                <Image key={`${url}-${i}`} source={{ uri: url }} style={styles.portfolioImage} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionTitle>آراء العملاء</SectionTitle>
          {reviewsLoading ? (
            <ActivityIndicator color={C.lavender} style={{ marginTop: Spacing.sm }} />
          ) : reviews.length ? (
            reviews.map((review, index) => (
              <ReviewItem key={review.id || review._id || index} review={review} />
            ))
          ) : (
            <View style={styles.emptyReviews}>
              <Text style={styles.mutedText}>لا توجد تقييمات بعد. كن أول من يشارك تجربته.</Text>
            </View>
          )}
        </View>
        </View>
      </ScrollView>

      {/* ===== زرار الرجوع في الركن (شكل أسود منحني ودايرة ليموني، زي التصميم) ===== */}
      <CornerBackButton />

      {/* ===== زرار الحجز: كبسولة ليموني عريضة فيها السعر ===== */}
      <TouchableOpacity
        style={[styles.bookButton, { bottom: bookingBarBottom }]}
        activeOpacity={0.88}
        onPress={() => navigation.navigate("CreateBooking", { stylist: stylistProfile })}
        accessibilityRole="button"
        accessibilityLabel={`احجز موعد، ${price} جنيه في الساعة`}
      >
        <View style={styles.bookLabelRow}>
          <Ionicons name="calendar-outline" size={19} color={C.onLime} />
          <Text style={styles.bookLabel}>احجز موعد</Text>
        </View>
        {/* السعر في كبسولة سودا صغيرة جوه الزرار */}
        <View style={styles.pricePill}>
          <Text style={styles.priceValue}>{price}</Text>
          <Text style={styles.priceUnit}>ج.م / ساعة</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.card }, // الصفحة بيضا زي التصميم
  centered: { justifyContent: "center", alignItems: "center", padding: Spacing.xl, gap: Spacing.md },

  // الصورة اللي فوق بعرض الشاشة
  heroPhoto: { width: "100%", backgroundColor: C.lavenderSoft },

  // الورقة البيضا اللي راكبة على الصورة
  sheet: {
    marginTop: -SHEET_OVERLAP,
    backgroundColor: C.card,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingTop: Spacing.xl,
  },
  nameRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  sheetTitle: { ...Type.display, fontSize: 26, lineHeight: 38, color: C.text, textAlign: "right", flexShrink: 1 },
  sheetLocation: { paddingHorizontal: Spacing.lg, marginTop: Spacing.xs },
  identityRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
  },
  locationRow: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.xs },
  locationText: { ...Type.caption, color: C.textMuted },

  // كبسولة "موثّق" في ركن الصورة اللي تحت (فوق الورقة البيضا، بعيد عن الوش)
  photoBadge: {
    position: "absolute",
    left: Spacing.lg,
    bottom: SHEET_OVERLAP + Spacing.md,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: C.lavender,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
  },
  photoBadgeText: { ...Type.label, color: C.card },

  // الإحصائيات
  statsRow: {
    flexDirection: "row-reverse",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
  },
  statTile: {
    flex: 1,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    alignItems: "flex-end",
  },
  statValueRow: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.xs },
  statValue: { fontFamily: Fonts.bold, fontSize: 24, lineHeight: 34, color: C.text },
  statLabel: { ...Type.caption, color: C.textMuted },

  // الأقسام
  section: { paddingHorizontal: Spacing.lg, marginTop: Spacing.xl },
  sectionTitle: { ...Type.title, fontSize: 19, color: C.text, textAlign: "right", marginBottom: Spacing.md },
  bodyText: { ...Type.body, color: C.textMuted, textAlign: "right" },
  mutedText: { ...Type.body, color: C.textMuted, textAlign: "center" },
  emptyTitle: { ...Type.title, color: C.text, textAlign: "center" },
  chipsRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: Spacing.sm },

  portfolioRow: { flexDirection: "row-reverse", gap: Spacing.md },
  portfolioImage: { width: 160, height: 210, borderRadius: Radius.lg, backgroundColor: C.background },

  // التقييمات: كل تقييم في مربع رمادي فاتح
  review: {
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  reviewTop: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.md },
  reviewAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  reviewAvatarText: { ...Type.subtitle, color: C.lavenderText },
  reviewMeta: { flex: 1, alignItems: "flex-end" },
  reviewAuthor: { ...Type.label, color: C.text },
  reviewDate: { ...Type.caption, color: C.textMuted },
  reviewComment: { ...Type.body, color: C.textMuted, textAlign: "right" },
  emptyReviews: { backgroundColor: C.background, borderRadius: Radius.lg, padding: Spacing.lg },

  // زرار الحجز العريض
  bookButton: {
    position: "absolute",
    left: Spacing.lg,
    right: Spacing.lg,
    height: 60,
    borderRadius: Radius.pill,
    backgroundColor: C.lime,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingRight: Spacing.xl,
    paddingLeft: Spacing.sm,
  },
  bookLabelRow: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.sm },
  bookLabel: { ...Type.subtitle, fontSize: 16, color: C.onLime },
  pricePill: {
    flexDirection: "row-reverse",
    alignItems: "baseline",
    gap: Spacing.xs,
    backgroundColor: C.ink,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  priceValue: { ...Type.subtitle, color: C.lime },
  priceUnit: { ...Type.caption, color: C.textOnInkMuted },
});
