/**
 * GallaryScreen.js - شاشة الخزانة الرقمية الذكية (Smart Wardrobe)
 */
import React, { useState, useCallback } from "react";
import {
 
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { getMyWardrobe, deleteWardrobeItem } from "../../../api/wardrobe";
import { requestAiStyling } from "../../../api/ai";
import { getOutfitsLocal } from "../../../utils/outfitStorage";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// مصفوفة التصنيفات مطابقة 100% لـ WARDROBE_CATEGORY_METADATA في الباك إند
const CATEGORY_SECTIONS = [
  { key: "top", label: "بلوزات وتوبات" },
  { key: "bottom", label: "بناطيل وتنانير" },
  { key: "dress", label: "فساتين وأطقم" },
  { key: "outerwear", label: "جاكيتات ومعاطف" },
  { key: "shoes", label: "أحذية" },
  { key: "accessory", label: "إكسسوارات وحقائب" },
  { key: "others", label: "أخرى" },
];
const VALID_KEYS = new Set(["top", "bottom", "dress", "outerwear", "shoes", "accessory", "others"]);

// دالة فحص وتطبيع دقيقة تقرأ نفس ما يرجعه الباك إند بعد الـ Normalizer
const detectItemSlot = (item) => {
  if (!item) return "others";

  // استخراج الفئة من مختلف مستويات الكائن (سواء كائن مباشر أو عبر الـ normalizer / attributes)
  const rawCandidate =
    (typeof item.category === "string" ? item.category : item.category?.id || item.category?.name) ||
    item.attributes?.category ||
    item.aiClassification?.category ||
    item.normalized?.category ||
    item.slot ||
    item.type ||
    "";

  const clean = String(rawCandidate).trim().toLowerCase();

  // 1. تطابق مباشر مع الفئات السبع الرسمية
  if (VALID_KEYS.has(clean)) {
    return clean;
  }

  // 2. معالجة الجمع أو المترادفات الإنجليزية الشائعة
  if (["tops", "shirt", "blouse", "t-shirt"].includes(clean)) return "top";
  if (["bottoms", "pants", "trousers", "skirt", "jeans"].includes(clean)) return "bottom";
  if (["dresses", "suit", "jumpsuit", "set"].includes(clean)) return "dress";
  if (["jacket", "coat", "sweater", "hoodie"].includes(clean)) return "outerwear";
  if (["shoe", "sneakers", "boots", "heels", "footwear"].includes(clean)) return "shoes";
  if (["accessories", "bag", "belt", "scarf", "jewelry"].includes(clean)) return "accessory";

  return "others";
};

const getItemImage = (item) =>
  item.imageUrl ||
  item.image?.url ||
  item.url ||
  (item.uploadRef ? `https://res.cloudinary.com/s2mm691a/image/upload/${item.uploadRef}` : null);

export default function GallaryScreen({ navigation }) {
  const [wardrobe, setWardrobe] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [clearingAll, setClearingAll] = useState(false);

  // القطعة المختارة لعرض خياراتها
  const [selectedItemForAction, setSelectedItemForAction] = useState(null);
  // القطعة في وضع المعاينة بالحجم الكامل
  const [previewItem, setPreviewItem] = useState(null);

  const [aiSuggestions, setAiSuggestions] = useState([]);
  const [recentOutfits, setRecentOutfits] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");

  useFocusEffect(
    useCallback(() => {
      fetchWardrobe();
      loadRecentOutfits();
    }, [])
  );

  const loadRecentOutfits = async () => {
    const outfits = await getOutfitsLocal();
    setRecentOutfits(outfits || []);
  };

  const fetchWardrobe = async () => {
    try {
      setLoading(true);
      const res = await getMyWardrobe();
      const list =
        res?.data?.items ||
        res?.items ||
        (Array.isArray(res?.data) ? res.data : []) ||
        (Array.isArray(res) ? res : []) ||
        [];
      setWardrobe(list);

      // جلب اقتراحات الذكاء الاصطناعي إذا كانت هناك قطع مسجلة
      if (list.length >= 2) {
        fetchAiSuggestions();
      }
    } catch (err) {
      console.log("GallaryScreen fetch error:", err?.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchAiSuggestions = async () => {
    try {
      setLoadingAi(true);
      const res = await requestAiStyling({ message: "casual" });
      const suggestions = res?.data?.outfits || res?.outfits || [];
      setAiSuggestions(Array.isArray(suggestions) ? suggestions : []);
    } catch (e) {
      console.log("AI Stylist suggestion fetch error:", e?.message);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleItemPress = (item) => {
    setSelectedItemForAction(item);
  };

  const handleSendToStudio = (item) => {
    setSelectedItemForAction(null);
    setPreviewItem(null);
    navigation.navigate("Outfits", { incomingItem: item });
  };

  // 👈 تجربة القطعة بالذكاء الاصطناعي في غرفة القياس الافتراضية
  const handleVirtualTryOn = (item) => {
    setSelectedItemForAction(null);
    setPreviewItem(null);
    navigation.navigate("VirtualTryOn", { garmentItem: item });
  };

  const handleDeleteItem = async (item) => {
    const itemId = item._id || item.id;
    if (!itemId) return;

    try {
      setDeletingId(itemId);
      await deleteWardrobeItem(itemId);
      setWardrobe((prev) => prev.filter((i) => (i._id || i.id) !== itemId));
    } catch (err) {
      console.log("Delete item error:", err?.message);
      Alert.alert("خطأ", "تعذر حذف القطعة، حاولي مرة أخرى.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearWardrobe = async () => {
    if (wardrobe.length === 0) return;
    try {
      setClearingAll(true);
      for (const item of wardrobe) {
        const id = item._id || item.id;
        if (id) {
          await deleteWardrobeItem(id).catch((e) => console.log(e));
        }
      }
      setWardrobe([]);
    } finally {
      setClearingAll(false);
      fetchWardrobe();
    }
  };

  const unwornItems = wardrobe.filter(
    (item) => !item.lastWornAt && (item.wearCount || 0) === 0
  );

  const renderGarmentCard = (item, { withDelete = true } = {}) => {
    const itemId = item._id || item.id;
    const isDeleting = deletingId === itemId;

    const categoryPillsData = [
    { key: "all", label: "الكل", count: wardrobe.length },
    ...CATEGORY_SECTIONS.map((section) => ({
      key: section.key,
      label: section.label,
      count: wardrobe.filter((item) => detectItemSlot(item) === section.key).length,
    })),
  ];

  const filteredGridItems =
    selectedCategory === "all"
      ? wardrobe
      : wardrobe.filter((item) => detectItemSlot(item) === selectedCategory);



    return (
      <View key={itemId} style={styles.garmentCardWrapper}>
        <TouchableOpacity
          style={styles.garmentCard}
          activeOpacity={0.85}
          onPress={() => handleItemPress(item)}
          disabled={isDeleting}
        >
          <Image source={{ uri: getItemImage(item) }} style={styles.garmentImage} resizeMode="contain" />
          {isDeleting && (
            <View style={styles.garmentDeletingOverlay}>
              <ActivityIndicator size="small" color="#7C313D" />
            </View>
          )}
        </TouchableOpacity>

        {withDelete && (
          <TouchableOpacity
            style={styles.garmentDeleteBtn}
            onPress={() => handleDeleteItem(item)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            disabled={isDeleting}
          >
            <Ionicons name="close-circle" size={18} color="#B04A4A" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderGridCard = (item) => {
    const itemId = item._id || item.id;
    const isDeleting = deletingId === itemId;

    return (
      <View key={itemId} style={styles.gridCardWrapper}>
        <TouchableOpacity
          style={styles.gridCard}
          activeOpacity={0.85}
          onPress={() => handleItemPress(item)}
          disabled={isDeleting}
        >
          <Image source={{ uri: getItemImage(item) }} style={styles.gridCardImage} resizeMode="contain" />
          {isDeleting && (
            <View style={styles.garmentDeletingOverlay}>
              <ActivityIndicator size="small" color="#7C313D" />
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.garmentDeleteBtn}
          onPress={() => handleDeleteItem(item)}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          disabled={isDeleting}
        >
          <Ionicons name="close-circle" size={18} color="#B04A4A" />
        </TouchableOpacity>
      </View>
    );
  };

  const categoryPillsData = [
    { key: "all", label: "الكل", count: wardrobe.length },
    ...CATEGORY_SECTIONS.map((section) => ({
      key: section.key,
      label: section.label,
      count: wardrobe.filter((item) => detectItemSlot(item) === section.key).length,
    })),
  ];

  const filteredGridItems =
    selectedCategory === "all"
      ? wardrobe
      : wardrobe.filter((item) => detectItemSlot(item) === selectedCategory);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* الهيدر العلوي */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>خزانتي </Text>
        </View>

        {/* 1. آخر الإطلالات */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>آخر الإطلالات المنسقة</Text>
        </View>
        {recentOutfits.length === 0 ? (
          <View style={styles.horizontalList}>
            <View style={styles.emptyMoodCard}>
              <View style={styles.emptyMoodInner}>
                <Ionicons name="sparkles-outline" size={24} color="#DFCEB4" />
                <Text style={styles.emptyHintText}>نسّقي إطلالتك الأولى الآن</Text>
              </View>
            </View>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
            {recentOutfits.map((outfit) => {
              const outfitItems = outfit.items || [];
              return (
                <View key={outfit.id} style={styles.emptyMoodCard}>
                  <View style={styles.outfitCollageWrap}>
                    {outfitItems.length > 0 ? (
                      <View style={styles.collageGrid}>
                        {outfitItems.slice(0, 4).map((piece, pIdx) => (
                          <Image
                            key={pIdx}
                            source={{ uri: piece.imageUrl }}
                            style={{
                              width: outfitItems.length === 1 ? "90%" : "45%",
                              height: outfitItems.length === 1 ? "90%" : "45%",
                            }}
                            resizeMode="contain"
                          />
                        ))}
                      </View>
                    ) : (
                      <Image
                        source={{ uri: outfit.imageUrl }}
                        style={{ width: "90%", height: "90%" }}
                        resizeMode="contain"
                      />
                    )}
                  </View>
                  <Text style={styles.outfitTitleText}>
                    {outfit.title || "إطلالة خاصة"}
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        )}

        {/* 2. اقتراحات الذكاء الاصطناعي (AI Stylist) */}
        <View style={styles.sectionRow}>
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
            <Ionicons name="sparkles" size={16} color="#7C313D" />
            <Text style={styles.sectionTitle}>اقتراحات المساعد الذكي </Text>
          </View>
          {wardrobe.length >= 2 && (
            <TouchableOpacity onPress={fetchAiSuggestions} disabled={loadingAi}>
              <Text style={styles.refreshAiLink}>
                {loadingAi ? "جاري التنسيق..." : "اقتراح جديد "}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {loadingAi ? (
          <View style={styles.aiLoadingBox}>
            <ActivityIndicator size="small" color="#7C313D" />
            <Text style={styles.aiLoadingText}>مساعدك الذكي  يقوم بتحليل وتنسيق قطعك...</Text>
          </View>
        ) : aiSuggestions.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
            {aiSuggestions.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={styles.emptyMoodCard}
                activeOpacity={0.85}
                onPress={() => navigation.navigate("Outfits", { aiOutfit: item })}
              >
                <View style={styles.outfitCollageWrap}>
                  <Image source={{ uri: item.imageUrl || item.coverImage }} style={{ width: "85%", height: "85%" }} resizeMode="contain" />
                </View>
                <Text style={styles.outfitTitleText}>{item.title || `تنسيق ${index + 1}`}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.emptyAiBox}>
            <Ionicons name="bulb-outline" size={24} color="#DFCEB4" />
            <Text style={styles.emptyCategoryText}>
              {wardrobe.length < 2
                ? "أضيفي قطعتين على الأقل ليقوم المساعد الذكي باقتراح إطلالاتك"
                : "انقري على 'اقتراح جديد' لتوليد أطقم منسقة من خزانتك"}
            </Text>
          </View>
        )}

        {/* 3. قطع لسه ما اتلبستش */}
        {unwornItems.length > 0 && (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>قطع لم تُنسّق بعد</Text>
              <Text style={styles.sectionSubtitle}>جربي تنسيقها في إطلالة جديدة </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
              {unwornItems.map((item) => renderGarmentCard(item, { withDelete: false }))}
            </ScrollView>
          </>
        )}

        {/* 4. أقسام الخزانة */}
        <View style={styles.categoriesHeaderRow}>
          <Text style={styles.categoriesHeaderTitle}>أقسام الخزانة</Text>
          <TouchableOpacity onPress={handleClearWardrobe} disabled={clearingAll}>
            {clearingAll ? (
              <ActivityIndicator size="small" color="#B04A4A" />
            ) : (
              <Text style={styles.clearAllLink}>تفريغ الخزانة</Text>
            )}
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="small" color="#7C313D" style={{ marginVertical: 30 }} />
        ) : (
          <>
            {/* فلتر الفئات - Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pillsRow}
            >
              {categoryPillsData.map((cat) => {
                const isActive = selectedCategory === cat.key;
                return (
                  <TouchableOpacity
                    key={cat.key}
                    style={[styles.pill, isActive && styles.pillActive]}
                    activeOpacity={0.8}
                    onPress={() => setSelectedCategory(cat.key)}
                  >
                    <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                      {cat.label}
                    </Text>
                    <Text style={[styles.pillCount, isActive && styles.pillCountActive]}>
                      {cat.count}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* الشبكة الموحدة لنتيجة الفلترة */}
            {filteredGridItems.length === 0 ? (
              <View style={styles.emptyCategoryBox}>
                <Ionicons name="shirt-outline" size={24} color="#DFCEB4" />
                <Text style={styles.emptyCategoryText}>لا توجد قطع مسجلة في هذا القسم بعد</Text>
              </View>
            ) : (
              <View style={styles.gridWrap}>
                {filteredGridItems.map((item) => renderGridCard(item))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* نافذة خيارات القطعة المخصصة */}
      <Modal
        visible={!!selectedItemForAction}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedItemForAction(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.actionModalCard}>
            <Text style={styles.actionModalTitle}>خيارات القطعة </Text>
            <Text style={styles.actionModalSubtitle}>حددي الإجراء المطلوب لهذه القطعة</Text>

            {/* تجربة بالذكاء الاصطناعي */}
            <TouchableOpacity
              style={styles.modalActionBtnAi}
              activeOpacity={0.85}
              onPress={() => handleVirtualTryOn(selectedItemForAction)}
            >
              <Ionicons name="sparkles" size={17} color="#FFFFFF" />
              <Text style={styles.modalActionBtnAiText}>تجربة القطعة  (Virtual Try-On)</Text>
            </TouchableOpacity>

            {/* إرسال للاستوديو */}
            <TouchableOpacity
              style={styles.modalActionBtnPrimary}
              activeOpacity={0.8}
              onPress={() => handleSendToStudio(selectedItemForAction)}
            >
              <Ionicons name="color-palette-outline" size={18} color="#1F1A1B" />
              <Text style={styles.modalActionBtnPrimaryText}>إرسال إلى استوديو التنسيق</Text>
            </TouchableOpacity>

            {/* معاينة بالحجم الكامل */}
            <TouchableOpacity
              style={styles.modalActionBtnSecondary}
              activeOpacity={0.8}
              onPress={() => {
                const item = selectedItemForAction;
                setSelectedItemForAction(null);
                setPreviewItem(item);
              }}
            >
              <Ionicons name="scan-outline" size={18} color="#1F1A1B" />
              <Text style={styles.modalActionBtnSecondaryText}>معاينة القطعة بالحجم الكامل</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalActionBtnCancel}
              activeOpacity={0.7}
              onPress={() => setSelectedItemForAction(null)}
            >
              <Text style={styles.modalActionBtnCancelText}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* نافذة معاينة القطعة بالحجم الكامل */}
      <Modal
        visible={!!previewItem}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.previewCard}>
            <TouchableOpacity
              style={styles.closePreviewBtn}
              onPress={() => setPreviewItem(null)}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={22} color="#1F1A1B" />
            </TouchableOpacity>

            {previewItem && (
              <>
                <Image
                  source={{ uri: getItemImage(previewItem) }}
                  style={styles.fullPreviewImage}
                  resizeMode="contain"
                />

                <TouchableOpacity
                  style={styles.modalActionBtnAi}
                  activeOpacity={0.85}
                  onPress={() => handleVirtualTryOn(previewItem)}
                >
                  <Ionicons name="sparkles" size={17} color="#FFFFFF" />
                  <Text style={styles.modalActionBtnAiText}>تجربة القطعة  (Virtual Try-On)</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FBF9F7" },
  scrollContent: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 40 },
  pageHeader: { marginBottom: 14 },
  pageTitle: { fontSize: 22, fontWeight: "800", color: "#1F1A1B", textAlign: "right" },
  sectionRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    marginTop: 18,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#1F1A1B", textAlign: "right" },
  sectionSubtitle: { fontSize: 11, color: "#8A8183" },
  refreshAiLink: { fontSize: 12, fontWeight: "800", color: "#7C313D" },
  clearAllLink: { fontSize: 12, fontWeight: "700", color: "#B04A4A" },
  categoriesHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 26,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#ECE5DE",
  },
  categoriesHeaderTitle: { fontSize: 17, fontWeight: "800", color: "#1F1A1B", textAlign: "right" },
  horizontalList: { flexDirection: "row-reverse", gap: 10, paddingVertical: 2 },
  garmentCardWrapper: { width: 90, height: 100, position: "relative" },
  garmentCard: {
    width: 90,
    height: 100,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  garmentImage: { width: "80%", height: "80%" },
  garmentDeletingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  garmentDeleteBtn: {
    position: "absolute",
    top: -6,
    left: -6,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    zIndex: 5,
  },
  emptyCategoryBox: {
    height: 110,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginVertical: 6,
  },
  emptyCategoryText: { fontSize: 12, color: "#8A8183", textAlign: "center" },
  emptyMoodCard: {
    width: 145,
    height: 180,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 8,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
  },
  emptyMoodInner: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: "#FAF7F4",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  emptyHintText: { fontSize: 11, color: "#8A8183", fontWeight: "600" },
  outfitCollageWrap: {
    flex: 1,
    backgroundColor: "#FAF7F4",
    borderRadius: 14,
    padding: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  collageGrid: {
    width: "100%",
    height: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    alignItems: "center",
  },
  outfitTitleText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#1F1A1B",
    textAlign: "center",
    marginTop: 5,
  },
  aiLoadingBox: {
    paddingVertical: 24,
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  aiLoadingText: { fontSize: 12, color: "#6B6264", fontWeight: "600" },
  emptyAiBox: {
    height: 95,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#ECE5DE",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    gap: 6,
  },

  // Modals Styling
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(31, 26, 27, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  actionModalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 20,
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
  },
  actionModalTitle: { fontSize: 16.5, fontWeight: "800", color: "#1F1A1B", marginBottom: 6 },
  actionModalSubtitle: { fontSize: 12, color: "#6B6264", marginBottom: 18, textAlign: "center" },
  modalActionBtnAi: {
    width: "100%",
    height: 48,
    borderRadius: 16,
    backgroundColor: "#7C313D", // البورجندي لزر الذكاء الاصطناعي المميز
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
    elevation: 2,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalActionBtnAiText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  modalActionBtnPrimary: {
    width: "100%",
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FAF7F4",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  modalActionBtnPrimaryText: { color: "#1F1A1B", fontSize: 13, fontWeight: "700" },
  modalActionBtnSecondary: {
    width: "100%",
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  modalActionBtnSecondaryText: { color: "#1F1A1B", fontSize: 13, fontWeight: "700" },
  modalActionBtnCancel: { paddingVertical: 8, alignItems: "center" },
  modalActionBtnCancelText: { color: "#8A8183", fontSize: 13, fontWeight: "600" },

  previewCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 18,
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
  },
  closePreviewBtn: {
    alignSelf: "flex-start",
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FAF7F4",
    alignItems: "center",
    justifyContent: "center",
  },
  fullPreviewImage: {
    width: SCREEN_WIDTH * 0.72,
    height: SCREEN_WIDTH * 0.72,
    marginVertical: 16,
  },

  // Pills الفئات
  pillsRow: {
    flexDirection: "row-reverse",
    gap: 8,
    paddingVertical: 4,
    marginTop: 14,
    marginBottom: 16,
  },
  pill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillActive: {
    backgroundColor: "#7C313D",
    borderColor: "#7C313D",
  },
  pillText: { fontSize: 12.5, fontWeight: "700", color: "#1F1A1B" },
  pillTextActive: { color: "#FFFFFF" },
  pillCount: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#6B6264",
    backgroundColor: "#FAF7F4",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: "hidden",
  },
  pillCountActive: {
    color: "#7C313D",
    backgroundColor: "#FFFFFF",
  },

  gridWrap: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "flex-start",
  },
  gridCardWrapper: {
    width: "31%",
    aspectRatio: 0.9,
    position: "relative",
  },
  gridCard: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    alignItems: "center",
    justifyContent: "center",
  },
  gridCardImage: { width: "78%", height: "78%" },
});