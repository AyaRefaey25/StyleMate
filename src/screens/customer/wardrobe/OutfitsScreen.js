/**
 * OutfitsScreen.js - استوديو التنسيق الذكي وغرفة القياس الافتراضية (Virtual Try-On)
 */
import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  Platform,

  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  FlatList,
  ActivityIndicator,
  Alert,
  PanResponder,
  Animated,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import useFocusRefresh from "../../../hooks/useFocusRefresh";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { captureRef } from "react-native-view-shot";
import { uploadImageToCloudinary, deleteWardrobeItem } from "../../../api/wardrobe";
import { saveOutfitLocal, scheduleOutfitPlannerLocal } from "../../../utils/outfitStorage";
import {
  createShapeModel,
  getShapeModel,
  deleteShapeModel,
  requestVirtualTryOn,
    getTryOnResult,
} from "../../../api/ai";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import { AppColors } from "../../../styles/colors";
const STUDIO_ITEMS_STORAGE_KEY = "@murafiq_studio_items";

const OUTFIT_CATEGORIES = [
  { id: "all", label: "الكل" },
  { id: "top", label: "بلوزات وتوبات" },
  { id: "bottom", label: "بناطيل وتنانير" },
  { id: "dress", label: "فساتين وأطقم" },
  { id: "outerwear", label: "جاكيتات ومعاطف" },
  { id: "shoes", label: "أحذية" },
];

