import React, { useRef, useState, useEffect, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../../context/AuthContext";
import { useAppAlert } from "../../context/AlertContext";
import { verifyEmail, resendOtp } from "../../api/auth";

import { getArabicErrorMessage } from "../../utils/errorMessages";
const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

export default function OTPScreen({ navigation, route }) {
  const { user, logout } = useContext(AuthContext);
  const { showAlert } = useAppAlert();

  const email = route?.params?.email || user?.email;

  const [code, setCode] = useState(Array(CODE_LENGTH).fill(""));
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const inputsRef = useRef([]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const handleChange = (text, index) => {
    const digit = text.replace(/[^0-9]/g, "").slice(-1);
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);

    if (digit && index < CODE_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e, index) => {
    if (e.nativeEvent.key === "Backspace" && !code[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handleConfirm = async () => {
    const fullCode = code.join("");
    if (fullCode.length < CODE_LENGTH) return;

    if (!email) {
      showAlert("خطأ", "لم يتم العثور على البريد الإلكتروني", { type: "error" });
      return;
    }

    setLoading(true);
    try {
      await verifyEmail(email, fullCode);

      showAlert(
        "تم بنجاح",
        "تم تأكيد الحساب بنجاح، يرجى تسجيل الدخول للمتابعة.",
        {
          type: "success",
          confirmText: "تسجيل الدخول",
          onOk: () => {
            navigation.replace("Login", {
              email: email,
              role: route?.params?.role || "customer",
              fromVerification: true,
            });
          },
        }
      );
    } catch (error) {
      const message =
        getArabicErrorMessage(error, "الكود غير صحيح أو منتهي الصلاحية");
      showAlert("خطأ", message, { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || !email || resending) return;

    setResending(true);
    try {
      await resendOtp(email);
      setSecondsLeft(RESEND_SECONDS);
      setCode(Array(CODE_LENGTH).fill(""));
      inputsRef.current[0]?.focus();
      showAlert("تم الإرسال", "بعتنا رمز جديد على إيميلك. لو مش لاقيه بص في الـ Spam.", {
        type: "success",
      });
    } catch (error) {
      const status = error?.response?.status;
      if (status === 429) {
        // السيرفر بيسمح برمز واحد كل دقيقة
        setSecondsLeft(RESEND_SECONDS);
        showAlert("استنى شوية", "اتبعت رمز من أقل من دقيقة، جرّب تاني بعد العداد ما يخلص.", {
          type: "warning",
        });
      } else if (status === 400 && /already verified/i.test(String(error?.response?.data?.message || ""))) {
        showAlert("الحساب مفعّل بالفعل", "سجّل دخولك بكلمة المرور.", {
          type: "info",
          confirmText: "تسجيل الدخول",
          onOk: () => navigation.replace("Login", { email, role: route?.params?.role }),
        });
      } else {
        showAlert("خطأ", getArabicErrorMessage(error, "فشلت إعادة الإرسال"), { type: "error" });
      }
    } finally {
      setResending(false);
    }
  };

  const isComplete = code.join("").length === CODE_LENGTH;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-forward" size={22} color="#1F1A1B" />
        </TouchableOpacity>

        <View style={styles.centerContainer}>
          <View style={styles.logoContainer}>
            <Text style={styles.brandTitle}>Murafiq</Text>
            <View style={styles.brandUnderline} />
          </View>

          <View style={styles.content}>
            <Text style={styles.title}>تأكيد الحساب</Text>
            <Text style={styles.subtitle}>
              أرسلنا رمز التفعيل المكون من 6 أرقام إلى:{"\n"}
              <Text style={styles.emailText}>{email}</Text>
            </Text>

            <View style={styles.codeRow}>
              {code.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => (inputsRef.current[index] = ref)}
                  style={[styles.codeBox, digit ? styles.codeBoxFilled : null]}
                  value={digit}
                  onChangeText={(text) => handleChange(text, index)}
                  onKeyPress={(e) => handleKeyPress(e, index)}
                  keyboardType="number-pad"
                  maxLength={1}
                  textAlign="center"
                  selectTextOnFocus
                />
              ))}
            </View>

            <Text style={styles.resendHint}>ما وصلكش الرمز؟ بص في الـ Spam أو اطلب رمز جديد.</Text>
            <TouchableOpacity
              style={[styles.resendButton, (secondsLeft > 0 || resending) && styles.resendButtonDisabled]}
              onPress={handleResend}
              disabled={secondsLeft > 0 || resending}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityState={{ disabled: secondsLeft > 0 || resending, busy: resending }}
            >
              {resending ? (
                <ActivityIndicator size="small" color="#7C313D" />
              ) : (
                <>
                  <Ionicons
                    name="refresh"
                    size={15}
                    color={secondsLeft > 0 ? "#A89F97" : "#7C313D"}
                  />
                  <Text style={[styles.resendText, secondsLeft > 0 && styles.resendTextDisabled]}>
                    {secondsLeft > 0
                      ? `إعادة الإرسال بعد ${secondsLeft} ثانية`
                      : "إعادة إرسال الرمز"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.bottomSection}>
          <TouchableOpacity
            style={[
              styles.confirmButton,
              (!isComplete || loading) && styles.confirmButtonDisabled,
            ]}
            onPress={handleConfirm}
            disabled={!isComplete || loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.confirmButtonText}>تأكيد</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={async () => {
              if (logout) await logout();
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.logoutText}>إلغاء وتسجيل الخروج</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  resendHint: {
    fontSize: 12.5,
    color: "#6B6264",
    textAlign: "center",
    marginTop: 22,
    marginBottom: 10,
  },
  resendButton: {
    alignSelf: "center",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: "#7C313D",
    backgroundColor: "#FFFFFF",
  },
  resendButtonDisabled: { borderColor: "#ECE5DE" },
  container: {
    flex: 1,
    backgroundColor: "#FBF9F7",
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 22,
    marginTop: Platform.OS === "android" ? 36 : 14,
    alignSelf: "flex-end",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 32,
  },
  brandTitle: {
    fontSize: 40,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontWeight: "800",
    color: "#7C313D",
    letterSpacing: 2,
    textAlign: "center",
  },
  brandUnderline: {
    width: 44,
    height: 3,
    backgroundColor: "#DFCEB4",
    borderRadius: 2,
    marginTop: 6,
  },
  content: {
    alignItems: "center",
    width: "100%",
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1F1A1B",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13.5,
    color: "#6B6264",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 16,
  },
  emailText: {
    color: "#7C313D",
    fontWeight: "700",
  },
  codeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 18,
    paddingHorizontal: 6,
  },
  codeBox: {
    width: 48,
    height: 58,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#ECE5DE",
    backgroundColor: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    color: "#1F1A1B",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  codeBoxFilled: {
    borderColor: "#7C313D",
    backgroundColor: "#FAF7F4",
  },
  resendText: {
    textAlign: "center",
    color: "#7C313D",
    fontWeight: "700",
    fontSize: 13.5,
  },
  resendTextDisabled: {
    color: "#A89F97",
    fontWeight: "500",
  },
  bottomSection: {
    paddingBottom: 28,
  },
  confirmButton: {
    backgroundColor: "#7C313D",
    borderRadius: 16,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 22,
    marginBottom: 12,
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  confirmButtonDisabled: {
    opacity: 0.5,
  },
  confirmButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15.5,
  },
  logoutButton: {
    paddingVertical: 8,
    alignItems: "center",
  },
  logoutText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "700",
  },
});