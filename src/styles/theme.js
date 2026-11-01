import { StyleSheet } from 'react-native';

// نظام الألوان المعتمد (هوية الـ Quiet Luxury)
export const colors = {
  // 1. Primary & Brand: Quiet Luxury & Minimal
  // تم اعتماد الأسود الكربوني المطفي الفاخر للأزرار والعناوين بدلاً من الوردي ليعكس طابع الأناقة والبساطة
  primary: '#121212',          // أسود كربوني فخم ومات (Matte Carbon Black)
  primaryDark: '#000000',       // أسود نقي لتباين أعلى
  primaryMuted: '#2A2A2A',      // رمادي فحمي غامق للنعومة

  // 2. Secondary & Neutral Backgrounds
  // خلفيات هادئة وطبيعية مريحة للعين تبرز ألوان الملابس الحقيقية
  secondary: '#F4F4F2',         // رمادي دافئ ناعم جداً للأزرار الثانوية والفلاتر
  accent: '#1F2937',            // لمسة داكنة أنيقة لتحديد العناصر (Dark Chic Accent)
  accentLight: '#EAEAE8',       // فواصل خفيفة جداً وهوامش ناعمة

  // 3. Neutrals: Surfaces & Texts
  white: '#FFFFFF',             // أبيض نقي للكروت والمسارح لعرض الملابس
  offWhite: '#F8F8F6',          // الخلفية العامة للشاشات (Editorial Off-White) دافئة وأنيقة
  lightBeige: '#F5F5F3',        // خلفية ناعمة لبلوكات العرض وتجميع القطع
  lightGray: '#EFEFEF',         // خلفية خفيفة لعناصر الاختيار غير النشطة
  gray: '#8E8E93',              // رمادي حيادي للنصوص غير النشطة والتفاصيل الدقيقة
  darkGray: '#4A4A4A',          // رمادي داكن للعناوين الفرعية ونصوص الوصف
  text: '#121212',              // نصوص رئيسية وعناوين شديدة الوضوح والفخامة (أسود كربوني)
  textSecondary: '#6B7280',     // نصوص فرعية، وصف المنتجات، وتفاصيل المواسم
  textLight: '#9CA3AF',         // نصوص ثانوية خفيفة، تلميحات، وحالات التعطيل
  border: '#E8E8E6',            // حدود رفيعة ناعمة (Fine Outline) بدون تلطيخ

  // 4. AI & Smart Features (لمسة ذكاء اصطناعي بنسبة 5% فقط)
  aiAccent: '#8687ba',          // بنفسجي/أزرق ناعم للأيقونات الذكية وعلامات التنسيق✨
  aiSoftBg: '#F3F4F6',          // خلفية هادئة لعناصر ومؤشرات الذكاء الاصطناعي

  // 5. Functional States
  success: '#10B981',           // أخضر ناعم لتأكيد العمليات
  error: '#d06565',             // أحمر لتنبيه الأخطاء
  warning: '#F59E0B',           // برتقالي دافئ للتحذيرات

  // 6. Gradients & Shadows
  darkGradient: ['#1E1E1E', '#121212'],
  softShadow: 'rgba(0, 0, 0, 0.04)', // ظل خفيف جداً وغير محسوس
};

// الأنماط المشتركة المعتمدة في واجهة التطبيق
export const commonStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.offWhite,
  },
  paddedContainer: {
    flex: 1,
    backgroundColor: colors.offWhite,
    paddingHorizontal: 16,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    // تم إلغاء الظل الثقيل اعتماداً على الحدود الناعمة
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.3, // لمسة تحريرية (Editorial Touch)
  },
  secondaryButton: {
    backgroundColor: colors.secondary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryButtonText: {
    color: colors.text,
    fontWeight: '600',
    fontSize: 14,
  },
  text: {
    color: colors.text,
    fontSize: 15,
    // يمكن إضافة نوع الخط هنا لاحقاً
  },
  textSmall: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  textBold: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  textBoldLarge: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    backgroundColor: colors.secondary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 14,
  },
});

// نظام المسافات والهوامش
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

// نظام أنصاف الأقطار للعناصر (Roundness)
export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};