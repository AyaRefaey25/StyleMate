/**
 * AddClothModal.js - نافذة رفع وتصوير الملابس بالهوية البورجندي الفاخرة
 */
import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useNavigation } from "@react-navigation/native";
import { colors } from "../../../styles/theme";
import { AppColors } from "../../../styles/colors";

export default function AddClothModal({ visible, onClose }) {
  const navigation = useNavigation();

  const handleTakePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        alert("يرجى منح إذن استخدام الكاميرا لتصوير ملابسك");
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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.sheetContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.notch} />
          <Text style={styles.sheetTitle}>إضافة قطعة جديدة إلى الخزانة</Text>

          <TouchableOpacity style={styles.optionBtn} onPress={handleTakePhoto} activeOpacity={0.8}>
            <View style={styles.iconCircle}>
              <Ionicons name="camera-outline" size={22} color={AppColors.primary} />
            </View>
            <View style={styles.optionTexts}>
              <Text style={styles.optionTitle}>تصوير فوري</Text>
              <Text style={styles.optionSub}>
                التقطي صورة واضحة للقطعة وسيقوم النظام بعزلها وتصنيفها
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.optionBtn} onPress={handlePickFromGallery} activeOpacity={0.8}>
            <View style={styles.iconCircle}>
              <Ionicons name="images-outline" size={22} color={AppColors.primary} />
            </View>
            <View style={styles.optionTexts}>
              <Text style={styles.optionTitle}>اختيار من الاستوديو</Text>
              <Text style={styles.optionSub}>
                ارفعي صورة من ألبوم هاتفك لقطعتك المفضلة
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
            <Text style={styles.closeBtnText}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheetContainer: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 35,
  },
  notch: {
    width: 44,
    height: 4,
    backgroundColor: AppColors.borderMauve,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: AppColors.text,
    textAlign: "center",
    marginBottom: 18,
  },
  optionBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: AppColors.background,
    padding: 14,
    borderRadius: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: AppColors.white,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  optionTexts: {
    flex: 1,
    alignItems: "flex-end",
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.text,
  },
  optionSub: {
    fontSize: 11,
    color: AppColors.textMuted,
    marginTop: 2,
    textAlign: "right",
  },
  closeBtn: {
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 6,
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.textSubtle,
  },
});