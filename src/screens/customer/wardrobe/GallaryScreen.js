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
import { AppColors } from "../../../styles/colors";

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
              <ActivityIndicator size="small" color={AppColors.primary} />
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
              <ActivityIndicator size="small" color={AppColors.primary} />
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
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* الهيدر العلوي */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>خزانتي</Text>
        </View>

        {!FEATURES.ENABLE_VIRTUAL_TRY_ON && (
          <>
            <View style={styles.capacityCard}>
              <View style={styles.capacityHeader}>
                <Ionicons name="archive-outline" size={18} color={AppColors.primary} />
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
                <Ionicons name="sparkles" size={20} color={AppColors.white} />
              </View>
              <View style={styles.aiChatCopy}>
                <Text style={styles.aiChatTitle}>استشيري خبير المظهر الذكي</Text>
                <Text style={styles.aiChatSubtitle}>AI Stylist</Text>
              </View>
              <Ionicons name="chevron-back" size={18} color={AppColors.primary} />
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
                    <Ionicons name="sparkles-outline" size={24} color={AppColors.gold} />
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
                <Ionicons name="sparkles" size={16} color={AppColors.primary} />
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
                <ActivityIndicator size="small" color={AppColors.primary} />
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
                <Ionicons name="bulb-outline" size={24} color={AppColors.gold} />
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
          <ActivityIndicator size="small" color={AppColors.primary} style={{ marginVertical: 30 }} />
        ) : gridItems.length === 0 ? (
          <View style={styles.emptyCategoryBox}>
            <Ionicons name="shirt-outline" size={24} color={AppColors.gold} />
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
                  <ActivityIndicator size="small" color={AppColors.primary} />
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
  container: { flex: 1, backgroundColor: AppColors.background },
  scrollContent: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 40 },
  pageHeader: { marginBottom: 14 },
  pageTitle: { fontSize: 22, fontWeight: "800", color: AppColors.text, textAlign: "right" },
  capacityCard: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
  },
  capacityHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 9,
  },
  capacityText: { flex: 1, color: AppColors.text, fontSize: 12, fontWeight: "700", textAlign: "right" },
  capacityTrack: {
    height: 5,
    backgroundColor: AppColors.border,
    borderRadius: 3,
    overflow: "hidden",
  },
  capacityProgress: {
    height: "100%",
    backgroundColor: AppColors.primary,
    borderRadius: 3,
  },
  aiChatBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: AppColors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 12,
    marginBottom: 4,
  },
  aiChatIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: AppColors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 11,
  },
  aiChatCopy: { flex: 1, alignItems: "flex-end" },
  aiChatTitle: { color: AppColors.text, fontSize: 13, fontWeight: "800", textAlign: "right" },
  aiChatSubtitle: { color: AppColors.textSubtle, fontSize: 11, marginTop: 3 },
  sectionRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    marginTop: 18,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: AppColors.text, textAlign: "right" },
  sectionSubtitle: { fontSize: 11, color: AppColors.textSubtle },
  refreshAiLink: { fontSize: 12, fontWeight: "800", color: AppColors.primary },
  clearAllLink: { fontSize: 12, fontWeight: "700", color: "#B04A4A" },
  categoriesHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 26,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  categoriesHeaderTitle: { fontSize: 17, fontWeight: "800", color: AppColors.text, textAlign: "right" },
  horizontalList: { flexDirection: "row-reverse", gap: 10, paddingVertical: 2 },
  garmentCardWrapper: { width: 90, height: 100, position: "relative" },
  garmentCard: {
    width: 90,
    height: 100,
    borderRadius: 16,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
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
    backgroundColor: AppColors.white,
    borderRadius: 10,
    zIndex: 5,
  },
  emptyCategoryBox: {
    height: 110,
    borderRadius: 18,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginVertical: 6,
  },
  emptyCategoryText: { fontSize: 12, color: AppColors.textSubtle, textAlign: "center" },
  emptyMoodCard: {
    width: 145,
    height: 180,
    backgroundColor: AppColors.white,
    borderRadius: 20,
    padding: 8,
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  emptyMoodInner: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: AppColors.surfaceSoft,
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  emptyHintText: { fontSize: 11, color: AppColors.textSubtle, fontWeight: "600" },
  outfitCollageWrap: {
    flex: 1,
    backgroundColor: AppColors.surfaceSoft,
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
    color: AppColors.text,
    textAlign: "center",
    marginTop: 5,
  },
  aiLoadingBox: {
    paddingVertical: 24,
    alignItems: "center",
    gap: 8,
    backgroundColor: AppColors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  aiLoadingText: { fontSize: 12, color: AppColors.textMuted, fontWeight: "600" },
  emptyAiBox: {
    height: 95,
    backgroundColor: AppColors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: AppColors.border,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    gap: 6,
  },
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
    backgroundColor: AppColors.white,
    borderRadius: 22,
    padding: 20,
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  actionModalTitle: { fontSize: 16.5, fontWeight: "800", color: AppColors.text, marginBottom: 6 },
  actionModalSubtitle: { fontSize: 12, color: AppColors.textMuted, marginBottom: 18, textAlign: "center" },
  modalActionBtnAi: {
    width: "100%",
    height: 48,
    borderRadius: 16,
    backgroundColor: AppColors.primary,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
    elevation: 2,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalActionBtnAiText: { color: AppColors.white, fontSize: 13, fontWeight: "800" },
  modalActionBtnPrimary: {
    width: "100%",
    height: 48,
    borderRadius: 16,
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  modalActionBtnPrimaryText: { color: AppColors.text, fontSize: 13, fontWeight: "700" },
  modalActionBtnSecondary: {
    width: "100%",
    height: 48,
    borderRadius: 16,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  modalActionBtnSecondaryText: { color: AppColors.text, fontSize: 13, fontWeight: "700" },
  modalActionBtnCancel: { paddingVertical: 8, alignItems: "center" },
  modalActionBtnCancelText: { color: AppColors.textSubtle, fontSize: 13, fontWeight: "600" },
  previewCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: AppColors.white,
    borderRadius: 24,
    padding: 18,
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  closePreviewBtn: {
    alignSelf: "flex-start",
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AppColors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  fullPreviewImage: {
    width: SCREEN_WIDTH * 0.72,
    height: SCREEN_WIDTH * 0.72,
    marginVertical: 16,
  },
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
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillActive: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
  },
  pillText: { fontSize: 12.5, fontWeight: "700", color: AppColors.text },
  pillTextActive: { color: AppColors.white },
  pillCount: {
    fontSize: 10.5,
    fontWeight: "700",
    color: AppColors.textMuted,
    backgroundColor: AppColors.surfaceSoft,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: "hidden",
  },
  pillCountActive: {
    color: AppColors.primary,
    backgroundColor: AppColors.white,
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
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  gridCardImage: { width: "78%", height: "78%" },
  loadMoreBtn: {
    alignSelf: "center",
    marginTop: 16,
    height: 42,
    minWidth: 140,
    paddingHorizontal: 22,
    borderRadius: 16,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  loadMoreText: { fontSize: 12.5, fontWeight: "700", color: AppColors.primary },
});