import { useCallback, useContext } from "react";
import { useNavigation } from "@react-navigation/native";

import { AuthContext } from "../context/AuthContext";
import { useAppAlert } from "../context/AlertContext";
import { getVerificationStatus } from "../utils/verificationStatus";

/**
 * "بوابة التوثيق": الحاجات اللي السيرفر بيمنعها عن الحساب غير الموثّق
 * (نشر طلب، حجز موعد مباشر، تقديم عرض) بتعرض تنبيه عربي فيه زرار يودّي لشاشة التوثيق.
 *
 * الاستخدام في أي شاشة:
 *   const { requireVerified, handleVerificationError } = useVerificationGate();
 *   useEffect(() => { requireVerified(); }, []);           // تنبيه أول ما الشاشة تفتح
 *   catch (err) { if (handleVerificationError(err)) return; ... }  // لو السيرفر رفض
 */

// السيرفر بيرد بـ 403 ورسالة زي: "Your identity must be verified before creating requests"
export const isIdentityVerificationError = (err) =>
  err?.response?.status === 403 &&
  /identity must be verified/i.test(err?.response?.data?.message || "");

// رسالة وزرار مختلفين حسب حالة التوثيق
const PROMPTS = {
  unverified: {
    title: "وثّق حسابك أولاً",
    message: "لحماية العملاء والمرافقين، لا يمكن تنفيذ هذا الإجراء قبل توثيق هويتك. التوثيق يستغرق دقيقة واحدة.",
    button: "توثيق الحساب الآن",
    screen: "Verification",
  },
  rejected: {
    title: "مستنداتك تحتاج إعادة رفع",
    message: "لم تتم الموافقة على مستندات التوثيق السابقة. أعد رفعها لتتمكن من تنفيذ هذا الإجراء.",
    button: "إعادة رفع المستندات",
    screen: "Verification",
  },
  pending: {
    title: "حسابك قيد المراجعة",
    message: "استلمنا مستنداتك وهي قيد المراجعة الآن. ستتمكن من تنفيذ هذا الإجراء بعد الموافقة عليها.",
    button: "متابعة حالة التوثيق",
    screen: "VerificationPending",
  },
};

export default function useVerificationGate() {
  const { user } = useContext(AuthContext);
  const { showAlert } = useAppAlert();
  const navigation = useNavigation();

  const showVerificationPrompt = useCallback(() => {
    // لو البيانات المحفوظة بتقول "موثّق" والسيرفر رافض، نصدّق السيرفر
    const prompt = PROMPTS[getVerificationStatus(user)] || PROMPTS.unverified;
    showAlert(prompt.title, prompt.message, {
      type: "warning",
      buttons: [
        { text: "لاحقاً", style: "cancel" },
        {
          text: prompt.button,
          // fromProfile: زرار الرجوع أو "تخطي" يرجّعه هنا، مش لخطوات التسجيل
          onPress: () => navigation.navigate(prompt.screen, { fromProfile: true }),
        },
      ],
    });
  }, [user, showAlert, navigation]);

  // بيرجع true لو الحساب موثّق، ولو مش موثّق بيعرض التنبيه ويرجع false
  const requireVerified = useCallback(() => {
    if (getVerificationStatus(user) === "verified") return true;
    showVerificationPrompt();
    return false;
  }, [user, showVerificationPrompt]);

  // بيرجع true لو الخطأ ده سببه التوثيق (وعرض التنبيه)، عشان الشاشة ماتعرضش رسالة تانية
  const handleVerificationError = useCallback(
    (err) => {
      if (!isIdentityVerificationError(err)) return false;
      showVerificationPrompt();
      return true;
    },
    [showVerificationPrompt]
  );

  return { requireVerified, handleVerificationError, showVerificationPrompt };
}