function DraggableGarment({ item, onRemove }) {
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.setOffset({
          x: pan.x._value,
          y: pan.y._value,
        });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: () => {
        pan.flattenOffset();
      },
    })
  ).current;

  const itemImg =
    item.imageUrl ||
    item.image?.url ||
    item.url ||
    (item.sourceUploadRef ? `https://res.cloudinary.com/s2mm691a/image/upload/${item.sourceUploadRef}` : null) ||
    (item.uploadRef ? `https://res.cloudinary.com/s2mm691a/image/upload/${item.uploadRef}` : null);

  return (
    <Animated.View
      style={[
        styles.draggableItemContainer,
        { transform: [{ translateX: pan.x }, { translateY: pan.y }] },
      ]}
      {...panResponder.panHandlers}
    >
      <Image source={{ uri: itemImg }} style={styles.draggableImage} resizeMode="contain" />
      <TouchableOpacity
        style={styles.removePieceBtn}
        onPress={() => onRemove(item._id || item.id)}
      >
        <Ionicons name="close-circle" size={18} color={AppColors.primary} />
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function OutfitsScreen({ navigation, route }) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [studioItems, setStudioItems] = useState([]);
  const [activeCanvasItems, setActiveCanvasItems] = useState([]);
  const [avatarImage, setAvatarImage] = useState(null);
  const [tryOnResultImage, setTryOnResultImage] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [isGeneratingTryOn, setIsGeneratingTryOn] = useState(false);

  const avatarCaptureRef = useRef(null);

  const [saveModalVisible, setSaveModalVisible] = useState(false);
  const [isSavingOutfit, setIsSavingOutfit] = useState(false);
  const [outfitTitle, setOutfitTitle] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
const [shapeModelId, setShapeModelId] = useState(null);

  // القطع في الاستوديو محفوظة على الموبايل: بنقراها كل مرة (مش طلب للسيرفر)
  useFocusEffect(
    useCallback(() => {
      loadStudioItems();
    }, [])
  );
  // المجسم من السيرفر: بقاعدة الـ 30 ثانية
  useFocusRefresh(() => {
    fetchActiveShapeModel();
  }, []);

  const detectItemSlot = (item) => {
    const raw = (item.category || item.slot || item.type || item.subcategory || "").toLowerCase();
    if (raw.includes("dress") || raw.includes("فستان")) return "dress";
    if (raw.includes("bottom") || raw.includes("pant") || raw.includes("skirt") || raw.includes("بنطلون") || raw.includes("تنورة")) return "bottom";
    if (raw.includes("jacket") || raw.includes("coat") || raw.includes("outerwear") || raw.includes("جاكيت") || raw.includes("معطف")) return "outerwear";
    if (raw.includes("shoe") || raw.includes("حذاء")) return "shoes";
    return "top";
  };

  const loadStudioItems = async () => {
    try {
      const raw = await AsyncStorage.getItem(STUDIO_ITEMS_STORAGE_KEY);
      if (raw) setStudioItems(JSON.parse(raw));
    } catch (e) {
      console.log("Error loading studio items:", e);
    }
  };

  const saveStudioItems = async (items) => {
    try {
      setStudioItems(items);
      await AsyncStorage.setItem(STUDIO_ITEMS_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.log("Error saving studio items:", e);
    }
  };

  // استقبال القطعة القادمة من الخزانة وتحديد فئتها
  useEffect(() => {
    const incoming = route?.params?.incomingItem;
    if (incoming) {
      const incomingId = incoming._id || incoming.id;
      const targetSlot = detectItemSlot(incoming);

      AsyncStorage.getItem(STUDIO_ITEMS_STORAGE_KEY).then((raw) => {
        const currentList = raw ? JSON.parse(raw) : [];
        const exists = currentList.some((i) => (i._id || i.id) === incomingId);
        const updated = exists ? currentList : [incoming, ...currentList];
        saveStudioItems(updated);
      });

      setSelectedCategory(targetSlot);
      navigation.setParams({ incomingItem: undefined });
    }
  }, [route?.params?.incomingItem]);

 // 1. جلب مجسم الجسم (Shape Model) من السيرفر وعرضه
  const fetchActiveShapeModel = async () => {
    try {
      const res = await getShapeModel();
      console.log("SHAPE MODEL DATA:", JSON.stringify(res, null, 2)); // اطبعي في الـ Console لنرى شكل الرد

      const model = res?.data || res || {};

      // 📍 حفظ معرف المجسم لاستخدامه في القياس
      if (model.id || model._id) {
        setShapeModelId(model.id || model._id);
      }
      
      // استخراج رابط الصورة أو بناءه من imageRef
    let img =
        model.signedUrl ||
        model.imageUrl ||
        model.url ||
        model.photoUrl ||
        model.secure_url;

      if (!img && (model.imageRef || model.uploadRef)) {
        const ref = model.imageRef || model.uploadRef;
        img = `https://res.cloudinary.com/s2mm691a/image/upload/${ref}`;
      }

      if (img) {
        setAvatarImage(img);
      }
    } catch (err) {
      console.log("No active shape model on server:", err?.message);
    }
  };

  // 2. رفع وتحديث مجسم الجسم (Shape Model) في السيرفر
  const handlePickAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.9,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setUploadingAvatar(true);
        const uploadRes = await uploadImageToCloudinary(result.assets[0].uri, "shape-models");
        const uploadRef = typeof uploadRes === "string" ? uploadRes : uploadRes?.public_id;

        // إرسال الـ uploadRef للباك إند لحفظ المجسم البيومتري
        await createShapeModel(uploadRef);
        await fetchActiveShapeModel();
      }
    } catch (err) {
      console.log("Shape model creation error:", err?.response?.data || err?.message);
      Alert.alert("خطأ", "تعذر حفظ مجسم الجسم في السيرفر.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  // 3. حذف مجسم الجسم من السيرفر
  const handleRemoveAvatar = async () => {
    try {
      await deleteShapeModel();
      setAvatarImage(null);
      setTryOnResultImage(null);
    } catch (e) {
      console.log("Error deleting shape model:", e?.message);
      setAvatarImage(null);
    }
  };

  const handleToggleGarment = (item) => {
    const itemId = item._id || item.id;
    const exists = activeCanvasItems.some((i) => (i._id || i.id) === itemId);

    if (exists) {
      setActiveCanvasItems(activeCanvasItems.filter((i) => (i._id || i.id) !== itemId));
    } else {
      setActiveCanvasItems([...activeCanvasItems, item]);
    }
    setTryOnResultImage(null);
  };

  const handleRemoveCanvasItem = (itemId) => {
    setActiveCanvasItems(activeCanvasItems.filter((i) => (i._id || i.id) !== itemId));
    setTryOnResultImage(null);
  };

  const handlePermanentDelete = async (itemId) => {
    try {
      await deleteWardrobeItem(itemId);
      const updated = studioItems.filter((i) => (i._id || i.id) !== itemId);
      await saveStudioItems(updated);
      setActiveCanvasItems((prev) => prev.filter((i) => (i._id || i.id) !== itemId));
    } catch (err) {
      Alert.alert("تعذر الحذف", "حدث خطأ أثناء حذف القطعة من السيرفر.");
    }
  };

// 4. توليد القياس الافتراضي بالذكاء الاصطناعي ومتابعة المعالجة حتى اكتمالها
  const handleVirtualTryOn = async () => {
    if (!avatarImage || !shapeModelId) {
      Alert.alert("الموديل مطلوب", "يرجى إضافة صورة مجسم الجسم (الموديل) أولاً.");
      return;
    }

    if (activeCanvasItems.length === 0) {
      Alert.alert("اختاري قطعة", "حددي قطعة ملابس واحدة على الأقل من القائمة لتجربتها.");
      return;
    }

    try {
      setIsGeneratingTryOn(true);
      const targetGarment = activeCanvasItems[0];
      const garmentItemId = targetGarment._id || targetGarment.id;

      // 1. إرسال الطلب للسيرفر واستلام معرّف المحاولة
      const res = await requestVirtualTryOn(shapeModelId, garmentItemId);
      const initialData = res?.data || res || {};
      const tryOnId = initialData.id || initialData._id;

      let finalImg =
        initialData.signedUrl ||
        initialData.resultImageUrl ||
        initialData.outputUrl ||
        initialData.imageUrl;

      // 2. متابعة مهمة الطابور (Polling) إذا كان الرد 202 Accepted
      if (!finalImg && tryOnId) {
        let attempts = 0;
        const maxAttempts = 12; // فحص كل ثانيتين لمدة 24 ثانية كحد أقصى

        while (attempts < maxAttempts && !finalImg) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          attempts++;

          try {
            const checkRes = await getTryOnResult(tryOnId);
console.log("TRY-ON DATA CONTENT:", JSON.stringify(checkRes?.data, null, 2));
            const statusData = checkRes?.data || checkRes || {};

            if (statusData.status === "completed" || statusData.signedUrl || statusData.resultImageUrl) {
              finalImg =
                statusData.signedUrl ||
                statusData.resultImageUrl ||
                statusData.outputUrl ||
                statusData.imageUrl;
              break;
            } else if (statusData.status === "failed") {
              throw new Error(statusData.error || "فشلت عملية التوليد في السيرفر");
            }
          } catch (pollErr) {
            console.log("Checking generation progress...", attempts);
          }
        }
      }

      if (finalImg) {
        setTryOnResultImage(finalImg);
        Alert.alert("اكتمل القياس الافتراضي ✨", "تم تركيب القطعة على مجسمك بنجاح!");
      } else {
        Alert.alert("جاري المعالجة", "المهمة قيد التنفيذ بالسيرفر، يمكنك مراجعتها بعد قليل.");
      }
    } catch (err) {
      console.log("Virtual Try-On error:", err?.response?.data || err?.message);
      const msg = getArabicErrorMessage(err, "تعذر إجراء القياس الافتراضي.");
      Alert.alert("تنبيه", msg);
    } finally {
      setIsGeneratingTryOn(false);
    }
  };

  const handleInitiateSaveOutfit = async () => {
    if (activeCanvasItems.length === 0) {
      Alert.alert("تنبيه", "ركّبي قطعة واحدة على الأقل قبل حفظ الإطلالة.");
      return;
    }
    setSaveModalVisible(true);
  };

  const handleSaveToClosetOnly = async () => {
    try {
      const newOutfit = {
        id: Date.now().toString(),
        title: outfitTitle || "إطلالة منسقة",
        items: activeCanvasItems.map((item) => ({
          id: item._id || item.id,
          imageUrl: item.imageUrl || item.image?.url || item.url,
        })),
        createdAt: new Date().toISOString(),
      };

      await saveOutfitLocal(newOutfit);
      setSaveModalVisible(false);
      Alert.alert("تم الحفظ ✨", "تم حفظ الإطلالة بجميع قطعها في خزانتك!");
    } catch (e) {
      Alert.alert("خطأ", "تعذر حفظ الإطلالة.");
    }
  };

  const handleSaveAndSchedulePlanner = async () => {
    try {
      const newPlannedOutfit = {
        id: Date.now().toString(),
        title: outfitTitle || "إطلالة مخططة",
        items: activeCanvasItems.map((item) => ({
          id: item._id || item.id,
          imageUrl: item.imageUrl || item.image?.url || item.url,
        })),
        scheduledDate: selectedDate,
      };

      await scheduleOutfitPlannerLocal(newPlannedOutfit);
      setSaveModalVisible(false);

      try {
        navigation.navigate("WardrobeTab", {
          screen: "PlannerStack",
          params: { selectedDate, newOutfit: newPlannedOutfit },
        });
      } catch (e) {
        navigation.goBack();
      }
    } catch (e) {
      Alert.alert("خطأ", "تعذر جدولة الإطلالة.");
    }
  };

  const categoryItems = studioItems.filter((item) => {
    if (!selectedCategory || selectedCategory === "all") return true;
    return detectItemSlot(item) === selectedCategory;
  });

  return (
    <SafeAreaView style={styles.container}>
      {/* الهيدر العلوي */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeBtn} onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="close" size={20} color={AppColors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>غرفة القياس والتنسيق</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* شريط الفئات العلوي */}
      <View style={styles.categoriesRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesScroll}>
          {OUTFIT_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
                onPress={() => setSelectedCategory(cat.id)}
                activeOpacity={0.7}
              >
                <Text style={[styles.categoryPillText, isSelected && styles.categoryPillTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* مسرح القياس والعمود الجانبي */}
      <View style={styles.splitStage}>
        {/* مساحة العرض (Canvas) */}
        <View style={styles.avatarCard}>
          <View style={styles.avatarPhotoWrapper} ref={avatarCaptureRef} collapsable={false}>
            {/* في حال تم توليد صورة Try-on بالذكاء الاصطناعي نعرضها مباشرة */}
            {tryOnResultImage ? (
              <>
                <Image source={{ uri: tryOnResultImage }} style={styles.avatarPhotoFull} resizeMode="cover" />
                <TouchableOpacity
                  style={styles.changeAvatarBadge}
                  onPress={() => setTryOnResultImage(null)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="eye-outline" size={13} color={AppColors.primary} />
                  <Text style={styles.changeAvatarText}>الرجوع للمجسم الأصلي</Text>
                </TouchableOpacity>
              </>
            ) : avatarImage ? (
              <>
                <Image source={{ uri: avatarImage }} style={styles.avatarPhotoFull} resizeMode="cover" />
                <TouchableOpacity style={styles.changeAvatarBadge} onPress={handleRemoveAvatar} activeOpacity={0.8}>
                  <Ionicons name="refresh-outline" size={13} color={AppColors.primary} />
                  <Text style={styles.changeAvatarText}>تغيير المجسم</Text>
                </TouchableOpacity>

                {/* طبقات القطع القابلة للسحب والإفلات */}
                {activeCanvasItems.map((item) => (
                  <DraggableGarment
                    key={item._id || item.id}
                    item={item}
                    onRemove={handleRemoveCanvasItem}
                  />
                ))}
              </>
            ) : (
              <TouchableOpacity style={styles.emptyAvatarBtn} onPress={handlePickAvatar} activeOpacity={0.8}>
                <View style={styles.avatarIconCircle}>
                  <Ionicons name="person-outline" size={28} color={AppColors.primary} />
                </View>
                <Text style={styles.emptyAvatarText}>إضافة مجسم الجسم (Shape Model)</Text>
                <Text style={styles.emptyAvatarSub}>ارفعي صورتك لتجربة القطع عليها افتراضياً</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* حالة رفع المجسم */}
          {uploadingAvatar && (
            <View style={styles.loaderBackdrop}>
              <ActivityIndicator size="small" color={AppColors.primary} />
              <Text style={styles.loaderText}>جارٍ تسجيل مجسم الجسم في السيرفر...</Text>
            </View>
          )}

          {/* حالة توليد القياس الافتراضي بالذكاء الاصطناعي */}
          {isGeneratingTryOn && (
            <View style={styles.loaderBackdrop}>
              <ActivityIndicator size="large" color={AppColors.primary} />
              <Text style={[styles.loaderText, { fontWeight: "800", marginTop: 12 }]}>
                جارٍ تركيب القطعة على مجسمك بالذكاء الاصطناعي...
              </Text>
            </View>
          )}
        </View>

        {/* العمود الجانبي لقطع الاستوديو */}
        <View style={styles.verticalItemsColumn}>
          {categoryItems.length === 0 ? (
            <View style={styles.emptyColumn}>
              <Ionicons name="shirt-outline" size={24} color={AppColors.gold} />
              <Text style={styles.emptyColumnText}>لا توجد قطع مضافة لهذا القسم</Text>
            </View>
          ) : (
            <FlatList
              data={categoryItems}
              keyExtractor={(item, index) => (item._id || item.id || index).toString()}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.verticalListContent}
              renderItem={({ item }) => {
                const itemImg =
                  item.imageUrl ||
                  item.image?.url ||
                  item.url ||
                  (item.uploadRef ? `https://res.cloudinary.com/s2mm691a/image/upload/${item.uploadRef}` : null);

                const itemId = item._id || item.id;
                const isSelected = activeCanvasItems.some(
                  (piece) => (piece._id || piece.id) === itemId
                );

                return (
                  <View style={styles.pieceCardWrapper}>
                    <TouchableOpacity
                      style={[styles.pieceCard, isSelected && styles.pieceCardActive]}
                      onPress={() => handleToggleGarment(item)}
                      activeOpacity={0.8}
                    >
                      <Image source={{ uri: itemImg }} style={styles.pieceImg} resizeMode="contain" />
                      {isSelected && (
                        <View style={styles.wornCheckBadge}>
                          <Ionicons name="checkmark" size={11} color={AppColors.white} />
                        </View>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.pieceDeleteBtn}
                      onPress={() => handlePermanentDelete(itemId)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Ionicons name="close-circle" size={18} color="#B04A4A" />
                    </TouchableOpacity>
                  </View>
                );
              }}
            />
          )}
        </View>
      </View>

      {/* الأزرار السفلية */}
      <View style={styles.bottomActions}>
        <TouchableOpacity
          style={styles.aiStyleBtn}
          activeOpacity={0.85}
          onPress={handleVirtualTryOn}
          disabled={isGeneratingTryOn}
        >
          <Ionicons name="sparkles" size={17} color={AppColors.primary} />
          <Text style={styles.aiStyleBtnText}>بروفة ذكية </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.saveOutfitBtn}
          activeOpacity={0.85}
          onPress={handleInitiateSaveOutfit}
        >
          <Text style={styles.saveOutfitBtnText}>حفظ الإطلالة</Text>
        </TouchableOpacity>
      </View>

      {/* نافذة حفظ الإطلالة وجدولتها في البلانر */}
      <Modal
        visible={saveModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSaveModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>حفظ الإطلالة المنسقة </Text>
            <Text style={styles.modalSubLabel}>
              القطع المختارة في هذه الإطلالة ({activeCanvasItems.length}):
            </Text>

            <View style={styles.modalPiecesRow}>
              {activeCanvasItems.map((item, index) => {
                const imgUri = item.imageUrl || item.image?.url || item.url;
                return (
                  <View key={index} style={styles.modalPieceBox}>
                    <Image source={{ uri: imgUri }} style={{ width: "100%", height: "100%" }} resizeMode="contain" />
                  </View>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.modalBtnSchedule}
              activeOpacity={0.85}
              onPress={handleSaveAndSchedulePlanner}
            >
              <Text style={styles.modalBtnScheduleText}>جدولة في المخطط (البلانر) 📅</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalBtnStudioOnly}
              activeOpacity={0.85}
              onPress={handleSaveToClosetOnly}
            >
              <Text style={styles.modalBtnStudioOnlyText}>حفظ في الخزانة فقط</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalBtnCancel}
              activeOpacity={0.7}
              onPress={() => setSaveModalVisible(false)}
            >
              <Text style={styles.modalBtnCancelText}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 12,
    paddingBottom: 8,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AppColors.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: AppColors.text },
  categoriesRow: { paddingVertical: 8 },
  categoriesScroll: { paddingHorizontal: 16, flexDirection: "row-reverse", gap: 8 },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  categoryPillActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  categoryPillText: { fontSize: 12, fontWeight: "700", color: AppColors.textMuted },
  categoryPillTextActive: { color: AppColors.white },
  splitStage: {
    flex: 1,
    flexDirection: "row-reverse",
    paddingHorizontal: 16,
    marginVertical: 10,
    gap: 12,
  },
  avatarCard: {
    flex: 2.2,
    backgroundColor: AppColors.white,
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    overflow: "hidden",
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarPhotoWrapper: { width: "100%", height: "100%", position: "relative", justifyContent: "center", alignItems: "center" },
  avatarPhotoFull: { width: "100%", height: "100%" },
  draggableItemContainer: {
    position: "absolute",
    top: "30%",
    left: "15%",
    width: 140,
    height: 140,
    zIndex: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  draggableImage: { width: "100%", height: "100%" },
  removePieceBtn: {
    position: "absolute",
    top: -5,
    right: -5,
    backgroundColor: AppColors.white,
    borderRadius: 10,
  },
  changeAvatarBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: AppColors.gold,
    zIndex: 30,
  },
  changeAvatarText: { fontSize: 11, fontWeight: "700", color: AppColors.primary },
  emptyAvatarBtn: { alignItems: "center", paddingHorizontal: 20 },
  avatarIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: AppColors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderWidth: 1.2,
    borderColor: AppColors.gold,
  },
  emptyAvatarText: { fontSize: 13.5, fontWeight: "800", color: AppColors.text, textAlign: "center" },
  emptyAvatarSub: { fontSize: 11, color: AppColors.textSubtle, textAlign: "center", marginTop: 6, lineHeight: 16 },
  loaderBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(251, 249, 247, 0.9)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    zIndex: 40,
  },
  loaderText: { marginTop: 8, fontSize: 12, color: AppColors.text, fontWeight: "700", textAlign: "center" },
  verticalItemsColumn: {
    flex: 1,
    backgroundColor: AppColors.white,
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    padding: 8,
  },
  verticalListContent: { gap: 10, alignItems: "center" },
  pieceCardWrapper: { width: 82, height: 94, position: "relative" },
  pieceCard: {
    width: 72,
    height: 84,
    borderRadius: 16,
    backgroundColor: AppColors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.2,
    borderColor: AppColors.border,
    position: "absolute",
    top: 10,
    left: 10,
  },
  pieceCardActive: { borderColor: AppColors.primary, borderWidth: 2 },
  pieceImg: { width: "85%", height: "85%" },
  wornCheckBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: AppColors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  pieceDeleteBtn: {
    position: "absolute",
    top: 0,
    left: 0,
    backgroundColor: AppColors.white,
    borderRadius: 10,
    zIndex: 5,
    elevation: 5,
  },
  emptyColumn: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  emptyColumnText: { fontSize: 10, color: AppColors.textSubtle, textAlign: "center", marginTop: 6 },
  bottomActions: {
    flexDirection: "row-reverse",
    paddingHorizontal: 16,
    paddingBottom: 20,
    paddingTop: 8,
    gap: 10,
  },
  saveOutfitBtn: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  saveOutfitBtnText: { color: AppColors.text, fontSize: 13.5, fontWeight: "800" },
  aiStyleBtn: {
    flex: 1.3,
    height: 50,
    borderRadius: 16,
    backgroundColor: AppColors.white,
    borderWidth: 1.5,
    borderColor: AppColors.primary,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  aiStyleBtnText: { color: AppColors.primary, fontSize: 13, fontWeight: "800" },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(31, 26, 27, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: AppColors.white,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  modalTitle: { fontSize: 16, fontWeight: "800", color: AppColors.text, textAlign: "right", marginBottom: 8 },
  modalSubLabel: { fontSize: 12, color: AppColors.textMuted, textAlign: "right", marginBottom: 8 },
  modalPiecesRow: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "center", gap: 8, marginVertical: 8 },
  modalPieceBox: { width: 65, height: 75, borderRadius: 12, backgroundColor: AppColors.surfaceSoft, borderWidth: 1, borderColor: AppColors.border, padding: 4 },
  modalBtnSchedule: {
    height: 48,
    borderRadius: 14,
    backgroundColor: AppColors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  modalBtnScheduleText: { color: AppColors.white, fontWeight: "800", fontSize: 13 },
  modalBtnStudioOnly: {
    height: 46,
    borderRadius: 14,
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1,
    borderColor: AppColors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  modalBtnStudioOnlyText: { fontSize: 13, fontWeight: "700", color: AppColors.text },
  modalBtnCancel: { height: 40, alignItems: "center", justifyContent: "center" },
  modalBtnCancelText: { fontSize: 13, fontWeight: "600", color: AppColors.textSubtle },
});