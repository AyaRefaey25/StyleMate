import React, { useState, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  Platform,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import Feather from "@expo/vector-icons/Feather";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { AuthContext } from "../../../context/AuthContext";
import { imageUpload } from "../../../api/users";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function CriminalRecordScreen({ navigation, route }) {
  const { saveVerificationDocs, updateProfileLocal } = useContext(AuthContext);
  const { idFrontUrl, idBackUrl, selfieUrl, fromProfile } = route?.params || {};

  const [policeCert, setPoliceCert] = useState(null);
  const [loading, setLoading] = useState(false);

  const showAlert = (title, message, onOk) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${message}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, message, [{ text: "حسناً", onPress: onOk }]);
    }
  };

  async function pickImage() {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      showAlert("الإذن مطلوب", "نحتاج إذن الوصول لمكتبة الصور لرفع صحيفة الحالة الجنائية");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.85,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setPoliceCert(result.assets[0].uri);
    }
  }

  async function handleSubmit() {
    if (!policeCert) {
      showAlert("تنبيه", "يرجى اختيار أو رفع صورة الفيش والتشبيه أولاً");
      return;
    }

    setLoading(true);
    try {
      const uploadRes = await imageUpload(policeCert, "kyc-documents");
      const policeCertUrl = uploadRes?.data?.url || uploadRes?.url;

      if (!policeCertUrl) {
        throw new Error("تعذر استلام رابط الصورة من السيرفر");
      }

      const fullDocumentsPayload = [
        { type: "national_id_front", documentRef: idFrontUrl || "mock_front" },
        { type: "national_id_back", documentRef: idBackUrl || "mock_back" },
        { type: "selfie_with_id", documentRef: selfieUrl || "mock_selfie" },
        { type: "police_clearance_certificate", documentRef: policeCertUrl },
      ];

      if (saveVerificationDocs) {
        await saveVerificationDocs(fullDocumentsPayload);
      }

      if (updateProfileLocal) {
        updateProfileLocal({
          verificationStatus: "pending",
          kycSubmitted: true,
          onboardingComplete: true,
        });
      }

      showAlert("تم الإرسال بنجاح 🎉", "تم رفع الفيش الجنائي وجاري مراجعة طلب التوثيق.", () => {
        if (fromProfile) {
          navigation.navigate("Profile");
        }
      });
    } catch (error) {
      showAlert("خطأ", error?.response?.data?.message || error.message || "حدث خطأ أثناء الرفع");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.screenContainer}>
      {/* 1. التدرج الطولي بألوان التطبيق: أطياف البورجندي المخفف على الجوانب والكريمي الهادئ في المنتصف */}
      <View style={styles.gradientColumnsContainer} pointerEvents="none">
        <View style={[styles.gradientBar, { backgroundColor: "#EBD8DC" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F3E7EA" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F9F3F4" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#FDFBF9" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F9F3F4" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F3E7EA" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#EBD8DC" }]} />
      </View>

      {/* توهج ناعم بورجندي لطيف */}
      <View style={styles.topAura} pointerEvents="none" />
      <View style={styles.bottomAura} pointerEvents="none" />

      <SafeAreaView style={styles.safeArea}>
        {/* زر الرجوع الكبسولي الأنيق المتناسق مع الهوية */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backPill}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-forward" size={22} color="#7C313D" />
          </TouchableOpacity>
        </View>

        {/* الكارت في المنتصف بتأثير التعليق الانسيابي */}
        <View style={styles.centerStage}>
          {/* مشبك التعليق العلوي */}
          <View style={styles.strapDrop}>
            <View style={styles.verticalRibbon} />
            <View style={styles.glassClip}>
              <View style={styles.clipHole} />
            </View>
          </View>

          {/* كارت الهوية الزجاجي الفاتح النظيف */}
          <TouchableOpacity
            style={styles.glassBadgeCard}
            activeOpacity={0.92}
            onPress={pickImage}
          >
            {/* رأس الكارت مع الدرع الأمني */}
            <View style={styles.cardHeader}>
              <View style={styles.shieldBadge}>
                <MaterialCommunityIcons name="shield-check" size={22} color="#7C313D" />
              </View>
              <View style={styles.headerTexts}>
                <Text style={styles.cardMainTitle}>صحيفة الحالة الجنائية</Text>
                <Text style={styles.cardSubTitle}>توثيق الهوية المعتمدة لمنصة مرافق</Text>
              </View>
            </View>

            {/* مساحة الرفع الداخلية */}
            <View style={styles.cardBody}>
              {policeCert ? (
                <View style={styles.previewContainer}>
                  <Image source={{ uri: policeCert }} style={styles.documentPreviewImage} />
                  <View style={styles.retakeBadge}>
                    <Feather name="refresh-ccw" size={13} color="#FFFFFF" />
                    <Text style={styles.retakeText}>اضغط لتغيير الصورة</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.emptyUploadBox}>
                  <View style={styles.pulsingIconBubble}>
                    <Feather name="plus" size={30} color="#7C313D" />
                  </View>
                  <Text style={styles.uploadPrompt}>اضغط هنا لرفع الفيش والتشبيه</Text>
                  <Text style={styles.uploadRules}>صورة واضحة كاملة الأركان وسارية المفعول</Text>
                </View>
              )}
            </View>

            {/* ذيل الكارت: معلومات التوثيق بالعربي وبدون QR كود */}
            <View style={styles.cardFooter}>
              <View style={styles.footerData}>
                <Text style={styles.metaLabel}>حالة الوثيقة</Text>
                <Text style={styles.metaValue}>
                  {policeCert ? "جاهز للمراجعة والاعتماد" : "بانتظار إرفاق المستند"}
                </Text>
              </View>
              <View style={styles.statusDotBox}>
                <View style={[styles.statusDot, policeCert && styles.statusDotActive]} />
                <Text style={styles.statusDotText}>
                  {policeCert ? "مكتمل" : "غير مرفق"}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* الزر الكبسولي السفلي بالبورجندي الكلاسيكي للتطبيق */}
        <View style={styles.footerContainer}>
          <TouchableOpacity
            style={[styles.claimButton, loading && styles.buttonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.88}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.claimButtonText}>
                {policeCert ? "إرسال واعتماد التوثيق" : "إرفاق المستند أولاً"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: "#FBF9F7", // الأساس العاجي الأوف وايت
    position: "relative",
    overflow: "hidden",
  },
  // 7 أعمدة طولية: البورجندي الخفيف بالأطراف ويتفتح في المنتصف
  gradientColumnsContainer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "stretch",
  },
  gradientBar: {
    width: "14.3%",
    height: "100%",
  },
  topAura: {
    position: "absolute",
    top: -80,
    alignSelf: "center",
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "#F5E4E8",
    opacity: 0.6,
  },
  bottomAura: {
    position: "absolute",
    bottom: -60,
    alignSelf: "center",
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "#EBD8DC",
    opacity: 0.7,
  },
  safeArea: {
    flex: 1,
    justifyContent: "space-between",
  },
  headerRow: {
    paddingHorizontal: 24,
    paddingTop: 12,
    alignItems: "flex-end",
  },
  backPill: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  centerStage: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    paddingHorizontal: 26,
  },
  // شريط ومشبك التعليق
  strapDrop: {
    alignItems: "center",
    zIndex: 2,
    marginBottom: -16,
  },
  verticalRibbon: {
    width: 28,
    height: 46,
    backgroundColor: "#7C313D",
    borderRadius: 3,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.4)",
  },
  glassClip: {
    width: 48,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E0CCD2",
    justifyContent: "center",
    alignItems: "center",
    marginTop: -8,
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  clipHole: {
    width: 16,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#C9B6BC",
  },
  // الكارت الزجاجي الكريمي الأنيق
  glassBadgeCard: {
    width: "100%",
    maxWidth: 340,
    height: SCREEN_HEIGHT * 0.54,
    borderRadius: 26,
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderWidth: 1.5,
    borderColor: "#EAD7DC",
    padding: 22,
    justifyContent: "space-between",
    position: "relative",
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  cardHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTexts: {
    alignItems: "flex-end",
  },
  cardMainTitle: {
    fontSize: 16.5,
    fontWeight: "800",
    color: "#1F1A1B",
    textAlign: "right",
  },
  cardSubTitle: {
    fontSize: 11,
    fontWeight: "600",
    color: "#7C313D",
    marginTop: 3,
    textAlign: "right",
  },
  shieldBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F7EEF0",
    justifyContent: "center",
    alignItems: "center",
  },
  cardBody: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 14,
  },
  emptyUploadBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  pulsingIconBubble: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#F7EEF0",
    borderWidth: 1.5,
    borderColor: "#EAD7DC",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  uploadPrompt: {
    color: "#1F1A1B",
    fontSize: 14.5,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 5,
  },
  uploadRules: {
    color: "#6B6264",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
  },
  previewContainer: {
    width: "100%",
    height: "100%",
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: "#EAD7DC",
  },
  documentPreviewImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  retakeBadge: {
    position: "absolute",
    bottom: 10,
    alignSelf: "center",
    backgroundColor: "rgba(31, 26, 27, 0.78)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  retakeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  // ذيل الكارت المعرب
  cardFooter: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#F2E8EB",
    paddingTop: 14,
  },
  footerData: {
    alignItems: "flex-end",
  },
  metaLabel: {
    fontSize: 10.5,
    color: "#8A8183",
    fontWeight: "600",
    textAlign: "right",
  },
  metaValue: {
    fontSize: 12,
    color: "#7C313D",
    fontWeight: "800",
    marginTop: 2,
    textAlign: "right",
  },
  statusDotBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F7EEF0",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#C9B6BC",
  },
  statusDotActive: {
    backgroundColor: "#2D6A4F",
  },
  statusDotText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7C313D",
  },
  footerContainer: {
    paddingHorizontal: 28,
    paddingBottom: 28,
  },
  // الزر الكبسولي البيضاوي بلون البورجندي الرسمي المعتمد
  claimButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: "#7C313D",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  claimButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});