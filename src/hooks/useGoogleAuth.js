import { useEffect, useState } from "react";
import Constants from "expo-constants";
import { GOOGLE_WEB_CLIENT_ID } from "../config/googleAuthConfig";

/**
 * تسجيل الدخول بجوجل جوه التطبيق نفسه (نافذة اختيار الحساب بتاعة أندرويد، من غير متصفح).
 * المكتبة: @react-native-google-signin/google-signin
 *
 * مهم:
 * - المكتبة دي "native" (جزء من البيلد)، فمش شغالة في Expo Go. بتشتغل في نسخة البيلد بس
 *   (Play أو APK أو development build). في Expo Go الزرار بيعرض رسالة توضيحية.
 * - جوجل بيدّي idToken معمول للـ "Web Client ID" (webClientId تحت)، والسيرفر لازم يكون
 *   GOOGLE_CLIENT_ID عنده هو نفس الـ Web Client ID ده.
 * - لازم يبقى فيه "Android OAuth client" في Google Cloud بنفس الـ package (com.murafiq.app)
 *   وبصمة SHA-1 لكل مفتاح بيتوقّع بيه التطبيق، وإلا بيطلع DEVELOPER_ERROR (كود 10).
 *
 * الاستخدام (زي ما هو في LoginScreen):
 *   const { promptGoogleLogin, isRequestReady } = useGoogleAuth(onSuccess, onError);
 *   onSuccess(idToken) ← نبعته للسيرفر (POST /auth/google)
 *   onError(error)     ← error.message عربي، وerror.cancelled = true لو اليوزر قفل النافذة
 */

// Expo Go مفيهوش المكتبة، ولو عملنا import ليها فيه التطبيق بيقفل. فبنحمّلها بس لو مش Expo Go
const isExpoGo = Constants.executionEnvironment === "storeClient";
let GoogleSigninModule = null;
if (!isExpoGo) {
  try {
    GoogleSigninModule = require("@react-native-google-signin/google-signin");
    GoogleSigninModule.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  } catch (e) {
    if (__DEV__) console.warn("[Google Sign-In] المكتبة مش موجودة في البيلد ده:", e?.message);
    GoogleSigninModule = null;
  }
}

const makeError = (message, extra = {}) => Object.assign(new Error(message), extra);

// بيحوّل أخطاء المكتبة لرسالة عربي مفهومة
const toArabicError = (error) => {
  const { statusCodes } = GoogleSigninModule || {};
  const code = String(error?.code ?? "");
  if (statusCodes && code === String(statusCodes.PLAY_SERVICES_NOT_AVAILABLE)) {
    return makeError("خدمات Google Play غير متاحة أو قديمة على هذا الجهاز. حدّثها من متجر Play ثم حاول مرة أخرى.");
  }
  // 10 = DEVELOPER_ERROR: إعدادات Google Cloud ناقصة (SHA-1 أو الـ client ID)
  if (code === "10" || /DEVELOPER_ERROR/i.test(String(error?.message))) {
    if (__DEV__) console.warn("[Google Sign-In] DEVELOPER_ERROR: راجعي Android OAuth client وبصمة SHA-1 في Google Cloud");
    return makeError("تسجيل الدخول بجوجل غير متاح حالياً. استخدم البريد الإلكتروني وكلمة المرور.");
  }
  return makeError("تعذر تسجيل الدخول بجوجل، حاول مرة أخرى.");
};

export function useGoogleAuth(onSuccess, onError) {
  const [inProgress, setInProgress] = useState(false);

  // نخرج من حساب جوجل المحفوظ أول ما الشاشة تفتح، عشان كل مرة اليوزر يختار الحساب بنفسه
  useEffect(() => {
    GoogleSigninModule?.GoogleSignin.signOut().catch(() => {});
  }, []);

  const promptGoogleLogin = async () => {
    if (!GoogleSigninModule) {
      onError?.(
        makeError(
          isExpoGo
            ? "تسجيل الدخول بجوجل يعمل في نسخة التطبيق المثبّتة فقط، وليس في Expo Go."
            : "تسجيل الدخول بجوجل غير متاح في هذه النسخة."
        )
      );
      return;
    }
    if (inProgress) return;

    const { GoogleSignin, isSuccessResponse } = GoogleSigninModule;
    setInProgress(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();

      if (!isSuccessResponse(response)) {
        // اليوزر قفل نافذة اختيار الحساب: مش خطأ، منعرضش رسالة
        onError?.(makeError("تم إلغاء تسجيل الدخول بجوجل.", { cancelled: true }));
        return;
      }

      const idToken = response.data?.idToken;
      if (!idToken) {
        onError?.(makeError("تعذر تسجيل الدخول بجوجل، حاول مرة أخرى."));
        return;
      }
      onSuccess(idToken);
    } catch (error) {
      if (__DEV__) console.log("[Google Sign-In] error:", error?.code, error?.message);
      onError?.(toArabicError(error));
    } finally {
      setInProgress(false);
    }
  };

  return {
    promptGoogleLogin,
    // الزرار يشتغل لو المكتبة موجودة، أو في Expo Go عشان يعرض الرسالة التوضيحية
    isRequestReady: !inProgress,
  };
}
