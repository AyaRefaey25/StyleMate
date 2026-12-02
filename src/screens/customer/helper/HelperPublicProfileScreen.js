import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,

  ActivityIndicator,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import useStylistProfile from "../../../hooks/useStylistProfile";
import HelperPublicProfileNewDesign from "./HelperPublicProfileNewDesign";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import {
  calculateRatingSummary,
  formatAverageRating,
  getRatingStarName,
  getReviewAuthorName,
  getReviewComment,
  getReviewDate,
} from "../../../utils/reviewUtils";
import { DATE_LOCALE } from "../../../utils/locale";
import BackButton from "../../../components/shared/BackButton";
import { AppColors, TrialColors } from "../../../styles/colors";

// ===== تجربة الهوية الجديدة (الليموني والبنفسجي) =====
// true: الشاشة بالليموني | false: الشاشة بالنبيتي زي ما كانت بالظبط (عشان نقارن)
const TRY_NEW_COLORS = false;

// كل لون هنا ليه "دور" (الهيدر، الزرار الأساسي، الكلام على الزرار...)، مش اسم لون.
// ده مهم: الليموني فاتح، فالكلام عليه لازم يبقى أسود، بعكس النبيتي اللي الكلام عليه أبيض.
const BURGUNDY_LOOK = {
  bg: AppColors.backgroundLavender,
  card: AppColors.white,
  text: AppColors.text,
  subText: AppColors.textMuted,
  border: AppColors.border,
  headerBg: AppColors.primary, // خلفية الهيدر
  onHeader: AppColors.white, // الاسم على الهيدر
  onHeaderMuted: AppColors.cream, // التخصص على الهيدر
  onHeaderSubtle: AppColors.border, // الموقع على الهيدر
  headerIcon: AppColors.gold, // أيقونة الموقع
  action: AppColors.primary, // الزرار الأساسي (طلب حجز)
  onAction: AppColors.white, // الكلام على الزرار الأساسي
  accent: AppColors.goldDark, // أيقونات عناوين الكروت
  statIcon: AppColors.primary, // أيقونة الجلسات المكتملة
  badge: AppColors.goldDark, // علامة التوثيق على الصورة
  tagBg: AppColors.cream, // خلفية تاجات الخدمات
  tagText: AppColors.goldDark,
  chipBg: AppColors.primaryLight, // خلفية تاجات اللغات والتقييم
  chipText: AppColors.primary,
  price: AppColors.primary,
  star: "#D4A359",
  bottomBarBg: AppColors.white, // الشريط اللي تحت
  onBottomBar: AppColors.primary, // السعر في الشريط
  onBottomBarMuted: AppColors.textMuted,
};

const LIME_LOOK = {
  bg: TrialColors.background,
  card: TrialColors.card,
  text: TrialColors.text,
  subText: TrialColors.textMuted,
  border: TrialColors.border,
  headerBg: TrialColors.ink,
  onHeader: AppColors.white,
  onHeaderMuted: TrialColors.lime,
  onHeaderSubtle: TrialColors.textOnInkMuted,
  headerIcon: TrialColors.lime,
  action: TrialColors.lime,
  onAction: TrialColors.onLime,
  accent: TrialColors.lavender,
  statIcon: TrialColors.lavender,
  badge: TrialColors.lavender,
  tagBg: TrialColors.lavenderSoft,
  tagText: TrialColors.lavenderText,
  chipBg: TrialColors.limeSoft,
  chipText: TrialColors.text,
  price: TrialColors.text,
  star: TrialColors.star,
  bottomBarBg: TrialColors.ink, // في الليموني الشريط اللي تحت بقى كبسولة سودا عايمة
  onBottomBar: AppColors.white,
  onBottomBarMuted: TrialColors.textOnInkMuted,
};

const T = TRY_NEW_COLORS ? LIME_LOOK : BURGUNDY_LOOK;

