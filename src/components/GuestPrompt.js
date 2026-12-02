import React, { useContext } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../context/AuthContext";
import { AppColors } from "../styles/colors";

const DEFAULT_TITLE = "سجّل دخولك للمتابعة";
const DEFAULT_MESSAGE =
  "أنشئ حساباً أو سجّل الدخول لتستفيد من كل ميزات منصة مرافق.";

/**
 * شاشة تظهر للضيف بدل الصفحات المحمية.
 * زر الدخول بيطلّع الضيف من وضع الضيف، فيرجع الـ Navigator لشاشة Welcome
 * وهناك يختار إنشاء حساب أو تسجيل الدخول.
 *
 * props:
 *  - title / message / icon: نص وأيقونة مخصصة لكل قسم
 *  - onBack: زر رجوع (اختياري)
 */
export default function GuestPrompt({
  title = DEFAULT_TITLE,
  message = DEFAULT_MESSAGE,
  icon = "lock-closed-outline",
  onBack,
}) {
  const { exitGuest } = useContext(AuthContext);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconOval}>
          <Ionicons name={icon} size={40} color={AppColors.primary} />
          <View style={styles.accentLine} />
        </View>

        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{message}</Text>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => exitGuest()}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryButtonText}>تسجيل الدخول / إنشاء حساب</Text>
        </TouchableOpacity>

        {onBack ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            activeOpacity={0.7}
          >
            <Text style={styles.backButtonText}>رجوع</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

/**
 * يلف أي شاشة أو Navigator: الضيف يشوف GuestPrompt، وباقي المستخدمين يشوفوا الأصل.
 * استخدمه مرة واحدة خارج أي component:
 *   export default withGuestGuard(MyStack, { title, message, icon });
 */
export const withGuestGuard = (Screen, options = {}) => {
  const Guarded = (props) => {
    const { isGuest } = useContext(AuthContext);

    if (isGuest) {
      const canGoBack = props.navigation?.canGoBack?.();
      return (
        <GuestPrompt
          {...options}
          onBack={canGoBack ? () => props.navigation.goBack() : undefined}
        />
      );
    }

    return <Screen {...props} />;
  };

  Guarded.displayName = `withGuestGuard(${Screen.displayName || Screen.name || "Screen"})`;
  return Guarded;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  iconOval: {
    width: 130,
    height: 160,
    borderRadius: 70,
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1.5,
    borderColor: AppColors.border,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  accentLine: {
    width: 24,
    height: 2,
    backgroundColor: AppColors.gold,
    borderRadius: 2,
    marginTop: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: AppColors.text,
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13,
    color: AppColors.textMuted,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 28,
    paddingHorizontal: 10,
  },
  primaryButton: {
    width: "100%",
    height: 50,
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  primaryButtonText: {
    color: AppColors.white,
    fontSize: 14,
    fontWeight: "800",
  },
  backButton: {
    paddingVertical: 14,
  },
  backButtonText: {
    color: AppColors.textMuted,
    fontSize: 13,
    fontWeight: "700",
  },
});