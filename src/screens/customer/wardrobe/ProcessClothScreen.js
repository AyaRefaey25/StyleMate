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
import { AppColors } from "../../../styles/colors";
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
          <Ionicons name="close" size={20} color={AppColors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>تجهيز وتصنيف القطعة</Text>
        <View style={{ width: 34 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.previewBox}>
          {isProcessing ? (
            <View style={styles.processingCenter}>
              <ActivityIndicator size="large" color={AppColors.primary} />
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
                      color={isSelected ? AppColors.white : AppColors.textMuted}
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
                <ActivityIndicator size="small" color={AppColors.primary} />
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
                  <Ionicons name="cloud-upload-outline" size={18} color={AppColors.white} />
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
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: AppColors.white,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  headerTitle: { fontSize: 16, fontWeight: "800", color: AppColors.text },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  content: { padding: 18 },
  previewBox: {
    height: 280,
    backgroundColor: AppColors.white,
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  processingCenter: { alignItems: "center", paddingHorizontal: 24 },
  processingTitle: { fontSize: 14, fontWeight: "800", color: AppColors.text, marginTop: 12 },
  imageWrapper: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  isolatedImage: { width: "86%", height: "86%" },
  actionSection: { marginTop: 16 },
  sectionLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: AppColors.text,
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
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  catChipActive: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: AppColors.textMuted,
  },
  catChipTextActive: {
    color: AppColors.white,
    fontWeight: "700",
  },
  savingStateCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: AppColors.white,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    gap: 12,
    marginBottom: 14,
  },
  savingStateTextWrapper: { flex: 1, alignItems: "flex-end" },
  savingStepTitle: { fontSize: 12, fontWeight: "700", color: AppColors.text },
  savingStepSub: { fontSize: 10.5, color: AppColors.textMuted, marginTop: 2 },
  saveButton: {
    backgroundColor: AppColors.primary,
    height: 52,
    borderRadius: 16,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    elevation: 3,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  saveButtonDisabled: { opacity: 0.65 },
  saveButtonText: { color: AppColors.white, fontSize: 14.5, fontWeight: "800" },
});