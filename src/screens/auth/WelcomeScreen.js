import React, { useContext, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../../context/AuthContext";
import { AppColors } from "../../styles/colors";

export default function WelcomeScreen({ navigation }) {
  const { enterAsGuest } = useContext(AuthContext);
  const [roleModalVisible, setRoleModalVisible] = useState(false);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        
        {/* العنصر البيضاوي الأنيق وبداخله شعار مرافق */}
        <View style={styles.heroOvalContainer}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandBadgeTitle}>Murafiq</Text>
            <View style={styles.accentLine} />
          </View>
        </View>

        {/* العنوان والترحيب */}
        <Text style={styles.title}>احصل علي  أفضل الإطلالات</Text>

        {/* الوصف التعريفي */}
        <Text style={styles.subtitle}>
          وجهتك الأولى لاستشارات المظهر وتنسيق الإطلالات ومرافق التسوق بأعلى معايير الأناقة.
        </Text>

        {/* أزرار التسجيل والدخول الرئيسية */}
        <View style={styles.buttonsRow}>
          {/* زرار إنشاء حساب */}
          <TouchableOpacity
            style={styles.outlineButton}
            onPress={() => navigation.navigate("Register")}
            activeOpacity={0.85}
          >
            <Text style={styles.outlineButtonText}>إنشاء حساب</Text>
          </TouchableOpacity>

          {/* زرار تسجيل الدخول - يفتح نافذة اختيار الدور (عميل أو مرافق) */}
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => setRoleModalVisible(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryButtonText}>تسجيل الدخول</Text>
          </TouchableOpacity>
        </View>

        {/* زرار استكشف كضيف */}
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => enterAsGuest()}
          activeOpacity={0.85}
        >
          <Text style={styles.secondaryButtonText}>استمر كضيف</Text>
        </TouchableOpacity>

        {/* خيار الانضمام كمرافق */}
        <View style={styles.footerLinksContainer}>
          <TouchableOpacity
            onPress={() => navigation.navigate("RegisterHelper")}
            activeOpacity={0.7}
          >
            <Text style={styles.linkText}>هل تبحث عن عمل؟ <Text style={styles.linkBold}>انضم إلينا كمرافق تسوق</Text></Text>
          </TouchableOpacity>
        </View>

      </View>

      {/* نافذة منبثقة (Modal) راقية لاختيار نوع تسجيل الدخول (عميل أو مرافق) */}
      <Modal
        visible={roleModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setRoleModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>اختر نوع الحساب</Text>
            <Text style={styles.modalSubtitle}>حدد طريقتك لتسجيل الدخول إلى منصة مرافق</Text>

            <TouchableOpacity
              style={styles.modalButtonPrimary}
              onPress={() => {
                setRoleModalVisible(false);
                navigation.navigate("Login", { role: "customer" });
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="person-outline" size={18} color={AppColors.white} style={{ marginLeft: 8 }} />
              <Text style={styles.modalButtonPrimaryText}>  عميل</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalButtonSecondary}
              onPress={() => {
                setRoleModalVisible(false);
                navigation.navigate("Login", { role: "companion" });
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="briefcase-outline" size={18} color={AppColors.primary} style={{ marginLeft: 8 }} />
              <Text style={styles.modalButtonSecondaryText}>  مرافق  </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setRoleModalVisible(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.modalCloseText}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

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
  heroOvalContainer: {
    width: 210,
    height: 270,
    borderRadius: 110,
    backgroundColor: AppColors.surfaceSoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
    borderWidth: 1.5,
    borderColor: AppColors.border,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  brandBadge: {
    alignItems: "center",
    justifyContent: "center",
  },
  brandBadgeTitle: {
    fontSize: 38,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontWeight: "700",
    color: AppColors.primary,
    letterSpacing: 1.5,
  },
  accentLine: {
    width: 24,
    height: 2,
    backgroundColor: AppColors.gold,
    borderRadius: 2,
    marginTop: 6,
  },
  title: {
    fontSize: 24,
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
  buttonsRow: {
    flexDirection: "row-reverse",
    gap: 12,
    width: "100%",
    marginBottom: 12,
  },
  outlineButton: {
    flex: 1,
    height: 50,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  outlineButtonText: {
    color: AppColors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  primaryButton: {
    flex: 1,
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
  secondaryButton: {
    width: "100%",
    height: 50,
    backgroundColor: AppColors.border,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  secondaryButtonText: {
    color: AppColors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  footerLinksContainer: {
    alignItems: "center",
    marginTop: 4,
  },
  linkText: {
    fontSize: 12.5,
    color: AppColors.textMuted,
  },
  linkBold: {
    color: AppColors.primary,
    fontWeight: "800",
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(31, 26, 27, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContent: {
    width: "100%",
    backgroundColor: AppColors.white,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: AppColors.text,
    marginBottom: 6,
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 12.5,
    color: AppColors.textMuted,
    textAlign: "center",
    marginBottom: 22,
  },
  modalButtonPrimary: {
    flexDirection: "row-reverse",
    width: "100%",
    height: 48,
    backgroundColor: AppColors.primary,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  modalButtonPrimaryText: {
    color: AppColors.white,
    fontSize: 14,
    fontWeight: "800",
  },
  modalButtonSecondary: {
    flexDirection: "row-reverse",
    width: "100%",
    height: 48,
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  modalButtonSecondaryText: {
    color: AppColors.primary,
    fontSize: 14,
    fontWeight: "800",
  },
  modalCloseButton: {
    paddingVertical: 8,
  },
  modalCloseText: {
    color: AppColors.textMuted,
    fontSize: 13,
    fontWeight: "700",
  },
});