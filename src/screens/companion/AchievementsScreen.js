import React, { useState, useContext, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
 
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import useFocusRefresh from "../../hooks/useFocusRefresh";

import { AuthContext } from "../../context/AuthContext";
import { getStylistReviews, getMyReviews, getClientReviews } from "../../api/reviews";
import { getMyStylistProfile } from "../../api/stylists";
import {
  calculateRatingSummary,
  getRatingStarName,
  getRatingSummary,
  getReviewAuthorName,
  getReviewComment,
  getReviewDate,
  getReviewList,
} from "../../utils/reviewUtils";
import { DATE_LOCALE } from "../../utils/locale";
import BackButton from "../../components/shared/BackButton";
import { AppColors } from "../../styles/colors";

export default function AchievementsScreen({ navigation, route }) {
  const { user } = useContext(AuthContext);
  const routeUserId = route?.params?.userId;
  const targetUserId = routeUserId || user?._id || user?.id;
  const isStylist = ["stylist", "companion", "helper"].includes(
    String(user?.role || "").toLowerCase()
  );

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [stats, setStats] = useState({
    averageRating: 0,
    totalReviews: 0,
    topTags: [],
    ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });

  const fetchAchievements = useCallback(async () => {
    try {
      const [profileResponse, reviewsResponse] = await Promise.all([
        isStylist && !routeUserId ? getMyStylistProfile() : Promise.resolve(null),
        (async () => {
          if (routeUserId) {
            return isStylist
              ? getClientReviews(targetUserId, { page: 1, limit: 100 })
              : getStylistReviews(targetUserId, { page: 1, limit: 100 });
          }
          try {
            return await getStylistReviews(targetUserId, { page: 1, limit: 100 });
          } catch {
            return getMyReviews({ page: 1, limit: 100 });
          }
        })(),
      ]);

      const profilePayload = profileResponse?.data?.data || profileResponse?.data || null;
      if (profilePayload) {
        setCompletedSessions(
          Number(profilePayload.completedSessions ?? profilePayload.completedOrdersCount ?? profilePayload.totalSessions ?? 0)
        );
      }

      const list = getReviewList(reviewsResponse);
      const ratingSummary = getRatingSummary(profilePayload || {}, reviewsResponse);
      const calculatedSummary = calculateRatingSummary(list);
      setReviews(list);

      const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      const tagCounts = {};
      list.forEach((rev) => {
        const rating = Number(rev.rating);
        const stars = Math.round(rating);
        if (Number.isFinite(rating) && distribution[stars] !== undefined) {
          distribution[stars] += 1;
        }

        if (rev.comment && typeof rev.comment === "string") {
          const commentHeader = rev.comment.split("-")[0];
          if (commentHeader.includes("•")) {
            commentHeader.split("•").forEach((tag) => {
              const cleaned = tag.trim();
              if (cleaned) tagCounts[cleaned] = (tagCounts[cleaned] || 0) + 1;
            });
          }
        }
      });

      const sortedTags = Object.keys(tagCounts).sort(
        (a, b) => tagCounts[b] - tagCounts[a]
      );

      setStats({
        averageRating: calculatedSummary.averageRating ?? ratingSummary.averageRating ?? 0,
        totalReviews: ratingSummary.totalReviews,
        topTags: sortedTags,
        ratingDistribution: distribution,
      });
    } catch (err) {
      console.log("Error loading real reviews:", err?.response?.data || err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [targetUserId, isStylist, routeUserId]);

  useFocusRefresh(() => {
      fetchAchievements();
  }, [fetchAchievements]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAchievements();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={AppColors.rose} />
      </SafeAreaView>
    );
  }

  const hasReviews = stats.totalReviews > 0;

  return (
    <SafeAreaView style={styles.container}>
      {/* الشريط العلوي */}
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>سجل السمعة والتقييمات</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.rose} />
        }
      >
        {/* كارت ملخص السمعة الفخم */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroLeftScore}>
              <Text style={styles.heroScoreNum}>
                {hasReviews ? Number(stats.averageRating).toFixed(1) : "جديد"}
              </Text>
              <View style={styles.heroStarsRow}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Ionicons
                    key={s}
                    name={getRatingStarName(stats.averageRating, s)}
                    size={16}
                    color={AppColors.star}
                  />
                ))}
              </View>
              <Text style={styles.heroReviewCount}>
                {hasReviews ? `${stats.totalReviews} تقييم موثق` : "لا توجد تقييمات بعد"}
              </Text>
              <Text style={styles.heroReviewCount}>{completedSessions} جلسة مكتملة</Text>
            </View>

            {/* أشرطة توزيع التقييم */}
            <View style={styles.ratingBarsCol}>
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = stats.ratingDistribution[stars] || 0;
                const percentage = stats.totalReviews > 0 ? (count / stats.totalReviews) * 100 : 0;
                return (
                  <View key={stars} style={styles.barRow}>
                    <Text style={styles.barStarNum}>{stars}</Text>
                    <Ionicons name="star" size={10} color={AppColors.star} />
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${percentage}%` }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        {/* كارت الأوسمة والصفات الأكثر إشادة - يظهر فقط إذا وجدت أوسمة حقيقية */}
        {stats.topTags.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <View style={styles.iconCircleMini}>
                <Ionicons name="medal" size={14} color={AppColors.rose} />
              </View>
              <Text style={styles.sectionTitle}>أكثر ما أشاد به العملاء</Text>
            </View>

            <View style={styles.tagsWrapper}>
              {stats.topTags.map((tag, idx) => (
                <View key={idx} style={styles.luxuryTag}>
                  <Ionicons name="sparkles" size={12} color="#1F4E45" />
                  <Text style={styles.luxuryTagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* قسم آراء وملاحظات العملاء الحقيقية */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <View style={styles.iconCircleMini}>
              <Ionicons name="chatbubbles" size={14} color={AppColors.rose} />
            </View>
            <Text style={styles.sectionTitle}>آراء العملاء الحقيقية ({stats.totalReviews})</Text>
          </View>

          {!hasReviews ? (
            <View style={styles.emptyStateBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="sparkles-outline" size={32} color={AppColors.rose} />
              </View>
              <Text style={styles.emptyStateTitle}>بانتظار أول تقييم</Text>
              <Text style={styles.emptyStateSubtitle}>
                ستظهر هنا المراجعات، وملاحظات الجلسات، والوسوم التقديرية بمجرد تقييم العملاء لجلساتك المكتملة.
              </Text>
            </View>
          ) : (
            reviews.map((rev, index) => {
              const reviewer =
                rev.reviewer || rev.reviewerId || rev.clientId || rev.client || rev.user || {};
              const reviewerName = getReviewAuthorName(rev);
              const reviewerPhoto = reviewer.profileImage || reviewer.avatar;

              // معالجة التعليق لعرض الملاحظة الحقيقية المكتوبة بوضوح
              let cleanComment = getReviewComment(rev);
              let extractedTags = [];
              if (cleanComment.includes(" - ")) {
                const parts = cleanComment.split(" - ");
                extractedTags = parts[0].split("•").map((t) => t.trim());
                cleanComment = parts.slice(1).join(" - ").trim();
              } else if (cleanComment.includes("•")) {
                extractedTags = cleanComment.split("•").map((t) => t.trim());
                cleanComment = "";
              }

              const reviewDate = getReviewDate(rev);
              const formattedDate = reviewDate
                ? new Date(reviewDate).toLocaleDateString(DATE_LOCALE, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "موعد سابق";

              return (
                <View key={rev._id || rev.id || index} style={styles.reviewCard}>
                  <View style={styles.reviewCardHeader}>
                    {reviewerPhoto ? (
                      <Image source={{ uri: reviewerPhoto }} style={styles.reviewerAvatar} />
                    ) : (
                      <View style={styles.reviewerAvatarFallback}>
                        <Text style={styles.reviewerAvatarInitial}>
                          {reviewerName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}

                    <View style={styles.reviewerMeta}>
                      <Text style={styles.reviewerName}>{reviewerName}</Text>
                      <Text style={styles.reviewDate}>{formattedDate}</Text>
                    </View>

                    <View style={styles.reviewStarsBadge}>
                      <Ionicons name="star" size={13} color={AppColors.star} />
                      <Text style={styles.reviewStarsBadgeNum}>{rev.rating}</Text>
                    </View>
                  </View>

                  {/* وسوم الإعجاب الخاصة بهذا التقييم تحديداً */}
                  {extractedTags.length > 0 && (
                    <View style={styles.reviewMiniTagsRow}>
                      {extractedTags.map((t, i) => (
                        <View key={i} style={styles.miniTag}>
                          <Text style={styles.miniTagText}>{t}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* نص التعليق أو الشكر */}
                  {Boolean(cleanComment) && (
                    <Text style={styles.reviewCommentText}>"{cleanComment}"</Text>
                  )}
                </View>
              );
            })
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.backgroundLavender },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 34 : 14,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: AppColors.borderMauve,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: AppColors.text },
  content: { padding: 16 },

  // كارت الإحصائيات الرئيسي
  heroCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 10,
  },
  heroTopRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroLeftScore: {
    alignItems: "center",
    paddingLeft: 10,
    minWidth: 100,
  },
  heroScoreNum: {
    fontSize: 42,
    fontWeight: "900",
    color: AppColors.text,
    letterSpacing: -1,
  },
  heroStarsRow: {
    flexDirection: "row",
    gap: 3,
    marginTop: 2,
    marginBottom: 6,
  },
  heroReviewCount: {
    fontSize: 12,
    fontWeight: "700",
    color: AppColors.gray500,
  },
  ratingBarsCol: {
    flex: 1,
    paddingRight: 10,
    gap: 5,
  },
  barRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
  },
  barStarNum: {
    fontSize: 11,
    fontWeight: "700",
    color: AppColors.gray500,
    width: 10,
    textAlign: "center",
  },
  barTrack: {
    flex: 1,
    height: 6,
    backgroundColor: AppColors.primaryLight,
    borderRadius: 3,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    backgroundColor: AppColors.rose,
    borderRadius: 3,
  },

  // أقسام الصفحة
  sectionContainer: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
  },
  sectionHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  iconCircleMini: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: AppColors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: AppColors.text,
  },

  // الوسوم الفخمة
  tagsWrapper: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
  },
  luxuryTag: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: AppColors.successLight,
    borderWidth: 1,
    borderColor: "#B7E2D8",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  luxuryTagText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1F4E45",
  },

  // كارت المراجعة الفردية
  reviewCard: {
    backgroundColor: AppColors.backgroundLavender,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
  },
  reviewCardHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  reviewerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginLeft: 10,
  },
  reviewerAvatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AppColors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
    borderWidth: 1,
    borderColor: "#F8CADA",
  },
  reviewerAvatarInitial: {
    fontSize: 16,
    fontWeight: "800",
    color: AppColors.rose,
  },
  reviewerMeta: {
    flex: 1,
    alignItems: "flex-end",
  },
  reviewerName: {
    fontSize: 13,
    fontWeight: "800",
    color: AppColors.text,
  },
  reviewDate: {
    fontSize: 11,
    color: AppColors.placeholder,
    marginTop: 2,
    fontWeight: "600",
  },
  reviewStarsBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: AppColors.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.warningBorder,
  },
  reviewStarsBadgeNum: {
    fontSize: 12,
    fontWeight: "800",
    color: AppColors.warningDark,
  },

  reviewMiniTagsRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  miniTag: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  miniTagText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#4B5563",
  },

  reviewCommentText: {
    fontSize: 13,
    color: "#374151",
    textAlign: "right",
    marginTop: 10,
    lineHeight: 20,
    fontWeight: "600",
  },

  // شاشة فارغة نظيفة وراقية
  emptyStateBox: {
    alignItems: "center",
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: AppColors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  emptyStateTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: AppColors.text,
    marginBottom: 6,
  },
  emptyStateSubtitle: {
    fontSize: 12,
    color: AppColors.gray500,
    textAlign: "center",
    lineHeight: 18,
  },
});