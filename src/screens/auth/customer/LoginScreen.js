import React, { useContext, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AntDesign from "@expo/vector-icons/AntDesign";

import { AuthContext } from "../../../context/AuthContext";
import { useAppAlert } from "../../../context/AlertContext";
import { loginUser, googleAuth } from "../../../api/auth";
import { isUnverifiedEmailError, startEmailVerification } from "../../../utils/emailVerification";
import { useGoogleAuth } from "../../../hooks/useGoogleAuth";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import BackButton from "../../../components/shared/BackButton";
import { AppColors } from "../../../styles/colors";
const COLORS = {
  background: AppColors.background,
  primary: AppColors.primary,
  primaryLight: AppColors.primarySoft,
  text: AppColors.text,
  textSecondary: AppColors.textMuted,
  border: AppColors.border,
  borderFocus: AppColors.primary,
  inputBg: AppColors.white,
  white: AppColors.white,
};

export default function LoginScreen({ navigation, route }) {
  const role = route?.params?.role || "customer";
  const isCompanion = role === "companion";

  const [email, setEmail] = useState(route?.params?.email || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // كل زرار ليه حالة تحميل لوحده، عشان كلام "جاري..." يظهر على الزرار اللي اتداس بس
  const [loading, setLoading] = useState(false); // الدخول بالإيميل
  const [googleLoading, setGoogleLoading] = useState(false); // الدخول بجوجل
  // وطول ما أي واحد فيهم شغال، الزرارين مقفولين (عشان محدش يدوس الاتنين مع بعض)
  const busy = loading || googleLoading;
  const [focusedField, setFocusedField] = useState(null);

  const { loginWithApiUser } = useContext(AuthContext);
  const { showAlert } = useAppAlert();

  const handleGoogleSuccess = async (idToken) => {
    if (!idToken) return;

    try {
      const response = await googleAuth(idToken, isCompanion ? "stylist" : "client");
      await loginWithApiUser(response);
    } catch (error) {
      setGoogleLoading(false); // إيقاف التحميل فوراً عند حدوث خطأ من السيرفر
      // رقم الخطأ للوج بس، واليوزر يشوف رسالة عربي مفهومة
      if (__DEV__) console.log("Google login error:", error?.response?.status, error?.response?.data);
      showAlert("تعذر تسجيل الدخول", getArabicErrorMessage(error, "فشل تسجيل الدخول بجوجل"), {
        type: "error",
      });
    }
  };

  const handleGoogleError = (err) => {
    setGoogleLoading(false); // ضمان إيقاف التحميل لو حصل إلغاء أو خطأ من الهووك
    // اليوزر قفل نافذة جوجل بنفسه: مش محتاج رسالة
    if (err?.cancelled) return;
    showAlert("تنبيه جوجل", err?.message || "تعذر تسجيل الدخول بجوجل، حاول مرة أخرى.", { type: "warning" });
  };

  const { promptGoogleLogin, isRequestReady } = useGoogleAuth(
    handleGoogleSuccess,
    handleGoogleError
  );

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      showAlert("تنبيه", "يرجى إدخال البريد الإلكتروني وكلمة المرور", {
        type: "warning",
      });
      return;
    }

    if (busy) return;

    setLoading(true);
    try {
      const res = await loginUser(cleanEmail, password);
      await loginWithApiUser(res);
    } catch (error) {
      setLoading(false);
      if (isUnverifiedEmailError(error)) {
        showAlert(
          "الحساب لم يُفعّل بعد",
          "نحتاج إلى التحقق من بريدك الإلكتروني أولاً. سنرسل إليك رمزاً جديداً لتكمل به.",
          {
            type: "warning",
            buttons: [
              { text: "لاحقاً", style: "cancel" },
              {
                text: "إرسال الرمز",
                onPress: () =>
                  startEmailVerification({
                    email: cleanEmail,
                    role: route?.params?.role,
                    navigation,
                    showAlert,
                  }),
              },
            ],
          }
        );
        return;
      }
      showAlert(
        "خطأ",
        getArabicErrorMessage(error, "تعذر إتمام الدخول"),
        { type: "error" }
      );
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    navigation.navigate("ForgotPassword", { email: email.trim().toLowerCase() });
  };

  const inputWrapperStyle = (field) => [
    styles.inputWrapper,
    focusedField === field && styles.inputWrapperFocused,
  ];

  const iconColor = (field) =>
    focusedField === field ? COLORS.primary : COLORS.textSecondary;

  return (
    <SafeAreaView style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <BackButton style={styles.backButton} />

          <Text style={styles.title}>
            {isCompanion ? "مرحباً بك مجدداً، يا مرافقنا!" : "مرحباً بك مجدداً!"}
          </Text>
          <Text style={styles.subtitle}>سجل دخولك لمتابعة رحلة أناقتك</Text>

          <View style={styles.fieldsContainer}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>البريد الإلكتروني</Text>
              <View style={inputWrapperStyle("email")}>
                <Ionicons
                  name="mail-outline"
                  size={20}
                  color={iconColor("email")}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="أدخل بريدك الإلكتروني"
                  placeholderTextColor={AppColors.placeholder}
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  textAlign="left"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>كلمة المرور</Text>
              <View style={inputWrapperStyle("password")}>
                <Ionicons
                  name="lock-closed-outline"
                  size={20}
                  color={iconColor("password")}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="أدخل كلمة المرور"
                  placeholderTextColor={AppColors.placeholder}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textAlign="left"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((v) => !v)}
                  style={styles.eyeButton}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={showPassword ? "eye-outline" : "eye-off-outline"}
                    size={20}
                    color={COLORS.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={styles.forgotContainer}
              activeOpacity={0.7}
              onPress={handleForgotPassword}
            >
              <Text style={styles.forgotText}>نسيت كلمة المرور؟</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.loginButton, busy && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={busy}
            activeOpacity={0.85}
          >
            <Text style={styles.loginButtonText}>
              {loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
            </Text>
          </TouchableOpacity>

          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>أو المتابعة عبر</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={[styles.googleButton, (!isRequestReady || busy) && { opacity: 0.6 }]}
            activeOpacity={0.8}
            onPress={() => {
              if (!busy && isRequestReady) {
                setGoogleLoading(true);
                promptGoogleLogin();
              }
            }}
            disabled={!isRequestReady || busy}
          >
            <AntDesign name="google" size={20} color={COLORS.text} />
            <Text style={styles.googleButtonText}>
              {googleLoading ? "جاري الاتصال بجوجل..." : "المتابعة باستخدام Google"}
            </Text>
          </TouchableOpacity>

          <View style={styles.signupContainer}>
            <Text style={styles.signupText}>ليس لديك حساب؟ </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate(isCompanion ? "RegisterHelper" : "Register")
              }
            >
              <Text style={styles.signupLink}>إنشاء حساب جديد</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.background },
  container: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 40 },
  backButton: { marginTop: 16, marginBottom: 20, alignSelf: "flex-end" },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 8,
    textAlign: "right",
  },
  subtitle: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    marginBottom: 30,
    textAlign: "right",
    lineHeight: 20,
  },
  fieldsContainer: { gap: 16, marginBottom: 8 },
  fieldGroup: { gap: 6 },
  label: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "right",
  },
  inputWrapper: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: COLORS.inputBg,
    borderRadius: 15,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 52,
  },
  inputWrapperFocused: {
    borderColor: COLORS.borderFocus,
    backgroundColor: AppColors.surfaceSoft,
  },
  inputIcon: { marginLeft: 10 },
  input: {
    flex: 1,
    fontSize: 14.5,
    color: COLORS.text,
    height: "100%",
    writingDirection: "ltr",
  },
  eyeButton: { padding: 6 },
  forgotContainer: { alignItems: "flex-start", marginTop: 4 },
  forgotText: { fontSize: 12.5, color: COLORS.primary, fontWeight: "700" },
  loginButton: {
    backgroundColor: COLORS.primary,
    height: 52,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 26,
    marginBottom: 22,
    elevation: 3,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  loginButtonDisabled: { opacity: 0.65 },
  loginButtonText: { color: COLORS.white, fontSize: 15.5, fontWeight: "800" },
  dividerContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { fontSize: 12.5, color: COLORS.textSecondary, fontWeight: "500" },
  googleButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    marginBottom: 24,
  },
  googleButtonText: { fontSize: 14.5, fontWeight: "700", color: COLORS.text },
  signupContainer: {
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
  },
  signupText: { fontSize: 13.5, color: COLORS.textSecondary },
  signupLink: { fontSize: 13.5, color: COLORS.primary, fontWeight: "800" },
});