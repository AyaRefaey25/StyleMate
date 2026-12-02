/**
 * كارت المرافق بالتصميم الجديد: صورة طويلة مدوّرة، وعليها التقييم فوق،
 * والاسم وتفصيلة صغيرة (المسافة أو المدينة) في مربع أبيض تحت.
 *
 * بيستخدم في الاستكشاف (عمودين) والرئيسية (صف بيتحرك يمين وشمال).
 *
 *   <HelperPhotoCard helper={item} onPress={...} />                       // بياخد العرض المتاح
 *   <HelperPhotoCard helper={item} onPress={...} style={{ width: 150 }} /> // عرض ثابت
 */
import React from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TrialColors as C } from "../../styles/colors";
import { Spacing, Radius, Type } from "../../styles/design";
import { formatAverageRating } from "../../utils/reviewUtils";

const DEFAULT_AVATAR = "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600";

// صورة المرافق، والتقييم بكل أسماء الحقول اللي السيرفر ممكن يبعتها
export const getHelperPhoto = (item) => item?.profileImage || item?.avatar || DEFAULT_AVATAR;
const getRating = (item) =>
  item?.averageRating ?? item?.avgRating ?? item?.rating ?? item?.ratingsAverage ?? 0;

// التفصيلة اللي تحت الاسم: المسافة لو موجودة، وإلا المدينة، وإلا التخصص
const getDetail = (helper) => {
  if (helper.distanceKm != null) {
    return helper.distanceKm < 1 ? "قريب منك جداً" : `${Math.round(helper.distanceKm * 10) / 10} كم منك`;
  }
  const place = [helper.city, helper.governorate].find((value) => typeof value === "string" && value);
  if (place) return place;
  return helper.specialty === "personal_shopper" ? "مرافق تسوق" : "ستايلست";
};

export default function HelperPhotoCard({ helper, onPress, style }) {
  return (
    <TouchableOpacity style={[styles.card, style]} onPress={onPress} activeOpacity={0.88}>
      <Image source={{ uri: getHelperPhoto(helper) }} style={styles.photo} />

      <View style={styles.ratingBadge}>
        <Ionicons name="star" size={11} color={C.star} />
        <Text style={styles.ratingText}>{formatAverageRating(getRating(helper))}</Text>
      </View>

      <View style={styles.label}>
        <Text style={styles.name} numberOfLines={1}>
          {helper.name || "مرافق معتمد"}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {getDetail(helper)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 230,
    borderRadius: Radius.lg,
    overflow: "hidden",
    backgroundColor: C.lavenderSoft,
  },
  photo: { width: "100%", height: "100%" },
  ratingBadge: {
    position: "absolute",
    top: Spacing.sm,
    right: Spacing.sm,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 3,
    backgroundColor: C.card,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  ratingText: { ...Type.caption, fontFamily: Type.label.fontFamily, color: C.text },
  label: {
    position: "absolute",
    left: Spacing.sm,
    right: Spacing.sm,
    bottom: Spacing.sm,
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
  },
  name: { ...Type.label, fontFamily: Type.title.fontFamily, color: C.text, textAlign: "right" },
  detail: { ...Type.caption, fontSize: 11, lineHeight: 16, color: C.textMuted, textAlign: "right" },
});
