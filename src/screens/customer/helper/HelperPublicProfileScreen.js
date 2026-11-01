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
import { useFocusEffect } from "@react-navigation/native";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { getStylistById } from "../../../api/stylists";
import { getPublicStylistReviews } from "../../../api/reviews";
import {
  calculateRatingSummary,
  formatAverageRating,
  getRatingStarName,
  getReviewAuthorName,
  getReviewComment,
  getReviewDate,
  getReviewList,
} from "../../../utils/reviewUtils";

// باليتة الفخامة الهادئة لعلامة مُرافق
const LUXURY_PALETTE = {
  primary: "#7C313D",        // Burgundy ملكي
  primaryLight: "#FAF3F5",
  gold: "#9E7844",           // برونزي ذهبي
  goldLight: "#FAF6F0",
  bg: "#FAF8FC",
  card: "#FFFFFF",
  text: "#1F1A1B",
  subText: "#6B6264",
  border: "#ECE5DE",
  star: "#D4A359",
};

// استخراج المعرّف كنص صريح لتفادي خطأ [object Object]
const extractSafeId = (val) => {
  if (!val) return null;
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    return val._id || val.id || val.userId || null;
  }
  return String(val);
};

export default function HelperProfileScreen({ route, navigation }) {
  const passedHelper = route?.params?.helper;
  const rawId = passedHelper?.id || passedHelper?._id || route?.params?.id;
  const stylistId = extractSafeId(rawId);

  const [stylistProfile, setStylistProfile] = useState(passedHelper || null);
  const [loading, setLoading] = useState(!passedHelper && Boolean(stylistId));
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(Boolean(stylistId));

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const loadFullProfile = async () => {
        if (!stylistId) {
          setLoading(false);
          setReviewsLoading(false);
          return;
        }
        setLoading(true);
        setReviewsLoading(true);
        try {
          setReviews([]);
          let profile = passedHelper || null;
          try {
            const response = await getStylistById(stylistId);
            profile = response?.data?.data || response?.data || profile;
          } catch (error) {
            console.log("خطأ في جلب بيانات المرافق العامة:", error?.response?.data || error.message);
          }

          if (profile && active) {
            setStylistProfile(profile);
            const reviewIds = [
              profile?.userId,
              profile?.user?._id,
              profile?.user?.id,
              profile?._id,
              profile?.id,
              stylistId,
            ]
              .map((value) =>
                typeof value === "object" ? value?._id || value?.id : value
              )
              .filter((value, index, values) => value && values.indexOf(value) === index);

            for (const revieweeId of reviewIds) {
              try {
                const reviewsResponse = await getPublicStylistReviews(revieweeId, {
                  page: 1,
                  limit: 100,
                });
                const reviewList = getReviewList(reviewsResponse);
                if (reviewList.length) {
                  if (active) setReviews(reviewList);
                  break;
                }
              } catch (error) {
                console.log(
                  "خطأ في جلب تقييمات خبير المظهر:",
                  error?.response?.data || error.message
                );
              }
            }
          }
        } finally {
          if (active) {
            setLoading(false);
            setReviewsLoading(false);
          }
        }
      };

      loadFullProfile();
      return () => {
        active = false;
      };
    }, [passedHelper, stylistId])
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={LUXURY_PALETTE.primary} />
        <Text style={styles.loadingText}>جاري استرجاع ملف خبير المظهر...</Text>
      </SafeAreaView>
    );
  }

  if (!stylistProfile) {
    return (
      <SafeAreaView style={[styles.container, styles.centered]}>
        <View style={styles.emptyIconCircle}>
          <Ionicons name="alert-circle-outline" size={34} color={LUXURY_PALETTE.primary} />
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
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.7}>
            <Ionicons name="arrow-forward" size={22} color="#FFFFFF" />
          </TouchableOpacity>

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
              <Ionicons name="shield-checkmark" size={14} color="#FFFFFF" />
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
              <Ionicons name="location-outline" size={14} color="#DFCEB4" />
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
                  color={LUXURY_PALETTE.star}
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
            <Ionicons name="checkmark-done-circle-outline" size={21} color={LUXURY_PALETTE.primary} />
            <Text style={styles.statValue}>{stylistProfile.completedSessions ?? stylistProfile.completedOrdersCount ?? 0}</Text>
            <Text style={styles.statLabel}>جلسة مكتملة</Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statCard}>
            <Ionicons name="ribbon-outline" size={21} color={LUXURY_PALETTE.gold} />
            <Text style={styles.statValue}>{stylistProfile.experienceYears ?? 2}+ أعوام</Text>
            <Text style={styles.statLabel}>سنوات الخبرة</Text>
          </View>
        </View>

        {/* النبذة الشخصية (Bio) */}
        {stylistProfile.bio ? (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="person-outline" size={17} color={LUXURY_PALETTE.gold} />
              <Text style={styles.cardTitle}>عن خبير المظهر</Text>
            </View>
            <Text style={styles.bioText}>{stylistProfile.bio}</Text>
          </View>
        ) : null}

        {/* الخدمات المتخصصة */}
        {stylistProfile.services?.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="sparkles-outline" size={17} color={LUXURY_PALETTE.gold} />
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
              <Ionicons name="globe-outline" size={17} color={LUXURY_PALETTE.gold} />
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
              <Ionicons name="images-outline" size={17} color={LUXURY_PALETTE.gold} />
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
            <Ionicons name="chatbubbles-outline" size={17} color={LUXURY_PALETTE.gold} />
            <Text style={styles.cardTitle}>تجارب وتقييمات العملاء</Text>
          </View>
          {reviewsLoading ? (
            <ActivityIndicator size="small" color={LUXURY_PALETTE.primary} style={{ marginTop: 10 }} />
          ) : reviews.length ? (
            reviews.map((review, index) => (
              <View key={review.id || review._id || index} style={styles.reviewItem}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewAuthor}>
                    {getReviewAuthorName(review)}
                  </Text>
                  <View style={styles.reviewRatingBadge}>
                    <Ionicons name="star" size={13} color={LUXURY_PALETTE.star} />
                    <Text style={styles.reviewRatingText}>
                      {Number(review.rating).toFixed(1)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.reviewDate}>
                  {getReviewDate(review)
                    ? new Date(getReviewDate(review)).toLocaleDateString("ar-EG", {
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
          <MaterialCommunityIcons name="calendar-check" size={19} color="#FFFFFF" />
          <Text style={styles.bookBtnText}>طلب حجز موعد مباشر</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: LUXURY_PALETTE.bg },
  scrollContent: { paddingBottom: 110 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 10 },
  loadingText: { color: LUXURY_PALETTE.subText, fontSize: 13.5, fontWeight: "600" },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FAF7F4",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: LUXURY_PALETTE.border,
  },
  notFoundText: { fontSize: 15.5, color: LUXURY_PALETTE.text, fontWeight: "800", textAlign: "center" },
  backButtonSimple: {
    marginTop: 8,
    backgroundColor: LUXURY_PALETTE.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 14,
  },
  backButtonSimpleText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },

  header: {
    backgroundColor: LUXURY_PALETTE.primary,
    paddingTop: Platform.OS === "android" ? 38 : 16,
    paddingBottom: 32,
    alignItems: "center",
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    position: "relative",
    elevation: 4,
    shadowColor: LUXURY_PALETTE.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
  backBtn: {
    position: "absolute",
    top: Platform.OS === "android" ? 36 : 14,
    right: 20,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarWrapper: {
    position: "relative",
    marginBottom: 12,
  },
  avatar: {
    width: 102,
    height: 102,
    borderRadius: 51,
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  verifiedBadgeIcon: {
    position: "absolute",
    bottom: 2,
    right: 4,
    backgroundColor: LUXURY_PALETTE.gold,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  name: { fontSize: 21, fontWeight: "900", color: "#FFFFFF" },
  specialtyBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  specialtyText: { color: "#FAF6F0", fontSize: 12, fontWeight: "700" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
  locationText: { color: "#EADCD4", fontSize: 12, fontWeight: "600" },

  statsContainer: {
    flexDirection: "row-reverse",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: LUXURY_PALETTE.card,
    marginHorizontal: 18,
    marginTop: -20,
    borderRadius: 20,
    paddingVertical: 14,
    borderWidth: 1.2,
    borderColor: LUXURY_PALETTE.border,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  statCard: { alignItems: "center", flex: 1 },
  averageStars: { flexDirection: "row", gap: 2 },
  statValue: { fontSize: 16.5, fontWeight: "900", color: LUXURY_PALETTE.text, marginTop: 4 },
  statLabel: { color: LUXURY_PALETTE.subText, fontSize: 11, marginTop: 2, fontWeight: "600" },
  statDivider: { width: 1, height: 28, backgroundColor: "#ECE5DE" },

  card: {
    backgroundColor: LUXURY_PALETTE.card,
    marginHorizontal: 18,
    marginTop: 14,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.2,
    borderColor: LUXURY_PALETTE.border,
  },
  cardHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 14.5, fontWeight: "800", color: LUXURY_PALETTE.text },
  bioText: { color: LUXURY_PALETTE.subText, lineHeight: 22, fontSize: 13, textAlign: "right" },
  tagsContainer: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  tag: {
    backgroundColor: LUXURY_PALETTE.goldLight,
    borderWidth: 1,
    borderColor: "#EFE8DE",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
  },
  tagText: { color: LUXURY_PALETTE.gold, fontWeight: "700", fontSize: 12 },
  langTag: { backgroundColor: LUXURY_PALETTE.primaryLight, borderColor: "#EADCD4" },
  langTagText: { color: LUXURY_PALETTE.primary },

  reviewItem: { borderTopWidth: 1, borderTopColor: "#F4EFEA", paddingTop: 12, marginTop: 12 },
  reviewHeader: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  reviewAuthor: { color: LUXURY_PALETTE.text, fontSize: 13, fontWeight: "800" },
  reviewDate: { color: LUXURY_PALETTE.subText, fontSize: 11, textAlign: "right", marginTop: 3 },
  reviewRatingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: LUXURY_PALETTE.goldLight,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reviewRatingText: { color: LUXURY_PALETTE.text, fontSize: 11, fontWeight: "800" },
  reviewComment: { color: LUXURY_PALETTE.subText, fontSize: 12.5, lineHeight: 19, textAlign: "right", marginTop: 6 },
  reviewTags: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginTop: 8 },
  reviewTag: {
    color: LUXURY_PALETTE.primary,
    backgroundColor: LUXURY_PALETTE.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 10.5,
    fontWeight: "700",
  },
  emptyReviews: { color: LUXURY_PALETTE.subText, fontSize: 12.5, textAlign: "right", lineHeight: 18 },

  portfolioScroll: { flexDirection: "row", marginTop: 4 },
  portfolioImage: {
    width: 120,
    height: 160,
    borderRadius: 16,
    marginLeft: 10,
    backgroundColor: "#F4EFEA",
  },

  /* الشريط السفلي للحجز */
  bookingBottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: LUXURY_PALETTE.border,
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
  },
  priceContainer: { alignItems: "flex-end" },
  priceLabel: { fontSize: 11, color: LUXURY_PALETTE.subText, fontWeight: "600" },
  priceNumberRow: { flexDirection: "row-reverse", alignItems: "baseline", gap: 4, marginTop: 2 },
  priceValue: { fontSize: 20, fontWeight: "900", color: LUXURY_PALETTE.primary },
  currency: { fontSize: 11.5, fontWeight: "700", color: LUXURY_PALETTE.primary },
  bookBtn: {
    backgroundColor: LUXURY_PALETTE.primary,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 16,
    elevation: 2,
    shadowColor: LUXURY_PALETTE.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  bookBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13.5 },
});