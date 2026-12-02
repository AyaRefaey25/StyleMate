/**
 * قواعد التصميم الجديد (التجربة): المسافات، والزوايا، والخط، والظلال.
 *
 * التناغم بييجي من إن كل الشاشات تستخدم نفس الأرقام دي بس.
 * يعني مفيش borderRadius: 14 في شاشة و18 في شاشة: يا Radius.md يا Radius.lg.
 *
 * الاستخدام:
 *   import { Spacing, Radius, Type, Shadow } from "../styles/design";
 *   const styles = StyleSheet.create({
 *     card: { padding: Spacing.lg, borderRadius: Radius.lg, ...Shadow.soft },
 *     title: { ...Type.title, color: TrialColors.text },
 *   });
 */

// المسافات: كل الـ padding والـ margin والـ gap من هنا
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

// الزوايا: الكروت كبيرة ومدوّرة، والزراير والتاجات كبسولة كاملة
export const Radius = {
  sm: 12, // الصور الصغيرة والأيقونات المربعة
  md: 18, // الخانات والصور المتوسطة
  lg: 24, // الكروت
  xl: 32, // الهيدر والكبسولة العايمة
  pill: 999, // كبسولة كاملة (زراير وتاجات)
};

// الخط: IBM Plex Sans Arabic (بيتحمّل في App.js)
// مع الخطوط المحمّلة منستخدمش fontWeight، بنختار ملف الوزن نفسه (Regular أو Bold...)
export const Fonts = {
  regular: "IBMPlexSansArabic_400Regular",
  medium: "IBMPlexSansArabic_500Medium",
  semibold: "IBMPlexSansArabic_600SemiBold",
  bold: "IBMPlexSansArabic_700Bold",
};

// أحجام الكلام: 6 أنواع بس. الفرق بين العنوان والكلام العادي واضح (ده جزء من الشياكة)
// lineHeight كبير شوية لأن الخط العربي محتاج مساحة فوق وتحت
export const Type = {
  display: { fontFamily: Fonts.bold, fontSize: 24, lineHeight: 36 }, // الاسم في الهيدر
  title: { fontFamily: Fonts.bold, fontSize: 17, lineHeight: 28 }, // عنوان الكارت
  subtitle: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 24 }, // أرقام وعناوين صغيرة
  body: { fontFamily: Fonts.regular, fontSize: 14, lineHeight: 24 }, // الكلام العادي
  label: { fontFamily: Fonts.medium, fontSize: 13, lineHeight: 20 }, // التاجات والزراير الصغيرة
  caption: { fontFamily: Fonts.regular, fontSize: 12, lineHeight: 18 }, // تواريخ وتفاصيل
};

// الظلال: نوعين بس، خفيفة جداً (التصميم بيعتمد على الأبيض على الرمادي الفاتح، مش على الحدود)
export const Shadow = {
  soft: {
    shadowColor: "#141416",
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  floating: {
    shadowColor: "#141416",
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
};
