import React, { useState, useEffect, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Feather from "@expo/vector-icons/Feather";
import * as ImagePicker from "expo-image-picker";

import { AuthContext } from "../../context/AuthContext";
import { useAppAlert } from "../../context/AlertContext";
import {
  getMyStylistProfile,
  createStylistProfile,
  updateStylistProfile,
} from "../../api/stylists";
import { imageUpload, updateProfileImage } from "../../api/users";

import { getArabicErrorMessage } from "../../utils/errorMessages";
import BackButton from "../../components/shared/BackButton";
import { AppColors } from "../../styles/colors";
// خدمات مقترحة سريعة للاختيار
const PRESET_SERVICES = [
  "تنسيق ملابس مناسبات",
  "تحليل خزانة الملابس",
  "مرافقة تسوق شخصي",
  "تحديد باليت الألوان",
  "تسوق أونلاين ذكي",
  "اختيار أزياء كاجوال يومية",
];

const PRESET_LANGUAGES = ["العربية", "الإنجليزية", "الفرنسية"];

export default function EditProfileScreen({ navigation }) {
  const { user, updateProfileLocal, refreshUserProfile } = useContext(AuthContext);
  const { showAlert } = useAppAlert();

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isNewProfile, setIsNewProfile] = useState(false);

  // حالة الصورة الشخصية
  const [profileImage, setProfileImage] = useState(user?.profileImage || null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Form States
  const [specialty, setSpecialty] = useState("stylist"); // "stylist" أو "personal_shopper"
  const [hourlyPrice, setHourlyPrice] = useState("150");
  const [experienceYears, setExperienceYears] = useState("2");
  const [bio, setBio] = useState("");
  const [serviceDescription, setServiceDescription] = useState("");
  const [selectedServices, setSelectedServices] = useState(["تنسيق ملابس مناسبات"]);
  const [customService, setCustomService] = useState("");
  const [selectedLanguages, setSelectedLanguages] = useState(["العربية"]);
  const [portfolio, setPortfolio] = useState([]);
  const [workingAreaText, setWorkingAreaText] = useState("");
  const [uploadingPortfolio, setUploadingPortfolio] = useState(false);

  // فحص وجود البروفايل عند فتح الشاشة
  useEffect(() => {
    const loadProfileData = async () => {
      try {
        setLoadingInitial(true);
        const res = await getMyStylistProfile();
        if (res?.data) {
          const p = res.data;
          setIsNewProfile(false);
          setSpecialty(p.specialty || "stylist");
          setHourlyPrice(String(p.hourlyPrice || "150"));
          setExperienceYears(String(p.experienceYears || "1"));
          setBio(p.bio || "");
          setServiceDescription(p.serviceDescription || "");
          setSelectedServices(p.services?.length ? p.services : ["تنسيق ملابس مناسبات"]);
          setSelectedLanguages(p.languages?.length ? p.languages : ["العربية"]);
          setPortfolio(p.portfolio || []);
          if (p.profileImage) {
            setProfileImage(p.profileImage);
          }
          if (Array.isArray(p.workingAreas) && p.workingAreas.length > 0) {
            setWorkingAreaText(p.workingAreas.join("، "));
          }
        } else {
          setIsNewProfile(true);
        }
      } catch (error) {
        setIsNewProfile(true);
      } finally {
        setLoadingInitial(false);
      }
    };

    loadProfileData();
  }, []);

  // تغيير ورفع الصورة الشخصية (Avatar)
  const handleChangeAvatar = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showAlert("الإذن مطلوب", "نحتاج إذن الوصول لمعرض الصور لتغيير صورتك الشخصية", {
          type: "warning",
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      setUploadingAvatar(true);
      const localUri = result.assets[0].uri;

      // 1. رفع الصورة إلى Cloudinary في مجلد avatars
      const uploadRes = await imageUpload(localUri, "avatars");
      const cloudinaryUrl = uploadRes?.data?.url || uploadRes?.url;

      if (!cloudinaryUrl) {
        throw new Error("تعذر استلام رابط الصورة من السيرفر");
      }

      // 2. تحديث صورة المستخدم في السيرفر
      if (typeof updateProfileImage === "function") {
        await updateProfileImage(cloudinaryUrl);
      }

      setProfileImage(cloudinaryUrl);

      // 3. تحديث الكونتيكست لتظهر الصورة في كل الشاشات فوراً
      if (updateProfileLocal) {
        updateProfileLocal({ profileImage: cloudinaryUrl });
      } else if (refreshUserProfile) {
        await refreshUserProfile();
      }

      showAlert("تم بنجاح", "تم تحديث الصورة الشخصية بنجاح", { type: "success" });
    } catch (error) {
      console.log("Avatar upload error:", error?.response?.data || error.message);
      showAlert("خطأ", "فشل تغيير الصورة الشخصية، يرجى المحاولة لاحقاً", {
        type: "error",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  // إضافة أو إزالة خدمة
  const toggleService = (srv) => {
    if (selectedServices.includes(srv)) {
      if (selectedServices.length > 1) {
        setSelectedServices(selectedServices.filter((s) => s !== srv));
      }
    } else {
      setSelectedServices([...selectedServices, srv]);
    }
  };

  const handleAddCustomService = () => {
    const trimmed = customService.trim();
    if (!trimmed) return;
    if (!selectedServices.includes(trimmed)) {
      setSelectedServices([...selectedServices, trimmed]);
    }
    setCustomService("");
  };

  // إضافة أو إزالة لغة
  const toggleLanguage = (lang) => {
    if (selectedLanguages.includes(lang)) {
      if (selectedLanguages.length > 1) {
        setSelectedLanguages(selectedLanguages.filter((l) => l !== lang));
      }
    } else {
      setSelectedLanguages([...selectedLanguages, lang]);
    }
  };

  // رفع صورة لمعرض الأعمال عبر Cloudinary
  const handlePickAndUploadPortfolio = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAlert("الإذن مطلوب", "نحتاج إذن الوصول للصور لإضافة أعمالك لمعرض التنسيقات", {
        type: "warning",
      });
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.[0]?.uri) return;

    setUploadingPortfolio(true);
    try {
      const uploadRes = await imageUpload(result.assets[0].uri, "portfolio");
      const url = uploadRes?.data?.url || uploadRes?.url;

      if (url) {
        setPortfolio((prev) => [...prev, url]);
      } else {
        throw new Error("تعذر استلام رابط الصورة");
      }
    } catch (err) {
      showAlert("خطأ", "فشل رفع الصورة إلى السيرفر، يرجى المحاولة مرة أخرى", {
        type: "error",
      });
    } finally {
      setUploadingPortfolio(false);
    }
  };

  const handleRemoveImage = (indexToRemove) => {
    setPortfolio(portfolio.filter((_, idx) => idx !== indexToRemove));
  };

  // استخراج نصوص مناطق العمل بأمان
  const getSafeWorkingAreas = () => {
    if (workingAreaText.trim()) {
      return workingAreaText
        .split(/[،,]+/)
        .map((a) => a.trim())
        .filter((a) => a.length > 0);
    }

    if (typeof user?.governorate === "string" && user.governorate.trim()) {
      return [user.governorate.trim()];
    }

    if (typeof user?.city === "string" && user.city.trim()) {
      return [user.city.trim()];
    }

    return ["القاهرة"];
  };

  // حفظ الملف التجاري
  const handleSaveProfile = async () => {
    const priceNum = Number(hourlyPrice);
    if (isNaN(priceNum) || priceNum < 100) {
      showAlert("تنبيه في السعر", "سعر الساعة يجب ألا يقل عن 100 جنيه مصري (شروط المنصة)", {
        type: "warning",
      });
      return;
    }

    if (!bio.trim()) {
      showAlert("تنبيه", "يرجى كتابة نبذة تعريفية قصيرة توضح خبرتك وأسلوبك للعملاء", {
        type: "warning",
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        specialty,
        hourlyPrice: priceNum,
        experienceYears: Number(experienceYears) || 0,
        bio: bio.trim(),
        serviceDescription: serviceDescription.trim() || bio.trim(),
        services: selectedServices.length ? selectedServices : ["تنسيق ملابس مناسبات"],
        languages: selectedLanguages.length ? selectedLanguages : ["العربية"],
        portfolio,
        workingAreas: getSafeWorkingAreas(),
        gender: typeof user?.gender === "string" ? user.gender : "female",
      };

      if (isNewProfile) {
        await createStylistProfile(payload);
      } else {
        await updateStylistProfile(payload);
      }

      showAlert(
        "تم الحفظ بنجاح",
        "تم تحديث ونشر ملفك التجاري بنجاح! سيظهر حسابك للعملاء في نتائج البحث والاستكشاف.",
        {
          type: "success",
          confirmText: "حسناً",
          onOk: () => navigation.goBack(),
        }
      );
    } catch (err) {
      console.log("Save Profile Error:", err.response?.data || err.message);
      const message =
        getArabicErrorMessage(err, "حدث خطأ أثناء حفظ الملف التجاري");
      showAlert("فشل الحفظ", message, { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  if (loadingInitial) {
    return (
      <SafeAreaView style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={AppColors.primary} />
        <Text style={styles.loadingText}>جاري جلب تفاصيل الملف المهني...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <BackButton />
            <Text style={styles.headerTitle}>
              {isNewProfile ? "إنشاء الملف التجاري" : "تعديل الملف التجاري"}
            </Text>
            <View style={{ width: 38 }} />
          </View>

          {/* قسم الصورة الشخصية */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarWrapper}>
              <Image
                source={{
                  uri:
                    profileImage ||
                    user?.profileImage ||
                    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300",
                }}
                style={styles.avatarImg}
              />
              {uploadingAvatar && (
                <View style={styles.avatarOverlay}>
                  <ActivityIndicator size="small" color={AppColors.white} />
                </View>
              )}
            </View>
            <TouchableOpacity
              style={styles.changeAvatarBtn}
              onPress={handleChangeAvatar}
              disabled={uploadingAvatar}
              activeOpacity={0.8}
            >
              <Ionicons name="camera-outline" size={17} color={AppColors.primary} />
              <Text style={styles.changeAvatarText}>
                {uploadingAvatar ? "جاري الرفع..." : "تغيير الصورة الشخصية"}
              </Text>
            </TouchableOpacity>
          </View>

          {/* 1. التخصص الأساسي */}
          <Text style={styles.sectionTitle}>التخصص الأساسي</Text>
          <View style={styles.specialtyRow}>
            <TouchableOpacity
              style={[
                styles.specialtyCard,
                specialty === "stylist" && styles.specialtyCardActive,
              ]}
              onPress={() => setSpecialty("stylist")}
              activeOpacity={0.8}
            >
              <Ionicons
                name="color-palette-outline"
                size={26}
                color={specialty === "stylist" ? AppColors.primary : AppColors.textSubtle}
              />
              <Text
                style={[
                  styles.specialtyText,
                  specialty === "stylist" && styles.specialtyTextActive,
                ]}
              >
                ستايلست مظهر
              </Text>
              <Text style={styles.specialtySubText}>Stylist</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.specialtyCard,
                specialty === "personal_shopper" && styles.specialtyCardActive,
              ]}
              onPress={() => setSpecialty("personal_shopper")}
              activeOpacity={0.8}
            >
              <Ionicons
                name="bag-handle-outline"
                size={26}
                color={specialty === "personal_shopper" ? AppColors.primary : AppColors.textSubtle}
              />
              <Text
                style={[
                  styles.specialtyText,
                  specialty === "personal_shopper" && styles.specialtyTextActive,
                ]}
              >
                مرافق تسوق
              </Text>
              <Text style={styles.specialtySubText}>Personal Shopper</Text>
            </TouchableOpacity>
          </View>

          {/* 2. السعر والخبرة */}
          <View style={styles.rowInputs}>
            <View style={styles.halfInputBox}>
              <Text style={styles.inputLabel}>سعر الساعة (EGP)</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.textInputCentered}
                  keyboardType="numeric"
                  value={hourlyPrice}
                  onChangeText={setHourlyPrice}
                  placeholder="150"
                  placeholderTextColor={AppColors.placeholder}
                />
              </View>
              <Text style={styles.hintText}>الحد الأدنى 100 ج.م</Text>
            </View>

            <View style={styles.halfInputBox}>
              <Text style={styles.inputLabel}>سنوات الخبرة</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.textInputCentered}
                  keyboardType="numeric"
                  value={experienceYears}
                  onChangeText={setExperienceYears}
                  placeholder="2"
                  placeholderTextColor={AppColors.placeholder}
                />
              </View>
              <Text style={styles.hintText}>عدد السنوات</Text>
            </View>
          </View>

          {/* 3. النبذة التعريفية */}
          <Text style={styles.sectionTitle}>نبذة عنك وعن خبرتك</Text>
          <TextInput
            style={[styles.inputBox, styles.multilineBox]}
            multiline
            numberOfLines={3}
            value={bio}
            onChangeText={setBio}
            placeholder="اكتب نبذة تشرح أسلوبك في تنسيق الملابس والخبرات التي تمتلكها..."
            placeholderTextColor={AppColors.placeholder}
            textAlign="right"
          />

          {/* 4. مناطق تقديم الخدمة */}
          <Text style={styles.sectionTitle}>مناطق تقديم الخدمة</Text>
          <TextInput
            style={styles.inputBox}
            value={workingAreaText}
            onChangeText={setWorkingAreaText}
            placeholder="مثال: المعادي، التجمع الخامس، الشيخ زايد (افصل بفاصلة)"
            placeholderTextColor={AppColors.placeholder}
            textAlign="right"
          />

          {/* 5. الخدمات المقدمة للعميل */}
          <Text style={styles.sectionTitle}>الخدمات المقدمة للعميل</Text>
          <View style={styles.tagsRow}>
            {PRESET_SERVICES.map((service) => {
              const isSelected = selectedServices.includes(service);
              return (
                <TouchableOpacity
                  key={service}
                  style={[styles.tagPill, isSelected && styles.tagPillActive]}
                  onPress={() => toggleService(service)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.tagText, isSelected && styles.tagTextActive]}>
                    {service} {isSelected ? "✓" : "+"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* إضافة خدمة مخصصة */}
          <View style={styles.addCustomRow}>
            <TouchableOpacity style={styles.addBtn} onPress={handleAddCustomService} activeOpacity={0.85}>
              <Text style={styles.addBtnText}>إضافة</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.addInput}
              value={customService}
              onChangeText={setCustomService}
              placeholder="أضف خدمة أخرى غير معروضة..."
              placeholderTextColor={AppColors.placeholder}
              textAlign="right"
            />
          </View>

          {/* 6. اللغات */}
          <Text style={styles.sectionTitle}>اللغات التي تتحدث بها</Text>
          <View style={styles.tagsRow}>
            {PRESET_LANGUAGES.map((lang) => {
              const isSelected = selectedLanguages.includes(lang);
              return (
                <TouchableOpacity
                  key={lang}
                  style={[styles.tagPill, isSelected && styles.tagPillActive]}
                  onPress={() => toggleLanguage(lang)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.tagText, isSelected && styles.tagTextActive]}>
                    {lang} {isSelected ? "✓" : ""}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 7. معرض الأعمال (Portfolio) */}
          <Text style={styles.sectionTitle}>معرض التنسيقات السابقة (Portfolio)</Text>
          <Text style={styles.subHintText}>
            أضف صوراً لأعمالك وتنسيقاتك لرفع ثقة العملاء وزيادة طلبات الحجز
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.portfolioScroll}>
            <TouchableOpacity
              style={styles.addPortfolioBox}
              onPress={handlePickAndUploadPortfolio}
              disabled={uploadingPortfolio}
              activeOpacity={0.8}
            >
              {uploadingPortfolio ? (
                <ActivityIndicator color={AppColors.primary} />
              ) : (
                <>
                  <Feather name="plus-circle" size={26} color={AppColors.primary} />
                  <Text style={styles.addPortfolioText}>إضافة صورة</Text>
                </>
              )}
            </TouchableOpacity>

            {portfolio.map((imgUrl, index) => (
              <View key={index} style={styles.portfolioThumbWrap}>
                <Image source={{ uri: imgUrl }} style={styles.portfolioThumbImg} />
                <TouchableOpacity
                  style={styles.deleteBadge}
                  onPress={() => handleRemoveImage(index)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="close" size={14} color={AppColors.white} />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>

          {/* زر الحفظ الأساسي */}
          <TouchableOpacity
            style={[styles.submitButton, saving && styles.submitButtonDisabled]}
            onPress={handleSaveProfile}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator color={AppColors.white} size="small" />
            ) : (
              <Text style={styles.submitButtonText}>
                {isNewProfile ? "نشر وتفعيل الملف التجاري" : "حفظ التغييرات"}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  scrollContent: { padding: 20, paddingBottom: 50 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, color: AppColors.textMuted, fontSize: 14, fontWeight: "600" },

  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  headerTitle: { fontSize: 18.5, fontWeight: "800", color: AppColors.text },

  avatarSection: {
    alignItems: "center",
    marginBottom: 20,
  },
  avatarWrapper: {
    position: "relative",
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2.5,
    borderColor: AppColors.primary,
    overflow: "hidden",
    backgroundColor: AppColors.white,
  },
  avatarImg: {
    width: "100%",
    height: "100%",
  },
  avatarOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(31, 26, 27, 0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
  changeAvatarBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 10,
  },
  changeAvatarText: {
    color: AppColors.primary,
    fontSize: 12.5,
    fontWeight: "700",
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: AppColors.text,
    marginTop: 18,
    marginBottom: 10,
    textAlign: "right",
  },
  subHintText: {
    fontSize: 12,
    color: AppColors.textMuted,
    textAlign: "right",
    marginBottom: 12,
    marginTop: -4,
    lineHeight: 18,
  },

  specialtyRow: { flexDirection: "row", gap: 12 },
  specialtyCard: {
    flex: 1,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  specialtyCardActive: {
    borderColor: AppColors.primary,
    backgroundColor: AppColors.surfaceSoft,
  },
  specialtyText: { fontSize: 13.5, fontWeight: "700", color: AppColors.textMuted },
  specialtyTextActive: { color: AppColors.primary, fontWeight: "800" },
  specialtySubText: { fontSize: 11, color: AppColors.textSubtle },

  rowInputs: { flexDirection: "row", gap: 12, marginTop: 10 },
  halfInputBox: { flex: 1 },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: AppColors.text,
    marginBottom: 6,
    textAlign: "center",
  },
  inputWrapper: {
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 14,
    height: 48,
    justifyContent: "center",
  },
  textInputCentered: {
    fontSize: 15.5,
    fontWeight: "700",
    color: AppColors.text,
    textAlign: "center",
  },
  hintText: { fontSize: 11, color: AppColors.textSubtle, textAlign: "center", marginTop: 4 },

  inputBox: {
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 14,
    color: AppColors.text,
  },
  multilineBox: { minHeight: 85, textAlignVertical: "top" },

  tagsRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  tagPill: {
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  tagPillActive: {
    backgroundColor: AppColors.surfaceSoft,
    borderColor: AppColors.primary,
  },
  tagText: { fontSize: 12.5, color: AppColors.textMuted, fontWeight: "600" },
  tagTextActive: { color: AppColors.primary, fontWeight: "800" },

  addCustomRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginTop: 10,
    gap: 8,
  },
  addInput: {
    flex: 1,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 14,
    fontSize: 13,
    color: AppColors.text,
  },
  addBtn: {
    backgroundColor: AppColors.gold,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  addBtnText: { color: AppColors.text, fontWeight: "800", fontSize: 13 },

  portfolioScroll: { flexDirection: "row", marginTop: 6, marginBottom: 16 },
  addPortfolioBox: {
    width: 95,
    height: 125,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: AppColors.primary,
    backgroundColor: AppColors.surfaceSoft,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 12,
  },
  addPortfolioText: { fontSize: 11, color: AppColors.primary, fontWeight: "700", marginTop: 4 },
  portfolioThumbWrap: {
    width: 95,
    height: 125,
    borderRadius: 16,
    overflow: "hidden",
    marginLeft: 12,
    position: "relative",
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  portfolioThumbImg: { width: "100%", height: "100%" },
  deleteBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: "rgba(31, 26, 27, 0.7)",
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
  },

  submitButton: {
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    height: 52,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 26,
    elevation: 3,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  submitButtonDisabled: { opacity: 0.65 },
  submitButtonText: { color: AppColors.white, fontSize: 15.5, fontWeight: "800" },
});