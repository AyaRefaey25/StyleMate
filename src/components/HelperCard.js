import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppColors } from "../styles/colors";

const LUXURY_PALETTE = {
  primary: AppColors.primary,
  primarySoft: AppColors.primaryLight,
  gold: AppColors.goldDark,
  goldSoft: AppColors.cream,
  textMain: AppColors.text,
  textMuted: AppColors.textMuted,
  border: AppColors.border,
  star: "#D4A359",
};

export default function HelperCard({ helper, onPress }) {
  // استخراج متوسط التقييم وعدد التقييمات باحتياط لكل أسماء الحقول المحتملة في الـ Backend
  const rawRating = 
    helper.averageRating ?? 
    helper.avgRating ?? 
    helper.rating ?? 
    helper.ratingsAverage ?? 
    0;

  const totalReviews = 
    helper.totalReviews ?? 
    helper.ratingsQuantity ?? 
    helper.reviewsCount ?? 
    helper.reviews?.length ?? 
    0;

  // تنسيق عرض رقم التقييم (مثال: 4.5 أو 5)
  const formattedRating = Number(rawRating).toFixed(1);

  const specialtyLabel =
    helper.specialty === "personal_shopper" ? "مرافق تسوق شخصي" : "مستشار وخبير مظهر";

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.88}>
      <View style={styles.avatarContainer}>
        <Image
          source={{
            uri:
              helper.profileImage ||
              helper.avatar ||
              "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300",
          }}
          style={styles.avatar}
        />
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.name} numberOfLines={1}>
            {helper.name || "خبير مظهر"}
          </Text>
          <View style={styles.ratingBadge}>
            <Ionicons name="star" size={12} color={LUXURY_PALETTE.star} />
            <Text style={styles.ratingText}>
              {formattedRating} ({totalReviews})
            </Text>
          </View>
        </View>

        <Text style={styles.specialty}>{specialtyLabel}</Text>

        {helper.bio ? (
          <Text style={styles.bio} numberOfLines={2}>
            {helper.bio}
          </Text>
        ) : null}

        <View style={styles.footerRow}>
          <View style={styles.priceRow}>
            <Text style={styles.priceNum}>{helper.hourlyPrice || helper.price || 150}</Text>
            <Text style={styles.currencyText}>ج.م / ساعة</Text>
          </View>

          <View style={styles.detailsBtn}>
            <Text style={styles.detailsBtnText}>عرض الملف</Text>
            <Ionicons name="arrow-back" size={13} color={LUXURY_PALETTE.primary} />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 22,
    padding: 14,
    marginBottom: 14,
    flexDirection: "row-reverse",
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: LUXURY_PALETTE.border,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  avatarContainer: {
    marginLeft: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: LUXURY_PALETTE.border,
    overflow: "hidden",
  },
  avatar: {
    width: 78,
    height: 78,
    borderRadius: 19,
    backgroundColor: LUXURY_PALETTE.primarySoft,
  },
  content: {
    flex: 1,
  },
  topRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  name: {
    fontSize: 15.5,
    fontWeight: "800",
    color: LUXURY_PALETTE.textMain,
    flex: 1,
    textAlign: "right",
  },
  ratingBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: LUXURY_PALETTE.goldSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  ratingText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: LUXURY_PALETTE.gold,
  },
  specialty: {
    fontSize: 12,
    color: LUXURY_PALETTE.gold,
    fontWeight: "700",
    marginTop: 2,
    textAlign: "right",
  },
  bio: {
    fontSize: 12,
    color: LUXURY_PALETTE.textMuted,
    lineHeight: 18,
    marginTop: 4,
    textAlign: "right",
  },
  footerRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: AppColors.surfaceSoft,
  },
  priceRow: {
    flexDirection: "row-reverse",
    alignItems: "baseline",
    gap: 3,
  },
  priceNum: {
    fontSize: 16,
    fontWeight: "900",
    color: LUXURY_PALETTE.primary,
  },
  currencyText: {
    fontSize: 11,
    fontWeight: "600",
    color: LUXURY_PALETTE.textMuted,
  },
  detailsBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: LUXURY_PALETTE.primarySoft,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  detailsBtnText: {
    fontSize: 11.5,
    color: LUXURY_PALETTE.primary,
    fontWeight: "800",
  },
});