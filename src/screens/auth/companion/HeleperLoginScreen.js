import React, { useState, useContext } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../../../context/AuthContext";
import AntDesign from "@expo/vector-icons/AntDesign";
import { SafeAreaView } from "react-native-safe-area-context";

const COLORS = {
  background: "#FFFFFF",
  primary: "#E7A2C0",
  primaryLight: "#FCE7F3",
  text: "#1A1A1A",
  textSecondary: "#9CA3AF",
  border: "#F3F4F6",
  borderFocus: "#F9A8D4",
  inputBg: "#F9FAFB",
  white: "#FFFFFF",
};

const cities = [
  "سوهاج",
  "القاهرة",
  "الإسكندرية",
  "أسوان",
  "الجيزة",
  "الأقصر",
  "المنصورة",
  "طنطا",
  "الزقازيق",
  "الإسماعيلية",
  "السادس من أكتوبر",
];

export default function LoginScreen({ navigation }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [focusedField, setFocusedField] = useState(null);
  const [location, setLocation] = useState("");
  const { login } = useContext(AuthContext);

  const handleLogin = async () => {
    if (!name.trim()) {
      Alert.alert("خطأ", "يرجى إدخال الاسم");
      return;
    }
    if (!email.trim() || !password.trim()) {
      Alert.alert("خطأ", "يرجى ملء جميع الحقول المطلوبة");
      return;
    }
    setLoading(true);
    try {
      await login(email, password, name, location);
    } catch (error) {
      Alert.alert("خطأ", "البريد الإلكتروني أو كلمة المرور غير صحيحة");
    } finally {
      setLoading(false);
    }
  };

  const inputWrapperStyle = (fieldName) => [
    styles.inputWrapper,
    focusedField === fieldName && styles.inputWrapperFocused,
  ];

  const filteredCities = cities.filter((city) =>
    city.includes(location.trim())
  );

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
        {/* زر الرجوع */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-forward" size={24} color={COLORS.text} />
        </TouchableOpacity>

        {/* العنوان */}
        <Text style={styles.title}>مرحباً بك مجدداً!</Text>
        <Text style={styles.subtitle}>سجل دخولك لمتابعة رحلة أناقتك</Text>

        <View style={styles.fieldsContainer}>
          {/* ── خانة الاسم ── */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>الاسم</Text>
            <View style={inputWrapperStyle("name")}>
              <Ionicons
                name="person-outline"
                size={20}
                color={focusedField === "name" ? COLORS.primary : COLORS.textSecondary}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="أدخل اسمك"
                placeholderTextColor={COLORS.textSecondary}
                value={name}
                onChangeText={setName}
                onFocus={() => setFocusedField("name")}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
              />
            </View>
          </View>

          {/* ── خانة البريد الإلكتروني ── */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>البريد الإلكتروني</Text>
            <View style={inputWrapperStyle("email")}>
              <Ionicons
                name="mail-outline"
                size={20}
                color={focusedField === "email" ? COLORS.primary : COLORS.textSecondary}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="أدخل بريدك الإلكتروني"
                placeholderTextColor={COLORS.textSecondary}
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textAlign="right"
              />
            </View>
          </View>

          {/* ── خانة كلمة المرور ── */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>كلمة المرور</Text>
            <View style={inputWrapperStyle("password")}>
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={focusedField === "password" ? COLORS.primary : COLORS.textSecondary}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="أدخل كلمة المرور"
                placeholderTextColor={COLORS.textSecondary}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField("password")}
                onBlur={() => setFocusedField(null)}
                secureTextEntry={!showPassword}
                textAlign="right"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showPassword ? "eye-outline" : "eye-off-outline"}
                  size={20}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* نسيت كلمة المرور */}
          <TouchableOpacity style={styles.forgotContainer}>
            <Text style={styles.forgotText}>نسيت كلمة المرور؟</Text>
          </TouchableOpacity>

          {/* ── خانة المدينة / الموقع ── */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>المدينة / المحافظة</Text>
            <View style={inputWrapperStyle("location")}>
              <Ionicons
                name="location-outline"
                size={20}
                color={focusedField === "location" ? COLORS.primary : COLORS.textSecondary}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="اختر أو اكتب مدينتك"
                placeholderTextColor={COLORS.textSecondary}
                value={location}
                onChangeText={setLocation}
                onFocus={() => setFocusedField("location")}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
              />
            </View>

            {location.length > 0 && filteredCities.length > 0 && (
              <View style={styles.dropdown}>
                {filteredCities.map((city) => (
                  <TouchableOpacity
                    key={city}
                    style={styles.cityItem}
                    onPress={() => setLocation(city)}
                  >
                    <Text style={styles.cityItemText}>{city}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* زر تسجيل الدخول */}
        <TouchableOpacity
          style={[styles.loginButton, loading && styles.loginButtonDisabled]}
          onPress={handleLogin}
          disabled={loading}
          activeOpacity={0.85}
        >
          <Text style={styles.loginButtonText}>
            {loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
          </Text>
        </TouchableOpacity>

        {/* فاصل أو المتابعة باستخدام */}
        <View style={styles.dividerContainer}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>أو المتابعة عبر</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* زر Google */}
        <TouchableOpacity style={styles.googleButton} activeOpacity={0.8}>
          <AntDesign name="google" size={22} color="black" />
          <Text style={styles.googleButtonText}>المتابعة باستخدام Google</Text>
        </TouchableOpacity>

        {/* رابط التسجيل */}
        <View style={styles.signupContainer}>
          <Text style={styles.signupText}>ليس لديك حساب؟ </Text>
          <TouchableOpacity onPress={() => navigation.navigate("Register")}>
            <Text style={styles.signupLink}>إنشاء حساب جديد</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  backButton: {
    marginTop: 16,
    marginBottom: 24,
    width: 40,
    height: 40,
    justifyContent: "center",
    alignSelf: "flex-end",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 8,
    textAlign: "right",
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 30,
    textAlign: "right",
  },
  fieldsContainer: {
    gap: 16,
    marginBottom: 8,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "right",
  },
  inputWrapper: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: COLORS.inputBg,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 54,
  },
  inputWrapperFocused: {
    borderColor: COLORS.borderFocus,
    backgroundColor: "#FFF5F9",
  },
  inputIcon: {
    marginLeft: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    height: "100%",
    outlineWidth: 0,
  },
  eyeButton: {
    padding: 6,
  },
  forgotContainer: {
    alignItems: "flex-start",
    marginTop: 4,
  },
  forgotText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: "700",
  },
  loginButton: {
    backgroundColor: COLORS.primary,
    height: 54,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 26,
    marginBottom: 24,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "800",
  },
  dividerContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },
  googleButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 54,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    marginBottom: 26,
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  signupContainer: {
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
  },
  signupText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  signupLink: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: "800",
  },
  dropdown: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    marginTop: 6,
    elevation: 3,
  },
  cityItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  cityItemText: {
    textAlign: "right",
    fontSize: 14,
    color: COLORS.text,
  },
});