import React, { useState, useContext } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../../../context/AuthContext";
import { useAppAlert } from "../../../context/AlertContext";
import { register } from "../../../api/auth";
import { isEmailTakenError, startEmailVerification } from "../../../utils/emailVerification";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
export default function RegisterHelperScreen({ navigation }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [loading, setLoading] = useState(false);

  const { loginWithApiUser } = useContext(AuthContext);
  const { showAlert } = useAppAlert();

  const validateEmail = (rawEmail) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(rawEmail);
  };

  const isPasswordStrong = (pwd) => {
    return pwd.length >= 8 && /[a-zA-Z]/.test(pwd) && /[0-9]/.test(pwd);
  };

  const handleRegister = async () => {
    const trimmedName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    // 1. التحقق من الحقول الفارغة
    if (!trimmedName || !cleanEmail || !password || !confirmPassword) {
      showAlert("تنبيه", "يرجى استكمال جميع البيانات المطلوبة للمتابعة.", {
        type: "warning",
      });
      return;
    }

    // 2. التحقق من صحة الاسم
    if (trimmedName.split(" ").filter(Boolean).length < 2) {
      showAlert("تنبيه", "يرجى إدخال الاسم بالكامل (الاسم الأول واسم العائلة).", {
        type: "warning",
      });
      return;
    }

    // 3. التحقق من صيغة البريد الإلكتروني
    if (!validateEmail(cleanEmail)) {
      showAlert(
        "صيغة غير صحيحة",
        "يرجى إدخال بريد إلكتروني صالح بالإنجليزية (مثل: name@example.com).",
        { type: "warning" }
      );
      return;
    }

    // 4. التحقق من قوة كلمة المرور
    if (!isPasswordStrong(password)) {
      showAlert(
        "كلمة مرور ضعيفة",
        "يجب أن تتكون كلمة المرور من 8 خانات على الأقل، وتحتوي على أحرف وأرقام باللغة الإنجليزية.",
        { type: "warning" }
      );
      return;
    }

    // 5. التحقق من تطابق كلمتي المرور
    if (password !== confirmPassword) {
      showAlert("عدم تطابق", "كلمتا المرور غير متطابقتين، يرجى إعادة التأكد.", {
        type: "warning",
      });
      return;
    }

    setLoading(true);
    try {
      const response = await register(
        trimmedName,
        cleanEmail,
        password,
        confirmPassword,
        "stylist"
      );

      const token =
        response?.data?.token ||
        response?.data?.accessToken ||
        response?.token ||
        response?.data?.data?.token;
      const newUser = response?.data?.user || response?.data?.data?.user || response?.user;

      if (token && loginWithApiUser) {
        await loginWithApiUser({ user: newUser, token });
      }

      showAlert(
        "أهلاً بك معنا كمرافق",
        "تم إنشاء حسابك بنجاح، يرجى تأكيد الرمز المرسل لبريدك الإلكتروني.",
        {
          type: "success",
          confirmText: "متابعة لتأكيد الرمز",
          onOk: () => {
            navigation.navigate("OTP", {
              email: cleanEmail,
              password,
              role: "stylist",
            });
          },
        }
      );
    } catch (error) {
      if (isEmailTakenError(error)) {
        showAlert(
          "الإيميل ده متسجل قبل كده",
          "لو سجّلت قبل كده وما كمّلتش رمز التفعيل، نقدر نبعتلك رمز جديد. ولو حسابك مفعّل، سجّل دخولك.",
          {
            type: "warning",
            buttons: [
              {
                text: "تسجيل الدخول",
                style: "cancel",
                onPress: () => navigation.navigate("Login", { email: cleanEmail, role: "stylist" }),
              },
              {
                text: "إرسال رمز جديد",
                onPress: () =>
                  startEmailVerification({
                    email: cleanEmail,
                    role: "stylist",
                    navigation,
                    showAlert,
                  }),
              },
            ],
          }
        );
        return;
      }
      const message =
        getArabicErrorMessage(error, "تعذر إنشاء الحساب في الوقت الحالي، يرجى المحاولة لاحقاً.");
      showAlert("تعذر التسجيل", message, { type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const getInputWrapperStyle = (fieldName) => [
    styles.inputWrapper,
    focusedField === fieldName && styles.inputWrapperFocused,
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* زر الرجوع */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-forward" size={22} color="#1F1A1B" />
        </TouchableOpacity>

        {/* العناوين */}
        <Text style={styles.title}>انضم كمنسق مظهر (مُرافق)</Text>
        <Text style={styles.subtitle}>
          قدّم خبرتك في تنسيق الإطلالات والأزياء وساعد العملاء في الظهور بأفضل مظهر
        </Text>

        {/* خانة الاسم */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>الاسم بالكامل</Text>
          <View style={getInputWrapperStyle("name")}>
            <Ionicons
              name="person-outline"
              size={19}
              color={focusedField === "name" ? "#7C313D" : "#8A8183"}
            />
            <TextInput
              placeholder="مثال: كريم محمود"
              placeholderTextColor="#A89F97"
              value={name}
              onChangeText={setName}
              onFocus={() => setFocusedField("name")}
              onBlur={() => setFocusedField(null)}
              style={[styles.input, styles.arabicInput]}
              textAlign="right"
            />
          </View>
        </View>

        {/* خانة البريد الإلكتروني */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>البريد الإلكتروني </Text>
          <View style={getInputWrapperStyle("email")}>
            <Ionicons
              name="mail-outline"
              size={19}
              color={focusedField === "email" ? "#7C313D" : "#8A8183"}
            />
            <TextInput
              placeholder="stylist@example.com"
              placeholderTextColor="#A89F97"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocusedField("email")}
              onBlur={() => setFocusedField(null)}
              style={[styles.input, styles.englishInput]}
              textAlign="left"
            />
          </View>
        </View>

        {/* خانة كلمة المرور */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>كلمة المرور</Text>
          <View style={getInputWrapperStyle("password")}>
            <Ionicons
              name="lock-closed-outline"
              size={19}
              color={focusedField === "password" ? "#7C313D" : "#8A8183"}
            />
            <TextInput
              placeholder="8 خانات على الأقل (أحرف وأرقام)"
              placeholderTextColor="#A89F97"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocusedField("password")}
              onBlur={() => setFocusedField(null)}
              style={[styles.input, styles.englishInput]}
              textAlign="left"
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              activeOpacity={0.7}
              style={styles.eyeBtn}
            >
              <Ionicons
                name={showPassword ? "eye-outline" : "eye-off-outline"}
                size={20}
                color={showPassword ? "#7C313D" : "#8A8183"}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* خانة تأكيد كلمة المرور */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>تأكيد كلمة المرور</Text>
          <View style={getInputWrapperStyle("confirmPassword")}>
            <Ionicons
              name="shield-checkmark-outline"
              size={19}
              color={focusedField === "confirmPassword" ? "#7C313D" : "#8A8183"}
            />
            <TextInput
              placeholder="أعد إدخال كلمة المرور للتأكيد"
              placeholderTextColor="#A89F97"
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              autoCorrect={false}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              onFocus={() => setFocusedField("confirmPassword")}
              onBlur={() => setFocusedField(null)}
              style={[styles.input, styles.englishInput]}
              textAlign="left"
            />
            <TouchableOpacity
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              activeOpacity={0.7}
              style={styles.eyeBtn}
            >
              <Ionicons
                name={showConfirmPassword ? "eye-outline" : "eye-off-outline"}
                size={20}
                color={showConfirmPassword ? "#7C313D" : "#8A8183"}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* زر إنشاء الحساب */}
        <TouchableOpacity
          style={[styles.registerButton, loading && styles.registerButtonDisabled]}
          onPress={handleRegister}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.registerText}>متابعة التسجيل كمرافق</Text>
          )}
        </TouchableOpacity>

        {/* رابط تسجيل الدخول */}
        <View style={styles.loginContainer}>
          <Text style={styles.loginText}>لديك حساب بالفعل؟ </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => navigation.navigate("Login", { role: "stylist" })}
          >
            <Text style={styles.loginLink}>تسجيل الدخول</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF9F7",
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 40,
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
    marginBottom: 20,
    alignSelf: "flex-end",
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#1F1A1B",
    marginBottom: 8,
    textAlign: "right",
  },
  subtitle: {
    fontSize: 13.5,
    color: "#6B6264",
    marginBottom: 28,
    lineHeight: 22,
    textAlign: "right",
  },
  inputContainer: {
    marginBottom: 18,
  },
  label: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1F1A1B",
    marginBottom: 7,
    textAlign: "right",
  },
  inputWrapper: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 16,
    height: 52,
    paddingHorizontal: 14,
  },
  inputWrapperFocused: {
    borderColor: "#7C313D",
    backgroundColor: "#FAF7F4",
  },
  input: {
    flex: 1,
    height: "100%",
    fontSize: 14.5,
    color: "#1F1A1B",
    paddingHorizontal: 10,
    outlineWidth: 0,
  },
  arabicInput: {
    writingDirection: "rtl",
  },
  englishInput: {
    writingDirection: "ltr",
  },
  eyeBtn: {
    padding: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  registerButton: {
    height: 52,
    backgroundColor: "#7C313D",
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  registerButtonDisabled: {
    opacity: 0.65,
  },
  registerText: {
    color: "#FFFFFF",
    fontSize: 15.5,
    fontWeight: "800",
  },
  loginContainer: {
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 26,
  },
  loginText: {
    color: "#6B6264",
    fontSize: 13.5,
  },
  loginLink: {
    color: "#7C313D",
    fontSize: 13.5,
    fontWeight: "800",
    marginRight: 4,
  },
});