import React, { useState, useContext, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import Feather from "@expo/vector-icons/Feather";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AuthContext } from "../../context/AuthContext";
import { useAppAlert } from "../../context/AlertContext";
import { imageUpload } from "../../api/users";
import { getVerificationStatus, goToVerificationPending } from "../../utils/verificationStatus";
import { getAccessToken } from "../../liv/tokenStorage";

import { getArabicErrorMessage } from "../../utils/errorMessages";
export default function VerificationScreen({ navigation, route }) {
  const { user, updateProfileLocal, saveVerificationDocs } = useContext(AuthContext);
  const { showAlert } = useAppAlert();
  const isFromProfile = route?.params?.fromProfile === true;

  // لو المستندات مرفوعة بالفعل (قيد المراجعة) أو الحساب موثّق، مفيش داعي لشاشة الرفع:
  // نروح لشاشة الحالة على طول. المرفوض أو غير الموثّق بس هو اللي يرفع.
  const verificationStatus = getVerificationStatus(user);
  useEffect(() => {
    // isFocused: لو المرافق في شاشة الفيش الجنائي (فوق الشاشة دي)، هي اللي بتتحكم في التنقل
    if (!navigation.isFocused()) return;
    if (verificationStatus === "pending" || verificationStatus === "verified") {
      goToVerificationPending(navigation, { fromProfile: isFromProfile });
    }
  }, [verificationStatus]);

  const [idFront, setIdFront] = useState(null);
  const [idBack, setIdBack] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [loading, setLoading] = useState(false);
  const allowedMimes = ["image/jpeg", "image/png", "image/webp", "image/avif", "application/pdf"];

  async function pickImage(setImageFunction) {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      showAlert("الإذن مطلوب", "نحتاج إذن الوصول للصور لرفع المستندات المطلوبة", {
        type: "warning",
      });
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.5,
      mimeTypes: allowedMimes,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setImageFunction(result.assets[0].uri);
    }
  }

  async function handleVerification() {
    if (!idFront || !idBack || !selfie) {
      showAlert("بيانات ناقصة", "يرجى رفع الصور الثلاث المطلوبة قبل المتابعة", {
        type: "warning",
      });
      return;
    }

    setLoading(true);

    try {
      const accessToken = await getAccessToken();
      if (!accessToken?.trim()) {
        showAlert("خطأ", "انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً", {
          type: "error",
        });
        return;
      }

      // 1. رفع الصور الثلاث إلى Cloudinary بالتتابع
      const frontRes = await imageUpload(idFront, "kyc-documents");
      const backRes = await imageUpload(idBack, "kyc-documents");
      const selfieRes = await imageUpload(selfie, "kyc-documents");

      const frontUrl = frontRes?.data?.url || frontRes?.url;
      const backUrl = backRes?.data?.url || backRes?.url;
      const selfieUrl = selfieRes?.data?.url || selfieRes?.url;

      if (!frontUrl || !backUrl || !selfieUrl) {
        throw new Error("فشل استلام روابط بعض المستندات من السيرفر");
      }

      const isCustomer = user?.role === "customer" || user?.role === "client";

      // 2. إذا كان عميلاً: حفظ الروابط في قاعدة بيانات MongoDB
      if (isCustomer) {
        const documentsPayload = [
          { type: "national_id_front", documentRef: frontUrl },
          { type: "national_id_back", documentRef: backUrl },
          { type: "selfie_with_id", documentRef: selfieUrl },
        ];

        // بيعلّم الحالة pending في المستخدم، فالـ effect اللي فوق بيودّي لشاشة "قيد المراجعة"
        await saveVerificationDocs(documentsPayload);

        if (updateProfileLocal) {
          updateProfileLocal({ kycSubmitted: true, onboardingComplete: true });
        }
      } else {
        // 3. إذا كان ستايلست: التمرير لشاشة الفيش الجنائي
        navigation.navigate("CriminalRecord", {
          idFrontUrl: frontUrl,
          idBackUrl: backUrl,
          selfieUrl: selfieUrl,
          fromProfile: isFromProfile,
        });
      }
    } catch (error) {
      const message =
        getArabicErrorMessage(error, "حدث خطأ أثناء رفع المستندات");
      showAlert("خطأ", message, { type: "error" });
    } finally {
      setLoading(false);
    }
  }

  function navigateNext() {
    if (isFromProfile) {
      navigation.navigate("ProfileMain");
      return;
    }

    const isCustomer = user?.role === "customer" || user?.role === "client";

    if (isCustomer) {
      if (updateProfileLocal) {
        updateProfileLocal({ onboardingComplete: true });
      }
      navigation.reset({
        index: 0,
        routes: [{ name: "Home" }],
      });
    } else {
      navigation.replace("CriminalRecord");
    }
  }

  function handleSkip() {
    if (isFromProfile) {
      navigation.goBack();
      return;
    }
    navigateNext();
  }

  function UploadBox({ label, image, onPress }) {
    return (
      <TouchableOpacity style={styles.uploadBox} onPress={onPress} activeOpacity={0.85}>
        {image ? (
          <Image source={{ uri: image }} style={styles.uploadedImage} />
        ) : (
          <View style={styles.placeholderContent}>
            <View style={styles.cameraIconWrap}>
              <Feather name="camera" size={24} color="#7C313D" />
            </View>
            <Text style={styles.uploadLabel}>{label}</Text>
            <Text style={styles.uploadSubLabel}>انقر لاختيار صورة واضحة من هاتفك</Text>
          </View>
        )}
        {image && (
          <View style={styles.checkBadge}>
            <Feather name="check" size={14} color="#FFFFFF" />
          </View>
        )}
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom", "left", "right"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* زر الرجوع */}
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-forward" size={22} color="#1F1A1B" />
        </TouchableOpacity>

        <Text style={styles.title}>توثيق الهوية الوطنية</Text>
        <Text style={styles.subtitle}>
          يرجى رفع المستندات الموضحة أدناه للتحقق من هويتك وتفعيل حسابك رسمياً
        </Text>

        <UploadBox
          label="صورة بطاقة الهوية (الوجه الأمامي)"
          image={idFront}
          onPress={() => pickImage(setIdFront)}
        />
        <UploadBox
          label="صورة بطاقة الهوية (الوجه الخلفي)"
          image={idBack}
          onPress={() => pickImage(setIdBack)}
        />
        <UploadBox
          label="صورة شخصية واضحة مع بطاقة الهوية (سيلفي)"
          image={selfie}
          onPress={() => pickImage(setSelfie)}
        />

        {/* زر الإرسال */}
        <TouchableOpacity
          style={[styles.submitButton, loading && styles.submitButtonDisabled]}
          onPress={handleVerification}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.submitText}>إرسال المستندات للمراجعة</Text>
          )}
        </TouchableOpacity>

        {/* زر التخطي */}
        <TouchableOpacity style={styles.skipButton} onPress={handleSkip} activeOpacity={0.7}>
          <Text style={styles.skipText}>تخطي هذه الخطوة مؤقتاً</Text>
        </TouchableOpacity>

        {/* صندوق التنبيه الأمني */}
        <View style={styles.infoBox}>
          <Ionicons name="lock-closed-outline" size={18} color="#7C313D" />
          <Text style={styles.infoText}>
            بياناتك ومستنداتك مشفرة ومحمية بأعلى معايير الخصوصية. تستغرق المراجعة عادة ما بين 24 إلى 48 ساعة عمل.
          </Text>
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
    paddingHorizontal: 22,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 40,
  },
  backBtn: {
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
    fontSize: 25,
    fontWeight: "800",
    color: "#1F1A1B",
    marginBottom: 8,
    textAlign: "right",
  },
  subtitle: {
    fontSize: 13.5,
    color: "#6B6264",
    marginBottom: 24,
    lineHeight: 22,
    textAlign: "right",
  },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#DFCEB4",
    borderRadius: 20,
    height: 155,
    marginBottom: 16,
    backgroundColor: "#FAF7F4",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  placeholderContent: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  cameraIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    marginBottom: 8,
  },
  uploadLabel: {
    fontSize: 13.5,
    color: "#1F1A1B",
    fontWeight: "800",
    textAlign: "center",
  },
  uploadSubLabel: {
    fontSize: 11,
    color: "#8A8183",
    marginTop: 4,
    textAlign: "center",
  },
  uploadedImage: {
    width: "100%",
    height: "100%",
  },
  checkBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#166534",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  submitButton: {
    backgroundColor: "#7C313D",
    height: 52,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  submitButtonDisabled: {
    opacity: 0.65,
  },
  submitText: {
    color: "#FFFFFF",
    fontSize: 15.5,
    fontWeight: "800",
  },
  skipButton: {
    marginTop: 14,
    alignItems: "center",
    paddingVertical: 10,
  },
  skipText: {
    color: "#8A8183",
    fontSize: 13.5,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  infoBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    marginTop: 18,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    gap: 10,
  },
  infoText: {
    flex: 1,
    textAlign: "right",
    color: "#6B6264",
    fontSize: 12,
    lineHeight: 19,
    fontWeight: "600",
  },
});