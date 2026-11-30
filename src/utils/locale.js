/**
 * لغة عرض التاريخ والوقت في التطبيق كله.
 * "ar-EG" لوحدها بتكتب الأرقام هندي (١٢ نوفمبر)، والأسعار والخانات عندنا أرقام إنجليزي (150 ج.م).
 * "-u-nu-latn" معناها: خلي الكلام عربي (اسم الشهر واليوم)، بس الأرقام إنجليزي (12 نوفمبر).
 *
 * الاستخدام:
 *   new Date().toLocaleDateString(DATE_LOCALE, { day: "numeric", month: "long" })
 */
export const DATE_LOCALE = "ar-EG-u-nu-latn";
