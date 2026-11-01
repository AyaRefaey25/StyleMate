
// src/config/appVersion.js

export const APP_CONFIG = {
  // تحديد الإصدار الحالي: 'V1' للديمو، أو 'V2' للميزات الكاملة
  CURRENT_VERSION: "V1", 

  // تفعيل الميزات بناءً على رقم الإصدار
  FEATURES: {
    // ميزات الـ Demo V1 (مفعلة دائماً)
    CASH_PAYMENT_FLOW: true,
    KYC_VERIFICATION: true,
    BASIC_BOOKINGS: true,

    // ميزات V2 (معطلة في V1 وتعمل تلقائياً عند التحويل لـ V2)
    ONLINE_PAYMENTS: false, // Paymob / Subscriptions
    AI_STYLIST: false,      // AI Outfits / Wardrobe classification
    VIRTUAL_TRY_ON: false,  // Try-on generations
  },
};

// دالة مساعدة لفحص هل الميزة مفعلة أم لا
export const isFeatureEnabled = (featureName) => {
  if (APP_CONFIG.CURRENT_VERSION === "V2") return true; // لو غيرنا لـ V2 يشغل كل حاجة فوراً
  return !!APP_CONFIG.FEATURES[featureName];
};