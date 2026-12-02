/**
 * GallaryScreen.js - شاشة الخزانة الرقمية الذكية (Smart Wardrobe)
 */
import React, { useState, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
  Modal,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import axiosInstance from "../../../liv/axios";
import { getMyWardrobe, deleteWardrobeItem, getWardrobeVersion } from "../../../api/wardrobe";
import { sendStylistMessage } from "../../../api/ai";
import { getOutfitsLocal } from "../../../utils/outfitStorage";
import useWardrobeCategories from "../../../hooks/useWardrobeCategories";
import { FEATURES } from "../../../config/features";
import { useAppAlert } from "../../../context/AlertContext";
import { AppColors, TrialColors as C } from "../../../styles/colors";
import { Spacing, Radius, Type } from "../../../styles/design";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const PAGE_SIZE = 20;
// أقل مدة بين تحميلين للخزانة لما اليوزر يرجع للشاشة
const FOCUS_REFETCH_MS = 30000;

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

const detectItemSlot = (item) => {
  if (!item) return "others";

  const rawCandidate =
    (typeof item.category === "string" ? item.category : item.category?.id || item.category?.name) ||
    item.attributes?.category ||
    item.aiClassification?.category ||
    item.normalized?.category ||
    item.slot ||
    item.type ||
    "";

  const clean = String(rawCandidate).trim().toLowerCase();

  if (VALID_KEYS.has(clean)) {
    return clean;
  }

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

const extractList = (res) =>
  res?.data?.items ||
  res?.items ||
  (Array.isArray(res?.data) ? res.data : null) ||
  (Array.isArray(res) ? res : null) ||
  [];

export default function GallaryScreen({ navigation }) {
  const { showAlert } = useAppAlert();

  const [wardrobe, setWardrobe] = useState([]);
  const [gridItems, setGridItems] = useState([]);
  const [gridPage, setGridPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [clearingAll, setClearingAll] = useState(false);

  const [selectedItemForAction, setSelectedItemForAction] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);

  const [aiSuggestions, setAiSuggestions] = useState([]);
  const [aiQuotaReached, setAiQuotaReached] = useState(false);
  const hasFetchedOnceRef = useRef(false);
  const [recentOutfits, setRecentOutfits] = useState([]);
  const [wardrobeCapacity, setWardrobeCapacity] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const selectedRef = useRef("all");

  const { categories, total, refresh: refreshCategories } = useWardrobeCategories();

  // الرجوع للشاشة من أي شاشة داخلية كان بيبعت كل الطلبات من جديد في كل مرة،
  // فبنعيد التحميل بس لو الخزانة اتغيرت، أو آخر تحميل كان من أكتر من FOCUS_REFETCH_MS
  const lastFocusFetchRef = useRef({ at: 0, version: -1 });
  useFocusEffect(
    useCallback(() => {
      loadRecentOutfits(); // من التخزين المحلي، مش طلب للسيرفر
      const last = lastFocusFetchRef.current;
      const version = getWardrobeVersion();
      if (version === last.version && Date.now() - last.at < FOCUS_REFETCH_MS) return;
      lastFocusFetchRef.current = { at: Date.now(), version };
      fetchWardrobe();
      loadWardrobeCapacity();
    }, [])
  );

  const loadWardrobeCapacity = async () => {
    try {
      const response = await axiosInstance.get("/subscriptions/me");
      const subscriptionData = response?.data?.data ?? response?.data ?? {};
      const wardrobeMetric = subscriptionData.capacity?.["wardrobe.photos.max"];
      const limit =
        wardrobeMetric?.limit ??
        subscriptionData.entitlements?.["wardrobe.photos.max"];
      const used = wardrobeMetric?.used;

      if (Number.isFinite(limit) && Number.isFinite(used)) {
        setWardrobeCapacity({ limit, used });
      } else {
        throw new Error("Wardrobe capacity missing from subscription response");
      }
    } catch (error) {
      console.log("Failed to load wardrobe capacity:", error?.message);
      setWardrobeCapacity(null);
    }
  };

  const loadRecentOutfits = async () => {
    const outfits = await getOutfitsLocal();
    setRecentOutfits(outfits || []);
  };

  const fetchGrid = async (category, page = 1) => {
    try {
      if (page === 1) setLoading(true);
      else setLoadingMore(true);

      const res = await getMyWardrobe({
        page,
        limit: PAGE_SIZE,
        ...(category !== "all" ? { category } : {}),
      });
      const list = extractList(res);

      setGridItems((prev) => (page === 1 ? list : [...prev, ...list]));
      setGridPage(page);
      setHasMore(list.length >= PAGE_SIZE);
    } catch (err) {
      console.log("GallaryScreen grid fetch error:", err?.message);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const fetchWardrobe = async () => {
    try {
      setLoading(true);
      const res = await getMyWardrobe({ page: 1, limit: PAGE_SIZE });
      const list = extractList(res);
      setWardrobe(list);

      if (selectedRef.current === "all") {
        setGridItems(list);
        setGridPage(1);
        setHasMore(list.length >= PAGE_SIZE);
      } else {
        await fetchGrid(selectedRef.current, 1);
      }

      // الأقسام بتتجاب لوحدها أول ما الشاشة تفتح (useWardrobeCategories)،
      // فبنطلبها هنا بس في المرات اللي بعد كده
      if (hasFetchedOnceRef.current) refreshCategories();
      hasFetchedOnceRef.current = true;

      // ملحوظة: الاقتراحات الذكية مش بتتطلب أوتوماتيك هنا. كل طلب بيتحسب من
      // حصة رسائل اليوزر، فبتتطلب بس لما اليوزر يدوس 'اقتراح جديد'
    } catch (err) {
      console.log("GallaryScreen fetch error:", err?.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchAiSuggestions = async () => {
    if (loadingAi || aiQuotaReached) return;
    try {
      setLoadingAi(true);
      const res = await sendStylistMessage({ message: "casual" });
      const suggestions =
        res?.outfits ||
        res?.structuredResult?.outfits ||
        res?.result?.outfits ||
        [];
      setAiSuggestions(Array.isArray(suggestions) ? suggestions : []);
    } catch (e) {
      console.log("AI Stylist suggestion fetch error:", e?.kind, e?.message);
      if (e?.kind === "quota") {
        // الحصة خلصت: منعيدش المحاولة، ونعرض الباقات بدل كده
        setAiQuotaReached(true);
        showAlert("انتهت رسائل المساعد الذكي", e.message, {
          type: "warning",
          buttons: [
            { text: "لاحقاً", style: "cancel" },
            { text: "عرض الباقات", onPress: () => navigation.navigate("SubscriptionPlans") },
          ],
        });
      }
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSelectCategory = (key) => {
    setSelectedCategory(key);
    selectedRef.current = key;
    fetchGrid(key, 1);
  };

  const handleLoadMore = () => {
    if (loadingMore || !hasMore) return;
    fetchGrid(selectedRef.current, gridPage + 1);
  };

  const handleItemPress = (item) => {
    setSelectedItemForAction(item);
  };

  const handleSendToStudio = (item) => {
    setSelectedItemForAction(null);
    setPreviewItem(null);
    navigation.navigate("Outfits", { incomingItem: item });
  };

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
      const keep = (i) => (i._id || i.id) !== itemId;
      setWardrobe((prev) => prev.filter(keep));
      setGridItems((prev) => prev.filter(keep));
      refreshCategories();
    } catch (err) {
      console.log("Delete item error:", err?.message);
      showAlert("خطأ", "تعذر حذف القطعة، حاولي مرة أخرى.", { type: "error" });
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearWardrobe = async () => {
    if (total === 0 && wardrobe.length === 0) return;

    showAlert(
      "تفريغ الخزانة",
      "هل أنتِ متأكدة من حذف جميع القطع من خزانتك؟ لا يمكن التراجع عن هذا الإجراء.",
      {
        type: "warning",
        buttons: [
          { text: "إلغاء", style: "cancel" },
          {
            text: "تفريغ الكل",
            style: "destructive",
            onPress: async () => {
              try {
                setClearingAll(true);
                for (let round = 0; round < 50; round++) {
                  const res = await getMyWardrobe({ page: 1, limit: 50 });
                  const list = extractList(res);
                  if (list.length === 0) break;
                  for (const item of list) {
                    const id = item._id || item.id;
                    if (id) await deleteWardrobeItem(id).catch((e) => console.log(e));
                  }
                }
                setWardrobe([]);
                setGridItems([]);
              } finally {
                setClearingAll(false);
                fetchWardrobe();
              }
            },
          },
        ],
      }
    );
  };

  const unwornItems = wardrobe.filter(
    (item) => !item.lastWornAt && (item.wearCount || 0) === 0
  );

  const serverCounts = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      const slot = detectItemSlot({ category: c.key });
      map[slot] = (map[slot] || 0) + (c.count || 0);
    });
    return map;
  }, [categories]);
  const hasServerCounts = categories.length > 0;

  const categoryPillsData = [
    { key: "all", label: "الكل", count: hasServerCounts ? total : wardrobe.length },
    ...CATEGORY_SECTIONS.map((section) => ({
      key: section.key,
      label: section.label,
      count: hasServerCounts
        ? serverCounts[section.key] || 0
        : wardrobe.filter((item) => detectItemSlot(item) === section.key).length,
    })),
  ];

  const renderGarmentCard = (item, { withDelete = true } = {}) => {
    const itemId = item._id || item.id;
    const isDeleting = deletingId === itemId;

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
              <ActivityIndicator size="small" color={C.lavender} />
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
              <ActivityIndicator size="small" color={C.lavender} />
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

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* الهيدر العلوي */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>خزانتي</Text>
        </View>

        {!FEATURES.ENABLE_VIRTUAL_TRY_ON && (
          <>
            <View style={styles.capacityCard}>
              <View style={styles.capacityHeader}>
                <Ionicons name="archive-outline" size={18} color={C.lavender} />
                <Text style={styles.capacityText}>
                  {wardrobeCapacity
                    ? `${wardrobeCapacity.used} / ${wardrobeCapacity.limit} قطع مستخدمة`
                    : "سعة الخزانة غير متاحة حالياً"}
                </Text>
              </View>
              <View style={styles.capacityTrack}>
                <View
                  style={[
                    styles.capacityProgress,
                    {
                      width: wardrobeCapacity
                        ? `${Math.min(
                            (wardrobeCapacity.used / Math.max(wardrobeCapacity.limit, 1)) * 100,
                            100
                          )}%`
                        : "0%",
                    },
                  ]}
                />
              </View>
            </View>

            <TouchableOpacity
              style={styles.aiChatBanner}
              activeOpacity={0.85}
              onPress={() => navigation.navigate("AIChatScreen")}
            >
              <View style={styles.aiChatIcon}>
                <Ionicons name="sparkles" size={20} color={C.onLime} />
              </View>
              <View style={styles.aiChatCopy}>
                <Text style={styles.aiChatTitle}>استشيري خبير المظهر الذكي</Text>
                <Text style={styles.aiChatSubtitle}>AI Stylist</Text>
              </View>
              <Ionicons name="chevron-back" size={18} color={C.lime} />
            </TouchableOpacity>
          </>
        )}

        {FEATURES.ENABLE_VIRTUAL_TRY_ON && (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>آخر الإطلالات المنسقة</Text>
            </View>
            {recentOutfits.length === 0 ? (
              <View style={styles.horizontalList}>
                <View style={styles.emptyMoodCard}>
                  <View style={styles.emptyMoodInner}>
                    <Ionicons name="sparkles-outline" size={24} color={C.lavender} />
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
          </>
        )}

        {FEATURES.ENABLE_VIRTUAL_TRY_ON && (
          <>
            <View style={styles.sectionRow}>
              <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 6 }}>
                <Ionicons name="sparkles" size={16} color={C.lavender} />
                <Text style={styles.sectionTitle}>اقتراحات المساعد الذكي</Text>
              </View>
              {wardrobe.length >= 2 && (
                <TouchableOpacity onPress={fetchAiSuggestions} disabled={loadingAi || aiQuotaReached}>
                  <Text style={styles.refreshAiLink}>
                    {loadingAi ? "جاري التنسيق..." : aiQuotaReached ? "انتهت الحصة" : "اقتراح جديد"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {loadingAi ? (
              <View style={styles.aiLoadingBox}>
                <ActivityIndicator size="small" color={C.lavender} />
                <Text style={styles.aiLoadingText}>مساعدك الذكي يقوم بتحليل وتنسيق قطعك...</Text>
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
                <Ionicons name="bulb-outline" size={24} color={C.lavender} />
                <Text style={styles.emptyCategoryText}>
                  {wardrobe.length < 2
                    ? "أضيفي قطعتين على الأقل ليقوم المساعد الذكي باقتراح إطلالاتك"
                    : "انقري على 'اقتراح جديد' لتوليد أطقم منسقة من خزانتك"}
                </Text>
              </View>
            )}

            {unwornItems.length > 0 && (
              <>
                <View style={styles.sectionRow}>
                  <Text style={styles.sectionTitle}>قطع لم تُنسّق بعد</Text>
                  <Text style={styles.sectionSubtitle}>جربي تنسيقها في إطلالة جديدة</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
                  {unwornItems.map((item) => renderGarmentCard(item, { withDelete: false }))}
                </ScrollView>
              </>
            )}
          </>
        )}

        {/* أقسام الخزانة */}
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

        {/* فلتر الفئات */}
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
                onPress={() => handleSelectCategory(cat.key)}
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

        {loading ? (
          <ActivityIndicator size="small" color={C.lavender} style={{ marginVertical: 30 }} />
        ) : gridItems.length === 0 ? (
          <View style={styles.emptyCategoryBox}>
            <Ionicons name="shirt-outline" size={24} color={C.lavender} />
            <Text style={styles.emptyCategoryText}>لا توجد قطع مسجلة في هذا القسم بعد</Text>
          </View>
        ) : (
          <>
            <View style={styles.gridWrap}>
              {gridItems.map((item) => renderGridCard(item))}
            </View>

            {hasMore && (
              <TouchableOpacity
                style={styles.loadMoreBtn}
                activeOpacity={0.8}
                onPress={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color={C.lavender} />
                ) : (
                  <Text style={styles.loadMoreText}>عرض المزيد</Text>
                )}
              </TouchableOpacity>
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
            <Text style={styles.actionModalTitle}>خيارات القطعة</Text>
            <Text style={styles.actionModalSubtitle}>حددي الإجراء المطلوب لهذه القطعة</Text>

            {FEATURES.ENABLE_VIRTUAL_TRY_ON && (
              <TouchableOpacity
                style={styles.modalActionBtnAi}
                activeOpacity={0.85}
                onPress={() => handleVirtualTryOn(selectedItemForAction)}
              >
                <Ionicons name="sparkles" size={17} color={AppColors.white} />
                <Text style={styles.modalActionBtnAiText}>تجربة القطعة (Virtual Try-On)</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.modalActionBtnPrimary}
              activeOpacity={0.8}
              onPress={() => handleSendToStudio(selectedItemForAction)}
            >
              <Ionicons name="color-palette-outline" size={18} color={AppColors.text} />
              <Text style={styles.modalActionBtnPrimaryText}>إرسال إلى استوديو التنسيق</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalActionBtnSecondary}
              activeOpacity={0.8}
              onPress={() => {
                const item = selectedItemForAction;
                setSelectedItemForAction(null);
                setPreviewItem(item);
              }}
            >
              <Ionicons name="scan-outline" size={18} color={AppColors.text} />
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
              <Ionicons name="close" size={22} color={AppColors.text} />
            </TouchableOpacity>

            {previewItem && (
              <>
                <Image
                  source={{ uri: getItemImage(previewItem) }}
                  style={styles.fullPreviewImage}
                  resizeMode="contain"
                />

                {FEATURES.ENABLE_VIRTUAL_TRY_ON && (
                  <TouchableOpacity
                    style={styles.modalActionBtnAi}
                    activeOpacity={0.85}
                    onPress={() => handleVirtualTryOn(previewItem)}
                  >
                    <Ionicons name="sparkles" size={17} color={AppColors.white} />
                    <Text style={styles.modalActionBtnAiText}>تجربة القطعة (Virtual Try-On)</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.card },
  scrollContent: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.xxl },
  pageHeader: { marginBottom: Spacing.lg },
  pageTitle: { ...Type.display, color: C.text, textAlign: "right" },

  // سعة الخزانة: كارت بنفسجي فاتح وشريط ليموني
  capacityCard: {
    backgroundColor: C.lavenderSoft,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  capacityHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  capacityText: { flex: 1, ...Type.label, color: C.text, textAlign: "right" },
  capacityTrack: {
    height: 8,
    backgroundColor: C.card,
    borderRadius: Radius.pill,
    overflow: "hidden",
  },
  capacityProgress: {
    height: "100%",
    backgroundColor: C.lime,
    borderRadius: Radius.pill,
  },

  // بانر المساعد الذكي: أسود، ودايرة ليموني، وسهم ليموني
  aiChatBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: C.ink,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  aiChatIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  aiChatCopy: { flex: 1, alignItems: "flex-end" },
  aiChatTitle: { ...Type.subtitle, color: C.card, textAlign: "right" },
  aiChatSubtitle: { ...Type.caption, color: C.textOnInkMuted },

  sectionRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
    marginTop: Spacing.xl,
  },
  sectionTitle: { ...Type.title, color: C.text, textAlign: "right" },
  sectionSubtitle: { ...Type.caption, color: C.textMuted },
  refreshAiLink: { ...Type.label, color: C.lavenderText },
  clearAllLink: { ...Type.label, color: AppColors.dangerDark },
  categoriesHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: Spacing.xl,
  },
  categoriesHeaderTitle: { ...Type.title, color: C.text, textAlign: "right" },
  horizontalList: { flexDirection: "row-reverse", gap: Spacing.md, paddingVertical: 2 },

  // القطع الصغيرة (في الصفوف اللي بتتحرك)
  garmentCardWrapper: { width: 96, height: 108, position: "relative" },
  garmentCard: {
    width: 96,
    height: 108,
    borderRadius: Radius.md,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  garmentImage: { width: "80%", height: "80%" },
  garmentDeletingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  // زرار مسح القطعة: دايرة بيضا صغيرة في الركن
  garmentDeleteBtn: {
    position: "absolute",
    top: Spacing.xs,
    left: Spacing.xs,
    backgroundColor: C.card,
    borderRadius: Radius.pill,
    zIndex: 5,
  },
  emptyCategoryBox: {
    height: 120,
    borderRadius: Radius.lg,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    marginVertical: Spacing.xs,
  },
  emptyCategoryText: { ...Type.caption, color: C.textMuted, textAlign: "center" },
  emptyMoodCard: {
    width: 150,
    height: 188,
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    padding: Spacing.sm,
  },
  emptyMoodInner: {
    flex: 1,
    borderRadius: Radius.md,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
    gap: Spacing.xs,
  },
  emptyHintText: { ...Type.caption, color: C.textMuted },
  outfitCollageWrap: {
    flex: 1,
    backgroundColor: C.card,
    borderRadius: Radius.md,
    padding: Spacing.xs,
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
  outfitTitleText: { ...Type.label, color: C.text, textAlign: "center", marginTop: Spacing.xs },
  aiLoadingBox: {
    paddingVertical: Spacing.xl,
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: C.background,
    borderRadius: Radius.lg,
  },
  aiLoadingText: { ...Type.caption, color: C.textMuted },
  emptyAiBox: {
    height: 100,
    backgroundColor: C.background,
    borderRadius: Radius.lg,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: Spacing.xl,
    gap: Spacing.xs,
  },

  // نوافذ خيارات القطعة والمعاينة
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 20, 22, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.xl,
  },
  actionModalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: C.card,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: "center",
  },
  actionModalTitle: { ...Type.title, color: C.text, marginBottom: Spacing.xs },
  actionModalSubtitle: { ...Type.caption, color: C.textMuted, marginBottom: Spacing.lg, textAlign: "center" },
  modalActionBtnAi: {
    width: "100%",
    height: 50,
    borderRadius: Radius.pill,
    backgroundColor: C.ink,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  modalActionBtnAiText: { ...Type.label, color: C.card },
  // الزرار الأساسي: ليموني
  modalActionBtnPrimary: {
    width: "100%",
    height: 50,
    borderRadius: Radius.pill,
    backgroundColor: C.lime,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  modalActionBtnPrimaryText: { ...Type.label, color: C.onLime },
  modalActionBtnSecondary: {
    width: "100%",
    height: 50,
    borderRadius: Radius.pill,
    backgroundColor: C.background,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  modalActionBtnSecondaryText: { ...Type.label, color: C.text },
  modalActionBtnCancel: { paddingVertical: Spacing.sm, alignItems: "center" },
  modalActionBtnCancelText: { ...Type.label, color: C.textMuted },
  previewCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: C.card,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    alignItems: "center",
  },
  closePreviewBtn: {
    alignSelf: "flex-start",
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
  },
  fullPreviewImage: {
    width: SCREEN_WIDTH * 0.72,
    height: SCREEN_WIDTH * 0.72,
    marginVertical: Spacing.lg,
  },

  // فلتر الأقسام: المختار ليموني، والباقي أبيض بحرف رفيع
  pillsRow: {
    flexDirection: "row-reverse",
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
  },
  pill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  pillActive: { backgroundColor: C.lime, borderColor: C.lime },
  pillText: { ...Type.label, color: C.text },
  pillTextActive: { color: C.onLime, fontFamily: Type.title.fontFamily },
  pillCount: {
    ...Type.caption,
    fontSize: 11,
    lineHeight: 16,
    color: C.textMuted,
    backgroundColor: C.background,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    overflow: "hidden",
  },
  pillCountActive: { color: C.onLime, backgroundColor: C.card },

  // شبكة القطع: 3 في الصف، خلفية رمادي فاتح من غير حدود
  gridWrap: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: Spacing.md,
    justifyContent: "flex-start",
  },
  gridCardWrapper: {
    width: "31%",
    aspectRatio: 0.85,
    position: "relative",
  },
  gridCard: {
    flex: 1,
    borderRadius: Radius.lg,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
  },
  gridCardImage: { width: "80%", height: "80%" },
  loadMoreBtn: {
    alignSelf: "center",
    marginTop: Spacing.lg,
    height: 44,
    minWidth: 150,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    backgroundColor: C.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  loadMoreText: { ...Type.label, color: C.onLime },
});
