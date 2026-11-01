import React, { useContext } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  StyleSheet,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../../context/AuthContext";

export default function WelcomeScreen({ navigation }) {
  const { enterAsGuest } = useContext(AuthContext);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        
        {/* الشعار المركزي الراقي */}
        <View style={styles.logoContainer}>
          <Ionicons
            name="shirt-outline"
            size={78}
            color="#7C313D"
          />
        </View>

        {/* العنوان والترحيب */}
        <Text style={styles.brandTitle}>Murafiq</Text>
        <Text style={styles.title}>أهلاً بك في منصة مرافق</Text>

        {/* الوصف التعريفي */}
        <Text style={styles.subtitle}>
          وجهتك الأولى لاستشارات المظهر وتنسيق الإطلالات ومرافق التسوق
        </Text>

        {/* زر التصفح كزائر (Primary) */}
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => enterAsGuest()}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryButtonText}>استكشف</Text>
        </TouchableOpacity>

        {/* زر إنشاء حساب عميل (Secondary / Accent) */}
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => navigation.navigate("Register")}
          activeOpacity={0.85}
        >
          <Text style={styles.secondaryButtonText}>ابدأ </Text>
        </TouchableOpacity>

        {/* زر الانضمام كمرافق (Outline) */}
        <TouchableOpacity
          style={styles.outlineButton}
          onPress={() => navigation.navigate("RegisterHelper")}
          activeOpacity={0.85}
        >
          <Text style={styles.outlineButtonText}>انضم إلينا كمرافق تسوق</Text>
        </TouchableOpacity>

        {/* قسم تسجيل الدخول للحسابات المسجلة مسبقاً */}
        <Text style={styles.loginText}>لديك حساب بالفعل؟</Text>
        
        <View style={styles.loginOptions}>
          <TouchableOpacity
            style={styles.loginChip}
            activeOpacity={0.8}
            onPress={() =>
              navigation.navigate("Login", {
                role: "customer",
              })
            }
          >
            <Text style={styles.loginChipText}>عميل</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.loginChip}
            activeOpacity={0.8}
            onPress={() =>
              navigation.navigate("Login", {
                role: "companion",
              })
            }
          >
            <Text style={styles.loginChipText}>مرافق</Text>
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF9F7", // أوف وايت عاجي هادئ
  },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  logoContainer: {
    width: 154,
    height: 154,
    borderRadius: 77,
    backgroundColor: "#FAF7F4", // خلفية دافئة جداً
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: "#ECE5DE",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  brandTitle: {
    fontSize: 34,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontWeight: "700",
    color: "#7C313D", // البورجندي الأساسي
    textAlign: "center",
    letterSpacing: 2,
    marginBottom: 6,
  },
  title: {
    fontSize: 21,
    fontWeight: "800",
    color: "#1F1A1B", // رمادي فحمي داكن
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13.5,
    color: "#6B6264",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 28,
    paddingHorizontal: 12,
  },
  primaryButton: {
    height: 52,
    backgroundColor: "#7C313D", // بورجندي
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15.5,
    fontWeight: "800",
  },
  secondaryButton: {
    height: 52,
    backgroundColor: "#E8DCC4", // بيج كريمي دافئ (Accent)
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  secondaryButtonText: {
    color: "#1F1A1B", // رمادي فحمي للوضوح
    fontSize: 15,
    fontWeight: "800",
  },
  outlineButton: {
    height: 52,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 22,
  },
  outlineButtonText: {
    color: "#1F1A1B",
    fontSize: 14.5,
    fontWeight: "700",
  },
  loginText: {
    textAlign: "center",
    color: "#6B6264",
    fontSize: 12.5,
    marginBottom: 10,
    fontWeight: "600",
  },
  loginOptions: {
    flexDirection: "row-reverse",
    justifyContent: "center",
    gap: 12,
  },
  loginChip: {
    backgroundColor: "#F0E8DC", // شمبانيا بيج هادئ
    paddingVertical: 9,
    paddingHorizontal: 22,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  loginChipText: {
    color: "#7C313D", // بورجندي
    fontWeight: "800",
    fontSize: 13,
  },
});