import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAppAlert } from "../../context/AlertContext";
import { forgotPassword } from "../../api/auth";

import { getArabicErrorMessage } from "../../utils/errorMessages";
import BackButton from "../../components/shared/BackButton";
import { AppColors } from "../../styles/colors";
export default function ForgotPasswordScreen({ navigation, route }) {
  const [email, setEmail] = useState(route?.params?.email || "");
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);

  const { showAlert } = useAppAlert();

  const handleSendCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      showAlert("تنبيه", "يرجى كتابة البريد الإلكتروني المسجل به الحساب.", {
        type: "warning",
      });
      return;
    }

    setLoading(true);
    try {
      await forgotPassword(cleanEmail);
      showAlert(
        "تم الإرسال",
        "إذا كان الحساب مسجلاً لدينا، فستصلك رسالة تحتوي على كود إعادة التعيين.",
        {
          type: "success",
          confirmText: "إدخال الرمز",
          onOk: () => {
            navigation.navigate("ResetPassword", { email: cleanEmail });
          },
        }
      );
    } catch (error) {
      const msg =
        getArabicErrorMessage(error, "تعذر إرسال الكود، يرجى المحاولة لاحقاً");
      showAlert("خطأ", msg, { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <BackButton style={styles.backButton} />

      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Ionicons name="key-outline" size={34} color={AppColors.primary} />
        </View>

        <Text style={styles.title}>نسيت كلمة المرور؟</Text>
        <Text style={styles.subtitle}>
          لا تقلق، أدخل بريدك الإلكتروني وسنرسل لك رمزاً لتتمكن من استعادة حسابك.
        </Text>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>البريد الإلكتروني</Text>
          <View style={[styles.inputWrapper, focused && styles.inputWrapperFocused]}>
            <Ionicons name="mail-outline" size={19} color={focused ? AppColors.primary : AppColors.textSubtle} />
            <TextInput
              placeholder="name@example.com"
              placeholderTextColor={AppColors.placeholder}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              style={styles.input}
              textAlign="left"
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.submitButton, loading && styles.submitButtonDisabled]}
          onPress={handleSendCode}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color={AppColors.white} size="small" />
          ) : (
            <Text style={styles.submitText}>إرسال رمز التحقق</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  backButton: { marginHorizontal: 22, marginTop: Platform.OS === "android" ? 36 : 14, alignSelf: "flex-end" },
  content: { paddingHorizontal: 24, paddingTop: 40, alignItems: "center" },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: AppColors.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: AppColors.primaryBorderDeep,
  },
  title: { fontSize: 24, fontWeight: "800", color: AppColors.text, marginBottom: 8, textAlign: "center" },
  subtitle: { fontSize: 13.5, color: AppColors.textMuted, textAlign: "center", lineHeight: 22, marginBottom: 30, paddingHorizontal: 10 },
  inputContainer: { width: "100%", marginBottom: 24 },
  label: { fontSize: 13.5, fontWeight: "700", color: AppColors.text, marginBottom: 7, textAlign: "right" },
  inputWrapper: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 16,
    height: 52,
    paddingHorizontal: 14,
  },
  inputWrapperFocused: { borderColor: AppColors.primary, backgroundColor: AppColors.surfaceSoft },
  input: { flex: 1, height: "100%", fontSize: 14.5, color: AppColors.text, paddingHorizontal: 10, writingDirection: "ltr", outlineWidth: 0 },
  submitButton: {
    width: "100%",
    height: 52,
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  submitButtonDisabled: { opacity: 0.65 },
  submitText: { color: AppColors.white, fontSize: 15.5, fontWeight: "800" },
});