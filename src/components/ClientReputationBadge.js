import React from "react";
import { Text, TouchableOpacity, View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppColors } from "../styles/colors";

const COLORS = {
  gold: AppColors.goldDark,
  goldLight: AppColors.cream,
  goldBorder: AppColors.border,
  muted: AppColors.textMuted,
};

export default function ClientReputationBadge({ clientId, rating, onPress }) {
  if (!clientId && rating == null) return null;

  const content = (
    <>
      <Ionicons name="star" size={12} color={COLORS.gold} />
      <Text style={styles.label}>
        {rating == null ? "جديد" : Number(rating).toFixed(1)}
      </Text>
      {clientId ? <Ionicons name="chevron-back" size={11} color={COLORS.muted} /> : null}
    </>
  );

  if (!clientId) {
    return <View style={styles.badge}>{content}</View>;
  }

  return (
    <TouchableOpacity
      style={styles.badge}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel="عرض تقييمات العميل"
    >
      {content}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  badge: {
    minHeight: 25,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    backgroundColor: COLORS.goldLight,
  },
  label: { color: COLORS.muted, fontSize: 11, fontWeight: "800" },
});
