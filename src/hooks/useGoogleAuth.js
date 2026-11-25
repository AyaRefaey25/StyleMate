import { useEffect, useRef } from "react";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import {
  GOOGLE_ANDROID_CLIENT_ID,
  GOOGLE_IOS_CLIENT_ID,
  GOOGLE_WEB_CLIENT_ID,
} from "../config/googleAuthConfig";

// لإغلاق نافذة المتصفح والعودة للتطبيق تلقائياً بعد المصادقة
WebBrowser.maybeCompleteAuthSession();

// ضبط الـ redirectUri بالصيغة الصحيحة (شرطة مائلة واحدة بعد الـ scheme)
const redirectUri = makeRedirectUri({
  native: "com.murafiq.app:/oauthredirect",
});

export function useGoogleAuth(onSuccess, onError) {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    androidClientId: GOOGLE_ANDROID_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    webClientId: GOOGLE_WEB_CLIENT_ID,
    redirectUri,
  });

  // مرجع لمنع تكرار إرسال التوكن لو الـ useEffect اشتغل مرتين وراء بعض
  const hasProcessedRef = useRef(false);

useEffect(() => {
  if (!response) return;

  if (response.type === "success") {
    if (hasProcessedRef.current) return;
    const idToken =
      response.params?.id_token || response.authentication?.idToken;
    if (idToken) {
      hasProcessedRef.current = true;
      onSuccess(idToken);
    } else {
      onError?.(new Error("no idToken: " + JSON.stringify(response.params)));
    }
  } else {
    // error / dismiss / cancel / locked
    console.log("[Google OAuth]", response.type, response.error);
    onError?.(new Error(`google response: ${response.type}`));
  }
}, [response]);

  // دالة لفتح نافذة جوجل مع إعادة تعيين الـ Ref عشان لو المستخدم حب يسجل تاني بعد تسجيل الخروج
  const handlePromptLogin = () => {
    hasProcessedRef.current = false;
    promptAsync({ redirectUri });
  };

  return {
    promptGoogleLogin: handlePromptLogin,
    isRequestReady: !!request,
    redirectUri,
  };
}