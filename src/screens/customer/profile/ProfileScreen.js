import React, { useContext, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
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

  const renderVerificationBanner = () => {
    if (verificationStatus === "verified") {
      return (
        <View style={[styles.bannerBox, styles.verifiedBox]}>
          <Ionicons name="checkmark-circle" size={22} color="#7C313D" />
          <Text style={[styles.bannerText, styles.verifiedText]}>حسابك موثق ومعتمد رسمياً ✔</Text>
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
          <Ionicons name="time-outline" size={22} color="#7C313D" />
          <Text style={[styles.bannerText, styles.pendingText]}>مستنداتك قيد التدقيق والمراجعة من الإدارة...</Text>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        style={[styles.bannerBox, styles.unverifiedBox]}
        onPress={() => navigation.navigate("Verification")}
        activeOpacity={0.8}
      >
        <Ionicons name="shield-outline" size={22} color="#7C313D" />
        <View style={styles.bannerTextContainer}>
          <Text style={styles.verifyTitle}>حسابك غير موثق</Text>
          <Text style={styles.verifySubtitle}>اضغط هنا لرفع مستندات الهوية وتوثيق حسابك رسمياً</Text>
        </View>
        <Ionicons name="chevron-back" size={20} color="#A89F97" />
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.screenContainer, styles.centered]}>
        <ActivityIndicator size="large" color="#7C313D" />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.screenContainer}>
      {/* التدرج الطولي الناعم */}
      <View style={styles.gradientColumnsContainer} pointerEvents="none">
        <View style={[styles.gradientBar, { backgroundColor: "#EBD8DC" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F3E7EA" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F9F3F4" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#FDFBF9" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F9F3F4" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F3E7EA" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#EBD8DC" }]} />
      </View>

      <View style={styles.topAura} pointerEvents="none" />
      <View style={styles.bottomAura} pointerEvents="none" />

      <SafeAreaView style={styles.safeArea}>
        {/* هيدر الشاشة العلوي */}
        <View style={styles.topHeader}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-forward" size={20} color="#7C313D" />
          </TouchableOpacity>
          <Text style={styles.topHeaderTitle}>الملف الشخصي</Text>
          <View style={{ width: 38 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* بطاقة المستخدم */}
          <View style={styles.userCard}>
            <View style={styles.avatarWrapper}>
              {user?.profileImage ? (
                <Image source={{ uri: user.profileImage }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person" size={32} color="#7C313D" />
                </View>
              )}
            </View>

            <View style={styles.userInfo}>
              <Text style={styles.userName}>{user?.name || "عميل مرافق"}</Text>
              <TouchableOpacity onPress={() => navigation.navigate("EditProfile")} activeOpacity={0.7}>
                <Text style={styles.viewProfileText}>تعديل البيانات الشخصية</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* بانر حالة التوثيق */}
          {renderVerificationBanner()}

          {/* قسم التقييمات السابقة */}
          {myReviews.length > 0 && (
            <View style={styles.reviewsSection}>
              <Text style={styles.reviewsTitle}>تقييماتي السابقة</Text>
              {myReviews.map((review, index) => (
                <View key={review.id || review._id || index} style={styles.reviewItem}>
                  <View style={styles.reviewStars}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Ionicons
                        key={star}
                        name={star <= Number(review.rating) ? "star" : "star-outline"}
                        size={14}
                        color="#DFCEB4"
                      />
                    ))}
                  </View>
                  <Text style={styles.reviewProviderName}>
                    {review.stylist?.name ||
                      review.provider?.name ||
                      review.stylistId?.name ||
                      review.providerName ||
                      review.stylistName ||
                      review.client?.name ||
                      (isStylist ? "عميل" : "خبير المظهر")}
                  </Text>
                  {!!(review.comment || review.text || review.feedback) && (
                    <Text style={styles.reviewComment}>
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
            </View>
          )}

          {/* قائمة الخيارات */}
          <View style={styles.card}>
            {menuItems.map((item, index) => {
              const showRedBadge = item.hasBadge && unreadCount > 0;
              const isLast = index === menuItems.length - 1;

              return (
                <React.Fragment key={index}>
                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.7}
                    onPress={() => {
                      if (item.screen) {
                        navigation.navigate(item.screen);
                      }
                    }}
                  >
                    <View style={styles.menuItemRight}>
                      <View style={styles.iconCircle}>
                        <Ionicons name={item.icon} size={20} color="#7C313D" />
                        {showRedBadge && <View style={styles.redBadgeDot} />}
                      </View>
                      <Text style={styles.menuLabel}>{item.label}</Text>
                    </View>

                    <View style={styles.menuItemLeft}>
                      {showRedBadge && (
                        <View style={styles.countBadge}>
                          <Text style={styles.countBadgeText}>
                            {unreadCount > 99 ? "+99" : unreadCount}
                          </Text>
                        </View>
                      )}
                      <Ionicons name="chevron-back" size={18} color="#A89F97" />
                    </View>
                  </TouchableOpacity>
                  {!isLast && <View style={styles.separator} />}
                </React.Fragment>
              );
            })}
          </View>

          {/* قسم الإعدادات العامة */}
          <View style={[styles.card, { marginTop: 14 }]}>
            <TouchableOpacity
              style={styles.menuItem}
              activeOpacity={0.7}
              onPress={() => navigation.navigate("Settings")}
            >
              <View style={styles.menuItemRight}>
                <View style={[styles.iconCircle, { backgroundColor: "#F7EEF0" }]}>
                  <Ionicons name="settings-outline" size={20} color="#7C313D" />
                </View>
                <Text style={styles.menuLabel}>الإعدادات العامة</Text>
              </View>
              <Ionicons name="chevron-back" size={18} color="#A89F97" />
            </TouchableOpacity>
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
    backgroundColor: "#FBF9F7",
    position: "relative",
    overflow: "hidden",
  },
  safeArea: {
    flex: 1,
  },
  centered: {
    justifyContent: "center",
    alignItems: "center",
  },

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
    backgroundColor: "#F5E4E8",
    opacity: 0.5,
  },
  bottomAura: {
    position: "absolute",
    bottom: -60,
    alignSelf: "center",
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "#EBD8DC",
    opacity: 0.6,
  },

  topHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 16,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderBottomWidth: 1,
    borderBottomColor: "#ECE5DE",
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    justifyContent: "center",
    alignItems: "center",
    elevation: 2,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  topHeaderTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F1A1B",
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 30,
  },

  userCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    marginBottom: 16,
    gap: 14,
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  avatarWrapper: {
    width: 66,
    height: 66,
    borderRadius: 33,
    overflow: "hidden",
    backgroundColor: "#F7EEF0",
    borderWidth: 1.5,
    borderColor: "#EAD7DC",
    justifyContent: "center",
    alignItems: "center",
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
  },
  userInfo: {
    flex: 1,
    alignItems: "flex-end",
  },
  userName: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F1A1B",
    marginBottom: 4,
  },
  viewProfileText: {
    fontSize: 13,
    color: "#7C313D",
    fontWeight: "700",
  },

  bannerBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    padding: 14,
    borderRadius: 18,
    marginBottom: 16,
    borderWidth: 1.2,
  },
  unverifiedBox: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderColor: "#EAD7DC",
  },
  pendingBox: {
    backgroundColor: "#FAF1F3",
    borderColor: "#EAD7DC",
  },
  verifiedBox: {
    backgroundColor: "#F7EEF0",
    borderColor: "#EAD7DC",
  },
  bannerTextContainer: {
    flex: 1,
    marginHorizontal: 12,
    alignItems: "flex-end",
  },
  bannerText: {
    fontSize: 13.5,
    fontWeight: "700",
    marginRight: 10,
  },
  verifiedText: { color: "#7C313D" },
  pendingText: { color: "#7C313D" },
  verifyTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1F1A1B",
  },
  verifySubtitle: {
    fontSize: 11.5,
    color: "#6B6264",
    marginTop: 2,
    textAlign: "right",
  },

  reviewsSection: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
  },
  reviewsTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#1F1A1B",
    textAlign: "right",
    marginBottom: 8,
  },
  reviewItem: {
    borderTopWidth: 1,
    borderTopColor: "#FAF7F4",
    paddingTop: 10,
    marginTop: 8,
  },
  reviewStars: {
    flexDirection: "row-reverse",
    gap: 2,
  },
  reviewProviderName: {
    color: "#1F1A1B",
    fontSize: 12.5,
    fontWeight: "700",
    textAlign: "right",
    marginTop: 6,
  },
  reviewComment: {
    color: "#6B6264",
    fontSize: 12.5,
    textAlign: "right",
    marginTop: 6,
    lineHeight: 18,
  },
  reviewDate: {
    color: "#A89F97",
    fontSize: 11,
    textAlign: "right",
    marginTop: 4,
  },

  card: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 22,
    paddingHorizontal: 16,
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  menuItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
  },
  menuItemRight: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  menuItemLeft: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  menuLabel: {
    fontSize: 14,
    color: "#1F1A1B",
    fontWeight: "700",
  },

  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F7EEF0",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EAD7DC",
    position: "relative",
  },
  redBadgeDot: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#7C313D",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },

  countBadge: {
    readonly: true,
    backgroundColor: "#7C313D",
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  countBadgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },

  separator: {
    height: 1,
    backgroundColor: "#F7EEF0",
  },
});