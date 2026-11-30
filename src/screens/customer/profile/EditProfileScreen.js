import React, { useContext, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AuthContext } from "../../../context/AuthContext";
import { useAppAlert } from "../../../context/AlertContext";
import { getGovernorates } from "../../../api/locations";
import { imageUpload, updateProfileImage } from "../../../api/users";
import Dropdown from "../../../components/Dropdown";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
export default function EditProfileScreen({ navigation }) {
  const { user, updateUserProfile, updateProfileLocal, refreshUserProfile } =
    useContext(AuthContext);
  const { showAlert } = useAppAlert();

  const [profileImage, setProfileImage] = useState(user?.profileImage || null);
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [country, setCountry] = useState(user?.country || "مصر");
  const [governorate, setGovernorate] = useState(user?.governorate || "");
  const [city, setCity] = useState(user?.city || "");
  const [area, setArea] = useState(user?.area || "");
  const [governorates, setGovernorates] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setPhone(user.phone || "");
      setCountry(user.country || "مصر");
      setGovernorate(user.governorate || "");
      setCity(user.city || "");
      setArea(user.area || "");
      if (user.profileImage) {
        setProfileImage(user.profileImage);
      }
    }
  }, [user]);

  useEffect(() => {
    const loadGovernorates = async () => {
      try {
        const response = await getGovernorates();
        const list = response?.data || response?.governorates || response || [];
        setGovernorates(Array.isArray(list) ? list : []);
      } catch (error) {
        console.log("Load governorates error:", error?.response?.data || error.message);
      }
    };

    loadGovernorates();
  }, []);

  const handleSave = async () => {
    if (!name.trim()) {
      showAlert("تنبيه", "يرجى إدخال الاسم بالكامل", { type: "warning" });
      return;
    }

    setSaving(true);
    try {
      await updateUserProfile({
        name: name.trim(),
        phone: phone.trim(),
        country: country.trim(),
        governorate,
        city: city.trim(),
        area: area.trim(),
      });

      showAlert("تم بنجاح ✔", "تم حفظ التعديلات بنجاح", {
        type: "success",
        onOk: () => navigation.goBack(),
      });
    } catch (error) {
      console.log("Save error:", error.response?.data || error.message);
      const message =
        getArabicErrorMessage(error, "حدث خطأ أثناء حفظ التعديلات");
      showAlert("خطأ", message, { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePhoto = async () => {
    try {
      const permissionResult =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        showAlert(
          "الإذن مطلوب",
          "نحتاج إذن الوصول لمعرض الصور لتتمكن من تغيير صورتك الشخصية",
          { type: "warning" }
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      const localUri = result.assets[0].uri;
      setUploadingImage(true);

      const uploadResponse = await imageUpload(localUri, "avatars");
      const cloudinaryUrl = uploadResponse?.data?.url || uploadResponse?.url;

      if (!cloudinaryUrl) {
        throw new Error("فشل الحصول على رابط الصورة من السيرفر");
      }

      await updateProfileImage(cloudinaryUrl);
      setProfileImage(cloudinaryUrl);

      if (updateProfileLocal) {
        updateProfileLocal({ profileImage: cloudinaryUrl });
      } else if (refreshUserProfile) {
        await refreshUserProfile();
      }

      showAlert("تم بنجاح", "تم تحديث الصورة الشخصية بنجاح", { type: "success" });
    } catch (error) {
      console.log(
        "Profile image update error:",
        error?.response?.data || error.message
      );
      showAlert(
        "خطأ",
        getArabicErrorMessage(error, "فشل تحديث الصورة الشخصية"),
        { type: "error" }
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const getInputStyle = (fieldName) => [
    styles.input,
    focusedField === fieldName && styles.inputFocused,
  ];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header علوي مستقل مع زر رجوع متناسق */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-forward" size={22} color="#1F1A1B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>تعديل الملف الشخصي</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.avatarSection}>
          <View style={styles.avatarWrapper}>
            {profileImage || user?.profileImage ? (
              <Image
                source={{ uri: profileImage || user?.profileImage }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={44} color="#7C313D" />
              </View>
            )}

            {uploadingImage && (
              <View style={styles.avatarLoadingOverlay}>
                <ActivityIndicator size="small" color="#FFFFFF" />
              </View>
            )}
          </View>

          <TouchableOpacity
            style={styles.changePhotoButton}
            onPress={handleChangePhoto}
            disabled={uploadingImage}
            activeOpacity={0.8}
          >
            <Ionicons name="camera-outline" size={16} color="#7C313D" />
            <Text style={styles.changePhotoText}>
              {uploadingImage ? "جاري الرفع..." : "تغيير الصورة"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* الاسم الكامل */}
        <View style={styles.card}>
          <Text style={styles.label}>الاسم بالكامل</Text>
          <TextInput
            style={getInputStyle("name")}
            value={name}
            onChangeText={setName}
            onFocus={() => setFocusedField("name")}
            onBlur={() => setFocusedField(null)}
            placeholder="أدخل اسمك بالكامل"
            placeholderTextColor="#A89F97"
            textAlign="right"
          />
        </View>

        {/* البريد الإلكتروني (للقراءة فقط) */}
        <View style={styles.card}>
          <Text style={styles.label}>البريد الإلكتروني (غير قابل للتعديل)</Text>
          <View style={styles.readOnlyBox}>
            <Text style={styles.readOnlyText}>{user?.email || "user@example.com"}</Text>
            <Ionicons name="lock-closed-outline" size={16} color="#8A8183" />
          </View>
        </View>

        {/* رقم الهاتف */}
        <View style={styles.card}>
          <Text style={styles.label}>رقم الهاتف</Text>
          <TextInput
            style={getInputStyle("phone")}
            value={phone}
            onChangeText={setPhone}
            onFocus={() => setFocusedField("phone")}
            onBlur={() => setFocusedField(null)}
            placeholder="01xxxxxxxxx"
            placeholderTextColor="#A89F97"
            keyboardType="phone-pad"
            textAlign="right"
          />
        </View>

        {/* الدولة */}
        <View style={styles.card}>
          <Text style={styles.label}>الدولة</Text>
          <TextInput
            style={getInputStyle("country")}
            value={country}
            onChangeText={setCountry}
            onFocus={() => setFocusedField("country")}
            onBlur={() => setFocusedField(null)}
            placeholder="مصر"
            placeholderTextColor="#A89F97"
            textAlign="right"
          />
        </View>

        {/* المحافظة (قائمة منسدلة) */}
        <View style={styles.card}>
          <Dropdown
            label="المحافظة"
            value={governorate}
            data={governorates}
            placeholder="اختر المحافظة"
            onSelect={(gov) => setGovernorate(gov)}
          />
        </View>

        {/* المدينة / المركز */}
        <View style={styles.card}>
          <Text style={styles.label}>المدينة / المركز</Text>
          <TextInput
            style={getInputStyle("city")}
            value={city}
            onChangeText={setCity}
            onFocus={() => setFocusedField("city")}
            onBlur={() => setFocusedField(null)}
            placeholder="مثال: المعادي / الشيخ زايد"
            placeholderTextColor="#A89F97"
            textAlign="right"
          />
        </View>

        {/* المنطقة / الحي */}
        <View style={styles.card}>
          <Text style={styles.label}>المنطقة / تفاصيل العنوان</Text>
          <TextInput
            style={getInputStyle("area")}
            value={area}
            onChangeText={setArea}
            onFocus={() => setFocusedField("area")}
            onBlur={() => setFocusedField(null)}
            placeholder="مثال: شارع التسعين، الحي الرابع"
            placeholderTextColor="#A89F97"
            textAlign="right"
          />
        </View>

        {/* زر الحفظ */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.saveButtonText}>حفظ التغييرات</Text>
          )}
        </TouchableOpacity>

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF9F7",
  },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#ECE5DE",
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FBF9F7",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F1A1B",
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 20,
  },
  avatarWrapper: {
    width: 96,
    height: 96,
    borderRadius: 48,
    position: "relative",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7EEF0",
    borderWidth: 2,
    borderColor: "#EAD7DC",
  },
  avatar: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  avatarPlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7EEF0",
  },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(31, 26, 27, 0.65)",
    justifyContent: "center",
    alignItems: "center",
  },
  changePhotoButton: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
  },
  changePhotoText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#7C313D",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  label: {
    fontSize: 12.5,
    color: "#1F1A1B",
    marginBottom: 8,
    fontWeight: "700",
    textAlign: "right",
  },
  input: {
    fontSize: 14,
    color: "#1F1A1B",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    outlineWidth: 0,
  },
  inputFocused: {
    borderColor: "#7C313D",
    backgroundColor: "#FAF7F4",
  },
  readOnlyBox: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FAF7F4",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  readOnlyText: {
    fontSize: 14,
    color: "#8A8183",
    fontWeight: "600",
  },
  saveButton: {
    backgroundColor: "#7C313D",
    borderRadius: 16,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  saveButtonDisabled: {
    opacity: 0.65,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15.5,
  },
});