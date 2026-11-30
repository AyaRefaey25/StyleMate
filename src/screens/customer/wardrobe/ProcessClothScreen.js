/**
 * ProcessClothScreen.js - شاشة معالجة وتصنيف القطعة وحفظها في الخزانة
 */
import React, { useState, useEffect } from "react";
import {

  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { uploadImageToCloudinary, createWardrobeItem } from "../../../api/wardrobe";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
const CATEGORIES = [
  { id: "top", label: "بلوزة / توب", icon: "shirt-outline" },
  { id: "bottom", label: "بنطلون / تنورة", icon: "file-tray-outline" },
  { id: "dress", label: "أطقم/فستان", icon: "woman-outline" },
  { id: "outerwear", label: "جاكيت / معطف", icon: "layers-outline" },
  { id: "shoes", label: "حذاء", icon: "footsteps-outline" },
  { id: "accessory", label: "إكسسوار / حقيبة", icon: "watch-outline" },
];

export default function ProcessClothScreen({ route, navigation }) {
  const { imageUri } = route.params || {};

  const [isProcessing, setIsProcessing] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [processedUri, setProcessedUri] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("top");

  useEffect(() => {
    const timer = setTimeout(() => {
      setProcessedUri(imageUri);
      setIsProcessing(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [imageUri]);

  const showAlert = (title, message, onOk) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${message}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, message, [{ text: "حسناً", onPress: onOk }]);
    }
  };

  const showWardrobeLimitAlert = () => {
    const title = "سعة خزانتك اكتملت";
    const message =
      "لقد وصلتِ للحد الأقصى في باقتك الحالية. يمكنكِ حذف بعض القطع لتفريغ مساحة، أو الاطلاع على الباقات المتاحة لزيادة سعة الخزانة.";
    const openPlans = () => navigation.navigate("SubscriptionPlans");

    if (Platform.OS === "web") {
      if (window.confirm(`${title}\n${message}`)) openPlans();
      return;
    }

    Alert.alert(title, message, [
      { text: "حسناً", style: "cancel" },
      { text: "عرض الباقات", onPress: openPlans },
    ]);
  };

  const handleSaveToCloset = async () => {
    if (!processedUri || isSaving) return;

    try {
      setIsSaving(true);
      setCurrentStep(1);

      // 1. رفع الصورة إلى Cloudinary
// في دالة handleSaveToCloset داخل ProcessClothScreen.js:
const uploadRef = await uploadImageToCloudinary(processedUri, "wardrobe");

// نمرر الـ uploadRef كنص أولاً، ثم الـ category المختارة ثانياً

      setCurrentStep(2);

      // 2. إرسال رابط الصورة والتصنيف المختار معاً للباك إند
      await createWardrobeItem(uploadRef, selectedCategory);
      showAlert(
        "تمت الإضافة بنجاح! ",
        "تم حفظ القطعة وتصنيفها في خزانتك.",
        () => navigation.goBack()
      );
    } catch (error) {
      console.log("خطأ حفظ القطعة:", error?.response?.data || error.message);
      if (error?.response?.status === 429) {
        showWardrobeLimitAlert();
        return;
      }

      const serverMessage =
        getArabicErrorMessage(error, "تعذر حفظ القطعة، تأكدي من الاتصال بالخادم.");
      showAlert("تعذر الحفظ", serverMessage);
    } finally {
      setIsSaving(false);
      setCurrentStep(0);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          disabled={isSaving}
          activeOpacity={0.7}
        >
          <Ionicons name="close" size={20} color="#1F1A1B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>تجهيز وتصنيف القطعة</Text>
        <View style={{ width: 34 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.previewBox}>
          {isProcessing ? (
            <View style={styles.processingCenter}>
              <ActivityIndicator size="large" color="#7C313D" />
              <Text style={styles.processingTitle}>جارٍ تهيئة الصورة...</Text>
            </View>
          ) : (
            <View style={styles.imageWrapper}>
              <Image
                source={{ uri: processedUri }}
                style={styles.isolatedImage}
                resizeMode="contain"
              />
            </View>
          )}
        </View>

        {!isProcessing && (
          <View style={styles.actionSection}>
            <Text style={styles.sectionLabel}>حددي قسم القطعة في الخزانة:</Text>
            <View style={styles.categoryChipsGrid}>
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[styles.catChip, isSelected && styles.catChipActive]}
                    onPress={() => setSelectedCategory(cat.id)}
                    activeOpacity={0.75}
                  >
                    <Ionicons
                      name={cat.icon}
                      size={16}
                      color={isSelected ? "#FFFFFF" : "#6B6264"}
                    />
                    <Text style={[styles.catChipText, isSelected && styles.catChipTextActive]}>
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {isSaving && (
              <View style={styles.savingStateCard}>
                <ActivityIndicator size="small" color="#7C313D" />
                <View style={styles.savingStateTextWrapper}>
                  <Text style={styles.savingStepTitle}>
                    {currentStep === 1
                      ? "جارٍ رفع الصورة إلى السيرفر..."
                      : "جارٍ تصنيف وحفظ القطعة..."}
                  </Text>
                  <Text style={styles.savingStepSub}>يرجى الانتظار بضع ثوانٍ</Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
              onPress={handleSaveToCloset}
              disabled={isSaving}
              activeOpacity={0.85}
            >
              {isSaving ? (
                <Text style={styles.saveButtonText}>جارٍ الحفظ...</Text>
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.saveButtonText}>حفظ في الخزانة</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FBF9F7" },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#ECE5DE",
  },
  headerTitle: { fontSize: 16, fontWeight: "800", color: "#1F1A1B" },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  content: { padding: 18 },
  previewBox: {
    height: 280,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  processingCenter: { alignItems: "center", paddingHorizontal: 24 },
  processingTitle: { fontSize: 14, fontWeight: "800", color: "#1F1A1B", marginTop: 12 },
  imageWrapper: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  isolatedImage: { width: "86%", height: "86%" },
  actionSection: { marginTop: 16 },
  sectionLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1F1A1B",
    marginBottom: 10,
    textAlign: "right",
  },
  categoryChipsGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  catChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
  },
  catChipActive: {
    backgroundColor: "#7C313D",
    borderColor: "#7C313D",
  },
  catChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B6264",
  },
  catChipTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  savingStateCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    gap: 12,
    marginBottom: 14,
  },
  savingStateTextWrapper: { flex: 1, alignItems: "flex-end" },
  savingStepTitle: { fontSize: 12, fontWeight: "700", color: "#1F1A1B" },
  savingStepSub: { fontSize: 10.5, color: "#6B6264", marginTop: 2 },
  saveButton: {
    backgroundColor: "#7C313D",
    height: 52,
    borderRadius: 16,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  saveButtonDisabled: { opacity: 0.65 },
  saveButtonText: { color: "#FFFFFF", fontSize: 14.5, fontWeight: "800" },
});