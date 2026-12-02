/**
 * قطع التصميم الجديد الجاهزة. كل الشاشات اللي هتتنقل للتصميم الجديد تستخدمها،
 * فتطلع كلها بنفس الشكل من غير ما كل شاشة تعيد ستايلها.
 *
 *   import { Card, Chip, PillButton, IconCircle } from "../../components/ui";
 *
 *   <Card title="الخدمات المتخصصة" icon="sparkles-outline"> ... </Card>
 *   <Chip label="تنسيق سهرات" tone="lavender" />
 *   <PillButton label="احجز الآن" icon="calendar-outline" onPress={...} />
 *   <IconCircle name="ribbon-outline" />
 */
import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { TrialColors } from "../../styles/colors";
import { Spacing, Radius, Type } from "../../styles/design";

// أيقونة جوه دايرة بنفسجي فاتح (أيقونات عناوين الكروت والإحصائيات)
export function IconCircle({ name, size = 36, tone = "lavender" }) {
  const colors = TONES[tone] || TONES.lavender;
  return (
    <View style={[styles.iconCircle, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.bg }]}>
      <Ionicons name={name} size={Math.round(size * 0.5)} color={colors.icon} />
    </View>
  );
}

// كارت من غير ظل ولا حدود (زي التصميم): لون فاتح هادي وزوايا كبيرة.
// tone: white (أبيض) أو soft (رمادي فاتح) أو lavender أو lime. ولو له عنوان بيظهر فوق
export function Card({ title, icon, children, style, tone = "white" }) {
  return (
    <View style={[styles.card, { backgroundColor: CARD_TONES[tone] || CARD_TONES.white }, style]}>
      {title ? (
        <View style={styles.cardHeader}>
          {icon ? <IconCircle name={icon} size={32} /> : null}
          <Text style={styles.cardTitle}>{title}</Text>
        </View>
      ) : null}
      {children}
    </View>
  );
}

// تاج على شكل كبسولة. tone: lavender (بنفسجي) أو lime (ليموني) أو neutral (رمادي) أو outline (أبيض بحرف رفيع)
export function Chip({ label, tone = "lavender", icon }) {
  const colors = TONES[tone] || TONES.lavender;
  return (
    <View style={[styles.chip, { backgroundColor: colors.bg }, colors.border && { borderWidth: 1, borderColor: colors.border }]}>
      {icon ? <Ionicons name={icon} size={13} color={colors.icon} /> : null}
      <Text style={[styles.chipText, { color: colors.text }]}>{label}</Text>
    </View>
  );
}

// الزرار الأساسي: كبسولة ليموني بكلام أسود
export function PillButton({ label, icon, onPress, disabled, style }) {
  return (
    <TouchableOpacity
      style={[styles.pill, disabled && styles.pillDisabled, style]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      accessibilityRole="button"
    >
      {icon ? <Ionicons name={icon} size={18} color={TrialColors.onLime} /> : null}
      <Text style={styles.pillText}>{label}</Text>
    </TouchableOpacity>
  );
}

const TONES = {
  lavender: { bg: TrialColors.lavenderSoft, text: TrialColors.lavenderText, icon: TrialColors.lavender },
  lime: { bg: TrialColors.limeSoft, text: TrialColors.text, icon: TrialColors.text },
  limeStrong: { bg: TrialColors.lime, text: TrialColors.onLime, icon: TrialColors.onLime },
  neutral: { bg: TrialColors.background, text: TrialColors.textMuted, icon: TrialColors.textMuted },
  outline: { bg: TrialColors.card, text: TrialColors.text, icon: TrialColors.text, border: TrialColors.border },
};

const CARD_TONES = {
  white: TrialColors.card,
  soft: TrialColors.background,
  lavender: TrialColors.lavenderSoft,
  lime: TrialColors.limeSoft,
};

const styles = StyleSheet.create({
  iconCircle: { justifyContent: "center", alignItems: "center" },
  card: {
    backgroundColor: TrialColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
  },
  cardHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  cardTitle: { ...Type.title, color: TrialColors.text, textAlign: "right" },
  chip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
  },
  chipText: { ...Type.label },
  pill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    height: 50,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    backgroundColor: TrialColors.lime,
  },
  pillDisabled: { opacity: 0.5 },
  pillText: { ...Type.subtitle, color: TrialColors.onLime },
});
