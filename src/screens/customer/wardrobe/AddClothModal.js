/**
 * AddClothModal.js - كارت إضافة قطعة للخزانة (تصوير أو اختيار من الاستوديو).
 * بيقف فوق شريط التنقل (TabSheet)، فزرار + المرفوع يفضل باين.
 */
import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useNavigation } from "@react-navigation/native";
import TabSheet from "../../../components/ui/TabSheet";
import { TrialColors as C } from "../../../styles/colors";
import { Spacing, Radius, Type } from "../../../styles/design";

export default function AddClothModal({ visible, onClose, bottomOffset }) {
  const navigation = useNavigation();

  const handleTakePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        alert("يرجى السماح باستخدام الكاميرا لتصوير ملابسك");
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        onClose();
        // التوجيه الصحيح إلى الـ Stack الخاص بالخزانة WardrobeTab
      navigation.navigate("ProcessClothScreen", {
  imageUri: result.assets[0].uri,
});
      }
    } catch (e) {
      console.log("Camera error:", e);
      handlePickFromGallery();
    }
  };

  const handlePickFromGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        onClose();
        // التوجيه الصحيح إلى الـ Stack الخاص بالخزانة WardrobeTab
  navigation.navigate("ProcessClothScreen", {
  imageUri: result.assets[0].uri,
});
      }
    } catch (e) {
      console.log("Gallery error:", e);
    }
  };

  return (
    <TabSheet visible={visible} onClose={onClose} bottomOffset={bottomOffset}>
      <Text style={styles.sheetTitle}>إضافة قطعة جديدة</Text>

      <TouchableOpacity style={styles.optionBtn} onPress={handleTakePhoto} activeOpacity={0.8}>
        <View style={[styles.iconCircle, { backgroundColor: C.lime }]}>
          <Ionicons name="camera" size={22} color={C.onLime} />
        </View>
        <View style={styles.optionTexts}>
          <Text style={styles.optionTitle}>تصوير القطعة</Text>
          <Text style={styles.optionSub}>التقط صورة واضحة، وسيعزل التطبيق القطعة ويصنّفها</Text>
        </View>
        <Ionicons name="chevron-back" size={20} color={C.textMuted} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.optionBtn} onPress={handlePickFromGallery} activeOpacity={0.8}>
        <View style={[styles.iconCircle, { backgroundColor: C.lavenderSoft }]}>
          <Ionicons name="images" size={22} color={C.lavenderText} />
        </View>
        <View style={styles.optionTexts}>
          <Text style={styles.optionTitle}>اختيار من الاستوديو</Text>
          <Text style={styles.optionSub}>اختر صورة القطعة من ألبوم هاتفك</Text>
        </View>
        <Ionicons name="chevron-back" size={20} color={C.textMuted} />
      </TouchableOpacity>
    </TabSheet>
  );
}

const styles = StyleSheet.create({
  sheetTitle: { ...Type.title, color: C.text, textAlign: "right" },
  optionBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: C.background,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  optionTexts: { flex: 1, alignItems: "flex-end" },
  optionTitle: { ...Type.subtitle, color: C.text, textAlign: "right" },
  optionSub: { ...Type.caption, color: C.textMuted, textAlign: "right" },
});
