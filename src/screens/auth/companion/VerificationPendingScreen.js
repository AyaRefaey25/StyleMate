import React, { useContext } from "react";
import { AuthContext } from "../../../context/AuthContext";

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
} from "react-native";

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import Fontisto from "@expo/vector-icons/Fontisto";

export default function VerificationPendingScreen() {
  const { updateProfileLocal, __simulateAdminApprove } = useContext(AuthContext);

  const handleContinue = () => {
    updateProfileLocal({ onboardingComplete: true });
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FBF9F7" />

      {/* أيقونة الانتظار المركزية */}
      <View style={styles.iconContainer}>
        <Fontisto name="clock" size={44} color="#7C313D" />
      </View>

      {/* العنوان والنص التوضيحي */}
      <Text style={styles.title}>طلب التوثيق قيد المراجعة</Text>

      <Text style={styles.subtitle}>
        شكراً لمشاركتنا بياناتك ومستنداتك. يقوم فريقنا حالياً بمراجعتها وتدقيقها بعناية خلال 24 إلى 48 ساعة.
      </Text>

      {/* صندوق التنبيه التوضيحي */}
      <View style={styles.messageBox}>
        <View style={styles.iconCircleMini}>
          <MaterialIcons name="email" size={18} color="#7C313D" />
        </View>
        <Text style={styles.messageText}>
          ستصلك رسالة عبر بريدك الإلكتروني فور اعتماد وتوثيق حسابك ليصبح جاهزاً لبدء استقبال الطلبات بالكامل.
        </Text>
      </View>

      {/* زر المتابعة */}
      <TouchableOpacity
        style={styles.button}
        onPress={handleContinue}
        activeOpacity={0.85}
      >
        <Text style={styles.buttonText}>متابعة لاستخدام التطبيق</Text>
      </TouchableOpacity>

      {/* زر تجربة محلية - للمطور فقط */}
      <TouchableOpacity
        style={styles.devButton}
        onPress={__simulateAdminApprove}
        activeOpacity={0.7}
      >
        <Text style={styles.devButtonText}>
          🧪 محاكاة موافقة الإدارة (بيئة تجريبية)
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF9F7", // أوف وايت عاجي هادئ
    paddingHorizontal: 25,
    justifyContent: "center",
  },
  iconContainer: {
    width: 110,
    height: 110,
    backgroundColor: "#F7EEF0", // نغمة بورجندي خفيفة وناعمة
    borderRadius: 55,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: 32,
    borderWidth: 1.5,
    borderColor: "#ECE5DE",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
    color: "#1F1A1B", // رمادي فحمي داكن
    marginBottom: 12,
  },
  subtitle: {
    textAlign: "center",
    fontSize: 14,
    color: "#6B6264",
    lineHeight: 22,
    marginBottom: 28,
    paddingHorizontal: 6,
  },
  messageBox: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 18,
    padding: 16,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    marginBottom: 28,
  },
  iconCircleMini: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F7EEF0",
    alignItems: "center",
    justifyContent: "center",
  },
  messageText: {
    flex: 1,
    color: "#1F1A1B",
    fontSize: 13,
    lineHeight: 21,
    textAlign: "right",
    fontWeight: "600",
  },
  button: {
    height: 52,
    backgroundColor: "#7C313D", // البورجندي الملكي
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 15.5,
    fontWeight: "800",
  },
  devButton: {
    marginTop: 16,
    paddingVertical: 10,
    alignItems: "center",
  },
  devButtonText: {
    color: "#8A8183",
    fontSize: 12,
    fontWeight: "600",
  },
});