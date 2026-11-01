import { useEffect } from "react";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import {
  GOOGLE_ANDROID_CLIENT_ID,
  GOOGLE_IOS_CLIENT_ID,
  GOOGLE_WEB_CLIENT_ID,
} from "../config/googleAuthConfig";

// ده سطر مطلوب من مكتبة expo-auth-session نفسها
// عشان تقفل نافذة المتصفح المؤقتة صح بعد ما المستخدمة تسجل دخول
WebBrowser.maybeCompleteAuthSession();

export function useGoogleAuth(onSuccess, onError) {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    androidClientId: GOOGLE_ANDROID_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    webClientId: GOOGLE_WEB_CLIENT_ID,
  });

  useEffect(() => {
    if (response?.type === "success") {
      console.log("[Google OAuth response]", {
        type: response.type,
        paramsKeys: Object.keys(response.params ?? {}),
        authenticationKeys: Object.keys(response.authentication ?? {}),
        hasIdToken: Boolean(response.params?.id_token),
        hasAccessToken: Boolean(
          response.params?.access_token ||
          response.authentication?.accessToken
        ),
        hasCode: Boolean(response.params?.code),
      });

      const idToken =
        response.params?.id_token || response.authentication?.idToken;

      if (idToken) {
        onSuccess(idToken);
      } else {
        onError?.(new Error("لم يتم استلام idToken من جوجل"));
      }
    } else if (response?.type === "error") {
      console.log("[Google OAuth error]", {
        type: response.type,
        error: response.error?.error,
        errorDescription: response.error?.description,
      });
      onError?.(new Error("فشل تسجيل الدخول بجوجل"));
    }
    // لو response?.type === "dismiss" أو "cancel"
    // يبقى المستخدمة قفلت النافذة بنفسها، مش لازم نعمل حاجة
  }, [response]);

  return {
    promptGoogleLogin: () => promptAsync(),
    isRequestReady: !!request,
  };
}