/**
 * نسخة التطبيق: "demo" أو "v1". ده المكان الوحيد اللي بيحدد التطبيق شغال على أنهي نسخة.
 *
 * - demo: النسخة التجريبية المنشورة دلوقتي. الدفع كاش وقت المقابلة (رمز من 4 أرقام)،
 *         ومفيش دفع أونلاين ولا ترقية باقات ولا كوبونات ولا تحويل مستحقات للمرافق.
 *         السيرفر: /api/demo
 * - v1:   النسخة الكاملة. فيها الدفع الأونلاين (Paymob) والباقات المدفوعة والكوبونات والمستحقات.
 *         السيرفر: /api/v1
 *
 * إزاي نغيّر النسخة؟ متغير واحد: EXPO_PUBLIC_APP_MODE
 *   - وإحنا شغالين على الكمبيوتر (npx expo start): في ملف .env
 *   - في البيلد اللي بيترفع على Google Play: في eas.json جوه "env" بتاع البروفايل
 * لو مش متحدد، التطبيق بيشتغل demo (لأن دي النسخة المنشورة حالياً).
 */
const rawMode = String(process.env.EXPO_PUBLIC_APP_MODE || "demo").trim().toLowerCase();
export const APP_MODE = rawMode === "v1" ? "v1" : "demo";
export const IS_DEMO = APP_MODE === "demo";

const API_HOST = (process.env.EXPO_PUBLIC_API_HOST || "https://api.murafiq-app.tech").replace(/\/+$/, "");

// عنوان السيرفر بيتحدد من النسخة. EXPO_PUBLIC_API_URL موجود بس لو حبينا نجرّب على سيرفر محلي.
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim() || `${API_HOST}/api/${IS_DEMO ? "demo" : "v1"}`;

if (__DEV__ && !API_BASE_URL.endsWith(`/api/${APP_MODE}`)) {
  console.warn(
    `[appMode] النسخة ${APP_MODE} بس عنوان السيرفر ${API_BASE_URL}. اتأكدي إن الاتنين متطابقين.`
  );
}

// المميزات اللي موجودة في v1 بس. أي شاشة بتعرض ميزة من دول لازم تسأل هنا الأول.
export const FEATURES = {
  subscriptionUpgrade: !IS_DEMO, // الترقية لباقة مدفوعة (/subscriptions/checkout)
  onlinePayments: !IS_DEMO, // الدفع الأونلاين للحجز وسجل المدفوعات (/payments)
  coupons: !IS_DEMO, // أكواد الخصم (/coupons)
  payouts: !IS_DEMO, // تحويل مستحقات المرافق وحساب الاستلام (/payouts, /stylists/me/payouts)
  aiPaidFeatures: !IS_DEMO, // التجربة الافتراضية، وصور الجسم، وسجل الإطلالات (/ai/try-on, /ai/shape-model, /ai/outfits)
};

// الروتات اللي مش موجودة في سيرفر الديمو (اتأكدنا منها من src/routes/demo.routes.js في الباك إند).
// لو التطبيق حاول يكلّم واحدة منهم وهو demo، الطلب بيتوقف قبل ما يتبعت (شوفي liv/axios.js).
const DEMO_BLOCKED_ROUTES = [
  /^\/payments(\/|$)/,
  /^\/payouts(\/|$)/,
  /^\/coupons(\/|$)/,
  /^\/admin(\/|$)/,
  /^\/stylists\/me\/payouts(\/|$)/,
  /^\/subscriptions\/(checkout|subscribe|cancel|orders|webhook)(\/|$)/,
  /^\/ai\/(try-on|shape-model|outfits)(\/|$)/,
];

// هل الروت ده موجود في النسخة الحالية؟ url زي "/payments/history" أو "/payments/123/status?x=1"
export const isRouteAvailable = (url = "") => {
  if (!IS_DEMO) return true;
  const path = String(url).split("?")[0].replace(/^https?:\/\/[^/]+/, "").replace(/^\/api\/(demo|v1)/, "");
  return !DEMO_BLOCKED_ROUTES.some((pattern) => pattern.test(path));
};
