import React from "react";
import { TouchableOpacity, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { AppColors, TrialColors } from "../../styles/colors";

/**
 * زرار الرجوع الموحّد في التطبيق كله.
 *
 * الاستخدام:
 *   <BackButton />                    // خلفية فاتحة: دايرة بيضا وسهم غامق
 *   <BackButton variant="onDark" />   // فوق هيدر غامق أو صورة: دايرة شفافة وسهم أبيض
 *   <BackButton variant="lime" />     // تجربة الهوية الجديدة: دايرة ليموني بسهم أسود ولمعة حواليها
 *   <BackButton style={styles.x} />   // لو محتاجة مكان معيّن (margin أو position)
 *   <BackButton onPress={...} />      // لو الرجوع محتاج يعمل حاجة زيادة قبل ما يرجع
 *
 * السهم "arrow-forward" (لليمين) لأن التطبيق عربي: الرجوع في العربي ناحية اليمين.
 */

// شكل كل نوع: لون الدايرة، ولون السهم، وستايل زيادة
const VARIANTS = {
  light: { arrow: AppColors.text, size: 20 },
  onDark: { arrow: AppColors.white, size: 20 },
  // زي التصميم: سهم رفيع ">" (chevron) جوه دايرة ليموني، مش سهم بخط
  lime: { arrow: TrialColors.onLime, size: 22, icon: "chevron-forward" },
};

export default function BackButton({ variant = "light", onPress, style }) {
  const navigation = useNavigation();
  const look = VARIANTS[variant] || VARIANTS.light;

  return (
    <TouchableOpacity
      onPress={onPress || (() => navigation.goBack())}
      style={[styles.button, styles[variant], style]}
      activeOpacity={0.7}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel="رجوع"
    >
      <Ionicons name={look.icon || "arrow-forward"} size={look.size} color={look.arrow} />
    </TouchableOpacity>
  );
}

/**
 * زرار الرجوع "في الركن" (زي زرار التالي في التصميم): شكل أسود منحني نازل من فوق في الركن اليمين،
 * وجواه دايرة ليموني بسهم ">". بيتحط فوق الصورة الكبيرة في أول الشاشة.
 *
 *   <CornerBackButton />   // جوه View الشاشة نفسها (مش جوه ScrollView)، عشان يفضل ثابت فوق
 *
 * CORNER_BLOB_WIDTH: عرض الشكل، عشان أي حاجة جنبه (زي الكارت العايم) تسيبله مكانه.
 */
export const CORNER_BLOB_WIDTH = 104;
const BLOB_HEIGHT = 112; // ارتفاع الشكل تحت مساحة الساعة والبطارية

// height: طول الشكل تحت الساعة والبطارية. الافتراضي 112 (فوق صورة كبيرة)،
// وفي الشاشات اللي فيها خانة بحث جنبه بنقصّره عشان ميغطيش اللي تحته
export function CornerBackButton({ onPress, height = BLOB_HEIGHT }) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const W = CORNER_BLOB_WIDTH;
  const H = insets.top + height;
  // الشكل: بيطلع من الحافة اللي فوق بانحناءة ناعمة، ينزل، ويلف حوالين الدايرة، ويرجع للحافة اليمين
  const d =
    `M 0 0 C 22 0, 28 16, 28 42 L 28 ${H - 52} ` +
    `C 28 ${H - 16}, 52 ${H}, 76 ${H - 4} ` +
    `C 94 ${H - 7}, ${W} ${H - 22}, ${W} ${H - 44} L ${W} 0 Z`;

  return (
    <View style={[styles.cornerWrap, { width: W, height: H }]} pointerEvents="box-none">
      <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={d} fill={TrialColors.ink} />
      </Svg>
      <TouchableOpacity
        onPress={onPress || (() => navigation.goBack())}
        style={[styles.cornerCircle, { top: H - 64 }]}
        activeOpacity={0.75}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel="رجوع"
      >
        <Ionicons name="chevron-forward" size={22} color={TrialColors.onLime} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  cornerWrap: { position: "absolute", top: 0, right: 0 },
  cornerCircle: {
    position: "absolute",
    right: 18,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: TrialColors.lime,
    justifyContent: "center",
    alignItems: "center",
  },
  button: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: AppColors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  light: {},
  onDark: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderColor: "rgba(255, 255, 255, 0.25)",
  },
  // زي زرار الهوم في التصميم: دايرة ليموني جوه حلقة سودا تخينة،
  // فتبان كأنها "مركّبة" جوه الأسود (على الهيدر الأسود الحلقة بتختفي والدايرة بتبان غاطسة فيه)
  lime: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: TrialColors.lime,
    borderWidth: 5,
    borderColor: TrialColors.ink,
  },
});
