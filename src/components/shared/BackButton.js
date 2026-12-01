import React from "react";
import { TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";

/**
 * زرار الرجوع الموحّد في التطبيق كله.
 *
 * الاستخدام:
 *   <BackButton />                    // خلفية فاتحة: دايرة بيضا وسهم غامق
 *   <BackButton variant="onDark" />   // فوق هيدر غامق أو صورة: دايرة شفافة وسهم أبيض
 *   <BackButton style={styles.x} />   // لو محتاجة مكان معيّن (margin أو position)
 *   <BackButton onPress={...} />      // لو الرجوع محتاج يعمل حاجة زيادة قبل ما يرجع
 *
 * السهم "arrow-forward" (لليمين) لأن التطبيق عربي: الرجوع في العربي ناحية اليمين.
 */
export default function BackButton({ variant = "light", onPress, style }) {
  const navigation = useNavigation();
  const onDark = variant === "onDark";

  return (
    <TouchableOpacity
      onPress={onPress || (() => navigation.goBack())}
      style={[styles.button, onDark && styles.buttonOnDark, style]}
      activeOpacity={0.7}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel="رجوع"
    >
      <Ionicons name="arrow-forward" size={20} color={onDark ? "#FFFFFF" : "#1F1A1B"} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    justifyContent: "center",
    alignItems: "center",
  },
  buttonOnDark: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderColor: "rgba(255, 255, 255, 0.25)",
  },
});
