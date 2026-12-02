import React, { useContext, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import useFocusRefresh from "../../hooks/useFocusRefresh";
import { Ionicons } from "@expo/vector-icons";

import { AuthContext } from "../../context/AuthContext";
import { getMyStylistProfile } from "../../api/stylists";
import { getStylistReviews } from "../../api/reviews";
import {
  calculateRatingSummary,
  formatAverageRating,
  getRatingStarName,
  getReviewAuthorName,
  getReviewComment,
  getReviewDate,
  getReviewList,
} from "../../utils/reviewUtils";
import { DATE_LOCALE } from "../../utils/locale";
import { AppColors } from "../../styles/colors";

const getClientCount = (profile) => {
  const countFields = [
    profile?.totalClients,
    profile?.clientsCount,
    profile?.uniqueClients,
    profile?.clientsServed,
    profile?.clientCount,
    profile?.stats?.totalClients,
    profile?.stats?.clientsCount,
    profile?.stats?.uniqueClients,
    profile?.stats?.clientsServed,
    profile?.statistics?.totalClients,
    profile?.statistics?.clientsCount,
    profile?.statistics?.uniqueClients,
    profile?.statistics?.clientsServed,
  ];

  return countFields
    .map((value) => (value === null || value === undefined || value === "" ? NaN : Number(value)))
    .find((count) => Number.isFinite(count) && count >= 0);
};

export default function HelperProfileScreen({ navigation }) {
  const { user, refreshUserProfile } = useContext(AuthContext);

  const [stylistProfile, setStylistProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviews, setReviews] = useState([]);

  useFocusRefresh(() => {
      let isMounted = true;

      const loadData = async () => {
        setReviewsLoading(true);
        try {
          if (refreshUserProfile) {
            await refreshUserProfile();
          }
          const res = await getMyStylistProfile();
          const profile = res?.data?.data || res?.data || res;
          if (isMounted && profile) {
            setStylistProfile(profile);
            setReviews([]);
            const reviewIds = [
              user?._id,
              user?.id,
              profile?.userId,
              profile?.user?._id,
              profile?.user?.id,
              profile?._id,
              profile?.id,
            ]
              .map((value) =>
                typeof value === "object" ? value?._id || value?.id : value
              )
              .filter((value, index, values) => value && values.indexOf(value) === index);

            for (const stylistId of reviewIds) {
              try {
                const reviewsResponse = await getStylistReviews(stylistId, {
                  page: 1,
                  limit: 100,
                });
                const reviewList = getReviewList(reviewsResponse);
                if (reviewList.length) {
                  if (isMounted) setReviews(reviewList);
                  break;
                }
              } catch (error) {
                console.log(
                  "Error loading provider reviews:",
                  error?.response?.data || error.message
                );
              }
            }
          }
        } catch (error) {
          if (isMounted) {
            setStylistProfile(null);
            console.log("Error loading provider profile:", error?.response?.data || error.message);
          }
        } finally {
          if (isMounted) {
            setLoading(false);
            setReviewsLoading(false);
          }
        }
      };

      loadData();

      return () => {
        isMounted = false;
      };
  }, [refreshUserProfile, user?._id, user?.id]);

  const verificationStatus =
    user?.verification?.status ||
    user?.verificationStatus ||
    (user?.kycSubmitted ? "pending" : "unverified");
  const ratingSummary = calculateRatingSummary(reviews);
  const clientCount = getClientCount(stylistProfile);

  const renderVerificationBanner = () => {
    if (verificationStatus === "verified" || verificationStatus === "approved") {
      return (
        <View style={[styles.bannerBox, styles.verifiedBox]}>
          <Ionicons name="checkmark-circle" size={22} color={AppColors.primary} />
          <Text style={[styles.bannerText, styles.verifiedText]}>
            حسابك موثق ومعتمد رسمياً ✔
          </Text>
        </View>
      );
    }

    if (verificationStatus === "pending") {
      return (
        <TouchableOpacity
          style={[styles.bannerBox, styles.pendingBox]}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("VerificationPending", { fromProfile: true })}
        >
          <Ionicons name="time-outline" size={22} color={AppColors.primary} />
          <Text style={[styles.bannerText, styles.pendingText]}>
            مستنداتك قيد المراجعة والتدقيق... ⏳
          </Text>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        style={[styles.bannerBox, styles.unverifiedBox]}
        activeOpacity={0.8}
        onPress={() => navigation.navigate("Verification", { fromProfile: true })}
      >
        <View style={styles.bannerIconCircle}>
          <Ionicons name="shield-outline" size={20} color={AppColors.primary} />
        </View>
        <View style={styles.bannerTextContainer}>
          <Text style={styles.verifyTitle}>توثيق الهوية والبيانات</Text>
          <Text style={styles.verifySubtitle}>
            ارفع مستنداتك لتوثيق حسابك والبدء في إرسال العروض للعملاء
          </Text>
        </View>
        <Ionicons name="chevron-back" size={18} color={AppColors.textSubtle} />
      </TouchableOpacity>
    );
  };

  // 2. بانر إكمال الملف التجاري
  const renderBusinessBanner = () => {
    if (loading || stylistProfile) return null;

    return (
      <TouchableOpacity
        style={[styles.bannerBox, styles.businessBox]}
        activeOpacity={0.8}
        onPress={() => navigation.navigate("EditProfile")}
      >
        <View style={[styles.bannerIconCircle, { backgroundColor: AppColors.primarySoft }]}>
          <Ionicons name="briefcase-outline" size={20} color={AppColors.primary} />
        </View>
        <View style={styles.bannerTextContainer}>
          <Text style={styles.verifyTitle}>
            الملف التجاري غير مكتمل
          </Text>
          <Text style={styles.verifySubtitle}>
            حدد تخصصك وسعر ساعتك ليتمكن العملاء من حجز جلسات معك
          </Text>
        </View>
        <View style={styles.actionBtn}>
          <Text style={styles.actionBtnText}>إعداد الآن</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const businessMenuItems = [
    { icon: "create-outline", label: " الملف الشخصي", screen: "EditProfile" },
    { icon: "calendar-outline", label: "الطلبات", screen: "Bookings" },
    { icon: "chatbubble-outline", label: "الرسائل ", screen: "ConversationsList" },
    { icon: "trophy-outline", label: "التقييمات", screen: "Achievements" },
    { icon: "notifications-outline", label: "الإشعارات ", screen: "Notifications" },
  ];

  const profileImageUrl = user?.profileImage || stylistProfile?.profileImage;

  return (
    <View style={styles.screenContainer}>
      {/* التدرج الطولي الناعم بألوان الهوية */}
      <View style={styles.gradientColumnsContainer} pointerEvents="none">
        <View style={[styles.gradientBar, { backgroundColor: AppColors.primaryBorderDeep }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.borderMauve }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.primaryLight }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.background }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.primaryLight }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.borderMauve }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.primaryBorderDeep }]} />
      </View>

      <View style={styles.topAura} pointerEvents="none" />
      <View style={styles.bottomAura} pointerEvents="none" />

      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          
          {/* الهيدر العلوي بصورة المستخدم الحقيقية أو الأيقونة في المنتصف */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.settingsBtn}
              activeOpacity={0.8}
              onPress={() => navigation.navigate("Settings")}
            >
              <Ionicons name="settings-outline" size={20} color={AppColors.white} />
            </TouchableOpacity>

            <View style={styles.avatarWrapper}>
              {profileImageUrl ? (
                <Image source={{ uri: profileImageUrl }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person" size={44} color={AppColors.primary} />
                </View>
              )}
            </View>

            <Text style={styles.name}>{stylistProfile?.name || user?.name || "مرافق مظهر"}</Text>
            <Text style={styles.job}>
              {stylistProfile?.specialty === "personal_shopper"
                ? "مرافق تسوق شخصي"
                : "ستايلست مظهر ومرافق"}
            </Text>
            <Text style={styles.email}>{user?.email || "user@example.com"}</Text>
          </View>

          {/* مساحة البانرات */}
          <View style={styles.bannersSection}>
            {renderVerificationBanner()}
            {renderBusinessBanner()}
          </View>

          {/* شريط الإحصائيات الزجاجي */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Ionicons name="calendar-outline" size={22} color={AppColors.primary} />
              <Text style={styles.statValue}>
                {stylistProfile?.completedSessions ?? stylistProfile?.completedOrdersCount ?? 0}
              </Text>
              <Text style={styles.statLabel}>الجلسات</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statCard}>
              <View style={styles.averageStars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Ionicons
                    key={star}
                    name={getRatingStarName(ratingSummary.averageRating, star)}
                    size={13}
                    color={AppColors.gold}
                  />
                ))}
              </View>
              <Text style={styles.statValue}>
                {formatAverageRating(ratingSummary.averageRating)}
              </Text>
              <Text style={styles.statLabel}>
                {ratingSummary.totalReviews} تقييم
              </Text>
            </View>

            {clientCount !== undefined && (
              <>
                <View style={styles.statDivider} />
                <View style={styles.statCard}>
                  <Ionicons name="people-outline" size={22} color={AppColors.primary} />
                  <Text style={styles.statValue}>{clientCount}</Text>
                  <Text style={styles.statLabel}>العملاء</Text>
                </View>
              </>
            )}
          </View>

          {/* آخر التقييمات */}
          <View style={styles.reviewsSection}>
            <Text style={styles.sectionHeaderTitle}>آخر تقييمات العملاء</Text>
            {reviewsLoading ? (
              <Text style={styles.emptyReviews}>جاري تحميل تقييمات العملاء...</Text>
            ) : reviews.length ? (
              reviews.map((review, index) => (
                <View key={review.id || review._id || index} style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewAuthor}>
                      {getReviewAuthorName(review, "عميل")}
                    </Text>
                    <View style={styles.reviewRatingBadge}>
                      <Ionicons name="star" size={13} color={AppColors.gold} />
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
                    <Text style={styles.reviewComment}>{getReviewComment(review)}</Text>
                  )}
                  {!!review.tags?.length && (
                    <Text style={styles.reviewTags}>{review.tags.join(" • ")}</Text>
                  )}
                </View>
              ))
            ) : (
              <View style={styles.emptyReviewsCard}>
                <Text style={styles.emptyReviews}>ستظهر تقييمات العملاء هنا بعد إتمام الجلسات بنجاح</Text>
              </View>
            )}
          </View>

          {/* إدارة العمل والخدمات */}
          <View style={styles.cardSection}>
            <Text style={styles.sectionHeaderTitle}>إدارة العمل والخدمات</Text>
            <View style={styles.card}>
              {businessMenuItems.map((item, index) => (
                <TouchableOpacity
                  key={item.label}
                  activeOpacity={0.7}
                  style={[
                    styles.menuItem,
                    index === businessMenuItems.length - 1 && styles.lastMenuItem,
                  ]}
                  onPress={() => navigation.navigate(item.screen)}
                >
                  <View style={styles.menuItemRight}>
                    <View style={styles.iconCircle}>
                      <Ionicons name={item.icon} size={18} color={AppColors.primary} />
                    </View>
                    <Text style={styles.menuText}>{item.label}</Text>
                  </View>
                  <Ionicons name="chevron-back" size={17} color={AppColors.placeholder} />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* النظام والإعدادات */}
          <View style={styles.cardSection}>
            <Text style={styles.sectionHeaderTitle}>النظام والتفضيلات</Text>
            <View style={styles.card}>
              <TouchableOpacity
                activeOpacity={0.7}
                style={[styles.menuItem, styles.lastMenuItem]}
                onPress={() => navigation.navigate("Settings")}
              >
                <View style={styles.menuItemRight}>
                  <View style={[styles.iconCircle, { backgroundColor: AppColors.primarySoft }]}>
                    <Ionicons name="settings-outline" size={18} color={AppColors.primary} />
                  </View>
                  <Text style={styles.menuText}>الإعدادات العامة</Text>
                </View>
                <Ionicons name="chevron-back" size={17} color={AppColors.placeholder} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ height: 30 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: AppColors.background,
    position: "relative",
    overflow: "hidden",
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },

  /* التدرج الطولي في الخلفية */
  gradientColumnsContainer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "stretch",
  },
  gradientBar: {
    width: "14.3%",
    height: "100%",
  },
  topAura: {
    position: "absolute",
    top: -80,
    alignSelf: "center",
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: AppColors.borderMauve,
    opacity: 0.5,
  },
  bottomAura: {
    position: "absolute",
    bottom: -60,
    alignSelf: "center",
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: AppColors.primaryBorderDeep,
    opacity: 0.6,
  },

  /* الهيدر العلوي */
  header: {
    backgroundColor: AppColors.primary,
    paddingTop: Platform.OS === "android" ? 36 : 20,
    paddingBottom: 28,
    alignItems: "center",
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 4,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    position: "relative",
  },
  settingsBtn: {
    position: "absolute",
    top: Platform.OS === "android" ? 34 : 16,
    right: 20,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
  },
  avatarWrapper: {
    width: 88,
    height: 88,
    borderRadius: 44,
    overflow: "hidden",
    backgroundColor: AppColors.background,
    borderWidth: 3,
    borderColor: AppColors.primaryBorder,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  avatarPlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: AppColors.primarySoft,
  },
  name: { fontSize: 20, fontWeight: "800", color: AppColors.white, marginBottom: 3 },
  job: { fontSize: 13, color: AppColors.gold, fontWeight: "700" },
  email: { fontSize: 11.5, color: "rgba(255, 255, 255, 0.75)", marginTop: 4 },

  /* مساحة البانرات */
  bannersSection: { paddingHorizontal: 16, paddingTop: 16 },
  bannerBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    padding: 14,
    borderRadius: 18,
    marginBottom: 10,
    borderWidth: 1.2,
  },
  unverifiedBox: { backgroundColor: "rgba(255, 255, 255, 0.92)", borderColor: AppColors.primaryBorder },
  pendingBox: { backgroundColor: AppColors.primaryLight, borderColor: AppColors.primaryBorder },
  verifiedBox: { backgroundColor: AppColors.primarySoft, borderColor: AppColors.primaryBorder },
  businessBox: { backgroundColor: AppColors.primaryLight, borderColor: AppColors.primaryBorder },
  bannerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AppColors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  bannerTextContainer: { flex: 1, marginHorizontal: 10, alignItems: "flex-end" },
  bannerText: { fontSize: 13, fontWeight: "700", marginRight: 8 },
  verifiedText: { color: AppColors.primary },
  pendingText: { color: AppColors.primary },
  verifyTitle: { fontSize: 13.5, fontWeight: "800", color: AppColors.text },
  verifySubtitle: { fontSize: 11.5, color: AppColors.textMuted, marginTop: 2, textAlign: "right", lineHeight: 17 },
  actionBtn: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
  },
  actionBtnText: { color: AppColors.white, fontSize: 11.5, fontWeight: "800" },

  /* الإحصائيات */
  statsContainer: {
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 16,
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
    elevation: 2,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
  },
  statCard: { alignItems: "center", flex: 1 },
  statDivider: { width: 1, height: 32, backgroundColor: AppColors.primaryBorder },
  averageStars: { flexDirection: "row", gap: 2 },
  statValue: { fontSize: 17, fontWeight: "800", color: AppColors.text, marginTop: 4 },
  statLabel: { fontSize: 11, color: AppColors.textMuted, fontWeight: "600", marginTop: 2 },

  /* التقييمات */
  reviewsSection: { marginHorizontal: 16, marginBottom: 16 },
  reviewCard: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 18,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
  },
  emptyReviewsCard: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
  },
  reviewHeader: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  reviewAuthor: { color: AppColors.text, fontSize: 13, fontWeight: "800" },
  reviewRatingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: AppColors.cream,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reviewRatingText: { color: AppColors.textMuted, fontSize: 11, fontWeight: "800" },
  reviewDate: { color: AppColors.textSubtle, fontSize: 11, textAlign: "right", marginTop: 3 },
  reviewComment: { color: "#4B5563", fontSize: 12.5, lineHeight: 19, textAlign: "right", marginTop: 6 },
  reviewTags: { color: AppColors.primary, fontSize: 11, textAlign: "right", marginTop: 6, fontWeight: "600" },
  emptyReviews: { color: AppColors.textSubtle, fontSize: 12, textAlign: "center" },

  /* القوائم */
  cardSection: { marginHorizontal: 16, marginBottom: 14 },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: AppColors.textMuted,
    marginBottom: 8,
    marginRight: 4,
    textAlign: "right",
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 20,
    paddingHorizontal: 16,
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
    elevation: 2,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
  },
  menuItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.primarySoft,
  },
  lastMenuItem: { borderBottomWidth: 0 },
  menuItemRight: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AppColors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
  },
  menuText: { fontSize: 13.5, fontWeight: "700", color: AppColors.text },
});