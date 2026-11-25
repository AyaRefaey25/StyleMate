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
              <Ionicons name="person-outline" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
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
              <Ionicons name="briefcase-outline" size={18} color="#7C313D" style={{ marginLeft: 8 }} />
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
    backgroundColor: "#FBF9F7",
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
    backgroundColor: "#FAF7F4",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
    borderWidth: 1.5,
    borderColor: "#ECE5DE",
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
    color: "#7C313D",
    letterSpacing: 1.5,
  },
  accentLine: {
    width: 24,
    height: 2,
    backgroundColor: "#DFCEB4",
    borderRadius: 2,
    marginTop: 6,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1F1A1B",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13,
    color: "#6B6264",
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
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  outlineButtonText: {
    color: "#1F1A1B",
    fontSize: 14,
    fontWeight: "700",
  },
  primaryButton: {
    flex: 1,
    height: 50,
    backgroundColor: "#7C313D",
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  secondaryButton: {
    width: "100%",
    height: 50,
    backgroundColor: "#F2ECE4",
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  secondaryButtonText: {
    color: "#1F1A1B",
    fontSize: 14,
    fontWeight: "700",
  },
  footerLinksContainer: {
    alignItems: "center",
    marginTop: 4,
  },
  linkText: {
    fontSize: 12.5,
    color: "#6B6264",
  },
  linkBold: {
    color: "#7C313D",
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
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F1A1B",
    marginBottom: 6,
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 12.5,
    color: "#6B6264",
    textAlign: "center",
    marginBottom: 22,
  },
  modalButtonPrimary: {
    flexDirection: "row-reverse",
    width: "100%",
    height: 48,
    backgroundColor: "#7C313D",
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  modalButtonPrimaryText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  modalButtonSecondary: {
    flexDirection: "row-reverse",
    width: "100%",
    height: 48,
    backgroundColor: "#FAF7F4",
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  modalButtonSecondaryText: {
    color: "#7C313D",
    fontSize: 14,
    fontWeight: "800",
  },
  modalCloseButton: {
    paddingVertical: 8,
  },
  modalCloseText: {
    color: "#6B6264",
    fontSize: 13,
    fontWeight: "700",
  },
});