// الشكل القديم (النبيتي). التصميم الجديد في HelperPublicProfileNewDesign.js
function ClassicProfileScreen({ route, navigation }) {
  const { stylistProfile, loading, reviews, reviewsLoading } = useStylistProfile(route);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={T.accent} />
        <Text style={styles.loadingText}>جاري استرجاع ملف خبير المظهر...</Text>
      </SafeAreaView>
    );
  }

  if (!stylistProfile) {
    return (
      <SafeAreaView style={[styles.container, styles.centered]}>
        <View style={styles.emptyIconCircle}>
          <Ionicons name="alert-circle-outline" size={34} color={T.accent} />
        </View>
        <Text style={styles.notFoundText}>تعذر العثور على بيانات هذا الخبير</Text>
        <TouchableOpacity style={styles.backButtonSimple} onPress={() => navigation.goBack()} activeOpacity={0.85}>
          <Text style={styles.backButtonSimpleText}>العودة للبحث</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isShopper = stylistProfile.specialty === "personal_shopper";
  const ratingSummary = calculateRatingSummary(reviews);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Header Hero Area */}
        <View style={styles.header}>
          <BackButton variant={TRY_NEW_COLORS ? "lime" : "onDark"} style={styles.backBtn} />

          <View style={styles.avatarWrapper}>
            <Image
              source={{
                uri:
                  stylistProfile.profileImage ||
                  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300",
              }}
              style={styles.avatar}
            />
            <View style={styles.verifiedBadgeIcon}>
              <Ionicons name="shield-checkmark" size={14} color={AppColors.white} />
            </View>
          </View>

          <Text style={styles.name}>{stylistProfile.name || "خبير مظهر معتمد"}</Text>

          <View style={styles.specialtyBadge}>
            <Text style={styles.specialtyText}>
              {isShopper ? "مرافق تسوق شخصي (Personal Shopper)" : "مستشار وخبير مظهر (Fashion Stylist)"}
            </Text>
          </View>

          {/* الموقع الجغرافي */}
          {(stylistProfile.governorate || stylistProfile.city) && (
            <View style={styles.locationRow}>
              <Text style={styles.locationText}>
                {stylistProfile.city ? `${stylistProfile.city}، ` : ""}
                {stylistProfile.governorate || "مصر"}
              </Text>
              <Ionicons name="location-outline" size={14} color={T.headerIcon} />
            </View>
          )}
        </View>

        {/* Stats Row (التقييم، الجلسات، سنوات الخبرة) */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <View style={styles.averageStars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Ionicons
                  key={star}
                  name={getRatingStarName(ratingSummary.averageRating, star)}
                  size={13}
                  color={T.star}
                />
              ))}
            </View>
            <Text style={styles.statValue}>
              {formatAverageRating(ratingSummary.averageRating)}
            </Text>
            <Text style={styles.statLabel}>({ratingSummary.totalReviews} تقييم)</Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statCard}>
            <Ionicons name="checkmark-done-circle-outline" size={21} color={T.statIcon} />
            <Text style={styles.statValue}>{stylistProfile.completedSessions ?? stylistProfile.completedOrdersCount ?? 0}</Text>
            <Text style={styles.statLabel}>جلسة مكتملة</Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statCard}>
            <Ionicons name="ribbon-outline" size={21} color={T.accent} />
            <Text style={styles.statValue}>{stylistProfile.experienceYears ?? 2}+ أعوام</Text>
            <Text style={styles.statLabel}>سنوات الخبرة</Text>
          </View>
        </View>

        {/* النبذة الشخصية (Bio) */}
        {stylistProfile.bio ? (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="person-outline" size={17} color={T.accent} />
              <Text style={styles.cardTitle}>عن خبير المظهر</Text>
            </View>
            <Text style={styles.bioText}>{stylistProfile.bio}</Text>
          </View>
        ) : null}

        {/* الخدمات المتخصصة */}
        {stylistProfile.services?.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="sparkles-outline" size={17} color={T.accent} />
              <Text style={styles.cardTitle}>الخدمات المتخصصة</Text>
            </View>
            <View style={styles.tagsContainer}>
              {stylistProfile.services.map((service, index) => (
                <View key={index} style={styles.tag}>
                  <Text style={styles.tagText}>{service}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* اللغات */}
        {stylistProfile.languages?.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="globe-outline" size={17} color={T.accent} />
              <Text style={styles.cardTitle}>اللغات المتقنة</Text>
            </View>
            <View style={styles.tagsContainer}>
              {stylistProfile.languages.map((lang, index) => (
                <View key={index} style={[styles.tag, styles.langTag]}>
                  <Text style={[styles.tagText, styles.langTagText]}>{lang}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* معرض التنسيقات (Portfolio) */}
        {stylistProfile.portfolio?.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="images-outline" size={17} color={T.accent} />
              <Text style={styles.cardTitle}>معرض التنسيقات والأعمال السابقة</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.portfolioScroll}>
              {stylistProfile.portfolio.map((imgUrl, index) => (
                <Image key={index} source={{ uri: imgUrl }} style={styles.portfolioImage} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* تقييمات وتجارب العملاء */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="chatbubbles-outline" size={17} color={T.accent} />
            <Text style={styles.cardTitle}>تجارب وتقييمات العملاء</Text>
          </View>
          {reviewsLoading ? (
            <ActivityIndicator size="small" color={T.accent} style={{ marginTop: 10 }} />
          ) : reviews.length ? (
            reviews.map((review, index) => (
              <View key={review.id || review._id || index} style={styles.reviewItem}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewAuthor}>
                    {getReviewAuthorName(review)}
                  </Text>
                  <View style={styles.reviewRatingBadge}>
                    <Ionicons name="star" size={13} color={T.star} />
                    <Text style={styles.reviewRatingText}>
                      {Number(review.rating).toFixed(1)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.reviewDate}>
                  {getReviewDate(review)
                    ? new Date(getReviewDate(review)).toLocaleDateString(DATE_LOCALE, {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                    : ""}
                </Text>
                {!!getReviewComment(review) && (
                  <Text style={styles.reviewComment}>
                    {getReviewComment(review)}
                  </Text>
                )}
                {!!review.tags?.length && (
                  <View style={styles.reviewTags}>
                    {review.tags.map((tag) => (
                      <Text key={tag} style={styles.reviewTag}>{tag}</Text>
                    ))}
                  </View>
                )}
              </View>
            ))
          ) : (
            <Text style={styles.emptyReviews}>لا توجد تقييمات منشورة بعد، كن أول من يشارك تجربته مع هذا الخبير.</Text>
          )}
        </View>
      </ScrollView>

      {/* الشريط السفلي الثابت للحجز المباشر */}
      <View style={styles.bookingBottomBar}>
        <View style={styles.priceContainer}>
          <Text style={styles.priceLabel}>أتعاب الجلسة بالساعة</Text>
          <View style={styles.priceNumberRow}>
            <Text style={styles.currency}>ج.م</Text>
            <Text style={styles.priceValue}>{stylistProfile.hourlyPrice || 150}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.bookBtn}
          activeOpacity={0.88}
          onPress={() => {
            navigation.navigate("CreateBooking", { stylist: stylistProfile });
          }}
        >
          <MaterialCommunityIcons name="calendar-check" size={19} color={T.onAction} />
          <Text style={styles.bookBtnText}>طلب حجز موعد مباشر</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// في الليموني: الشريط اللي تحت بيبقى كبسولة سودا عايمة فوق الشاشة (زي شريط التنقل في التصميم)
const FLOATING_BAR = {
  bottom: 14,
  left: 14,
  right: 14,
  borderRadius: 30,
  borderTopWidth: 0,
  paddingTop: 10,
  paddingBottom: 10,
  paddingHorizontal: 18,
  shadowOpacity: 0.25,
  shadowRadius: 12,
  elevation: 10,
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  scrollContent: { paddingBottom: 110 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 10 },
  loadingText: { color: T.subText, fontSize: 13.5, fontWeight: "600" },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AppColors.surfaceSoft,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: T.border,
  },
  notFoundText: { fontSize: 15.5, color: T.text, fontWeight: "800", textAlign: "center" },
  backButtonSimple: {
    marginTop: 8,
    backgroundColor: T.action,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 14,
  },
  backButtonSimpleText: { color: T.onAction, fontWeight: "800", fontSize: 13 },

  header: {
    backgroundColor: T.headerBg,
    paddingTop: Platform.OS === "android" ? 38 : 16,
    paddingBottom: 32,
    alignItems: "center",
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    position: "relative",
    elevation: 4,
    shadowColor: T.headerBg,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
  backBtn: { position: "absolute", top: Platform.OS === "android" ? 36 : 14, right: 20 },
  avatarWrapper: {
    position: "relative",
    marginBottom: 12,
  },
  avatar: {
    width: 102,
    height: 102,
    borderRadius: 51,
    borderWidth: 3,
    borderColor: AppColors.white,
  },
  verifiedBadgeIcon: {
    position: "absolute",
    bottom: 2,
    right: 4,
    backgroundColor: T.badge,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: AppColors.white,
  },
  name: { fontSize: 21, fontWeight: "900", color: T.onHeader },
  specialtyBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  specialtyText: { color: T.onHeaderMuted, fontSize: 12, fontWeight: "700" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
  locationText: { color: T.onHeaderSubtle, fontSize: 12, fontWeight: "600" },

  statsContainer: {
    flexDirection: "row-reverse",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: T.card,
    marginHorizontal: 18,
    marginTop: -20,
    borderRadius: 20,
    paddingVertical: 14,
    borderWidth: 1.2,
    borderColor: T.border,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  statCard: { alignItems: "center", flex: 1 },
  averageStars: { flexDirection: "row", gap: 2 },
  statValue: { fontSize: 16.5, fontWeight: "900", color: T.text, marginTop: 4 },
  statLabel: { color: T.subText, fontSize: 11, marginTop: 2, fontWeight: "600" },
  statDivider: { width: 1, height: 28, backgroundColor: T.border },

  card: {
    backgroundColor: T.card,
    marginHorizontal: 18,
    marginTop: 14,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.2,
    borderColor: T.border,
  },
  cardHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 14.5, fontWeight: "800", color: T.text },
  bioText: { color: T.subText, lineHeight: 22, fontSize: 13, textAlign: "right" },
  tagsContainer: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  tag: {
    backgroundColor: T.tagBg,
    borderWidth: 1,
    borderColor: T.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
  },
  tagText: { color: T.tagText, fontWeight: "700", fontSize: 12 },
  langTag: { backgroundColor: T.chipBg, borderColor: T.border },
  langTagText: { color: T.chipText },

  reviewItem: { borderTopWidth: 1, borderTopColor: T.border, paddingTop: 12, marginTop: 12 },
  reviewHeader: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  reviewAuthor: { color: T.text, fontSize: 13, fontWeight: "800" },
  reviewDate: { color: T.subText, fontSize: 11, textAlign: "right", marginTop: 3 },
  reviewRatingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: T.chipBg,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reviewRatingText: { color: T.text, fontSize: 11, fontWeight: "800" },
  reviewComment: { color: T.subText, fontSize: 12.5, lineHeight: 19, textAlign: "right", marginTop: 6 },
  reviewTags: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginTop: 8 },
  reviewTag: {
    color: T.chipText,
    backgroundColor: T.chipBg,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 10.5,
    fontWeight: "700",
  },
  emptyReviews: { color: T.subText, fontSize: 12.5, textAlign: "right", lineHeight: 18 },

  portfolioScroll: { flexDirection: "row", marginTop: 4 },
  portfolioImage: {
    width: 120,
    height: 160,
    borderRadius: 16,
    marginLeft: 10,
    backgroundColor: AppColors.cream,
  },

  /* الشريط السفلي للحجز */
  bookingBottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: T.bottomBarBg,
    borderTopWidth: 1,
    borderTopColor: T.border,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 28 : 14,
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    ...(TRY_NEW_COLORS ? FLOATING_BAR : {}),
  },
  priceContainer: { alignItems: "flex-end" },
  priceLabel: { fontSize: 11, color: T.onBottomBarMuted, fontWeight: "600" },
  priceNumberRow: { flexDirection: "row-reverse", alignItems: "baseline", gap: 4, marginTop: 2 },
  priceValue: { fontSize: 20, fontWeight: "900", color: T.onBottomBar },
  currency: { fontSize: 11.5, fontWeight: "700", color: T.onBottomBar },
  bookBtn: {
    backgroundColor: T.action,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: TRY_NEW_COLORS ? 30 : 16,
    elevation: 2,
    shadowColor: T.action,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  bookBtnText: { color: T.onAction, fontWeight: "800", fontSize: 13.5 },
});

// ===== تجربة التصميم الجديد =====
// true: التصميم الجديد (ليموني + خط IBM Plex + القواعد الجديدة) | false: الشكل القديم بالنبيتي
const USE_NEW_DESIGN = true;

export default function HelperPublicProfileScreen(props) {
  return USE_NEW_DESIGN ? <HelperPublicProfileNewDesign {...props} /> : <ClassicProfileScreen {...props} />;
}
