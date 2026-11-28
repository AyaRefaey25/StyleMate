import { CommonActions } from "@react-navigation/native";

/**
 * حالة توثيق الهوية من بيانات المستخدم:
 * "unverified" | "pending" | "verified" | "rejected"
 * السيرفر بيرجعها في user.verification.status، والباقي للتوافق مع بيانات قديمة محفوظة محلياً.
 */
export const getVerificationStatus = (user) => {
  const raw = String(
    user?.verification?.status ||
      user?.verificationStatus ||
      (user?.kycSubmitted ? "pending" : "unverified")
  ).toLowerCase();
  return raw === "approved" ? "verified" : raw;
};

/**
 * يودّي المستخدم لشاشة "طلب التوثيق قيد المراجعة" ويشيل شاشات رفع المستندات من الـ stack،
 * عشان زرار الرجوع مايرجعش لشاشة الرفع تاني.
 */
export const goToVerificationPending = (navigation, params = {}) => {
  navigation.dispatch((state) => {
    const routes = state.routes.filter(
      (route) =>
        route.name !== "Verification" &&
        route.name !== "CriminalRecord" &&
        route.name !== "VerificationPending"
    );
    routes.push({
      key: `VerificationPending-${Date.now()}`,
      name: "VerificationPending",
      params,
    });
    return CommonActions.reset({ ...state, routes, index: routes.length - 1 });
  });
};
