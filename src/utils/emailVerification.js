import { resendOtp } from "../api/auth";

/**
 * تسجيل الدخول بحساب لسه ما اتأكدش إيميله: السيرفر بيرجع
 * 403 "Account not verified. Please check your email."
 */
export const isUnverifiedEmailError = (error) =>
  error?.response?.status === 403 &&
  /not verified/i.test(String(error?.response?.data?.message || ""));

/** التسجيل بإيميل موجود بالفعل (متأكد أو لأ) بيرجع 409 */
export const isEmailTakenError = (error) => error?.response?.status === 409;

/**
 * يبعت رمز تفعيل جديد ويفتح شاشة الرمز.
 * ده الطريق للرجوع لو اليوزر خرج من شاشة الرمز قبل ما يكتبه:
 * من شاشة الدخول (الحساب مش متفعّل) أو من التسجيل (الإيميل متسجل).
 */
export const startEmailVerification = async ({ email, role, navigation, showAlert }) => {
  try {
    await resendOtp(email);
    navigation.navigate("OTP", { email, role });
  } catch (error) {
    const status = error?.response?.status;
    const message = String(error?.response?.data?.message || "");

    // 429: فيه رمز اتبعت من أقل من دقيقة، فالرمز اللي في الإيميل لسه شغال
    if (status === 429) {
      navigation.navigate("OTP", { email, role });
      return;
    }
    if (status === 400 && /already verified/i.test(message)) {
      showAlert("الحساب مفعّل بالفعل", "تم تأكيد هذا البريد الإلكتروني من قبل، سجّل دخولك بكلمة المرور.", {
        type: "info",
        confirmText: "تسجيل الدخول",
        onOk: () => navigation.navigate("Login", { email, role }),
      });
      return;
    }
    if (status === 404) {
      showAlert("الحساب غير موجود", "لا يوجد حساب بهذا البريد الإلكتروني، أنشئ حساباً جديداً.", { type: "warning" });
      return;
    }
    showAlert("خطأ", message || "تعذر إرسال رمز التفعيل، حاول مرة أخرى.", { type: "error" });
  }
};
