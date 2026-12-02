/**
 * CategoryDetailScreen.js - تفاصيل القسم المحدد بالهوية الفاخرة (بورجندي وعاجي)
 */
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  FlatList,
  ActivityIndicator,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { getMyWardrobe, uploadImageToCloudinary, createWardrobeItem } from "../../../api/wardrobe";
import { useAppAlert } from "../../../context/AlertContext";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import BackButton from "../../../components/shared/BackButton";
import { AppColors } from "../../../styles/colors";
const SEASONS = [
  { id: "all", label: "الكل" },
  { id: "summer", label: "صيفي" },
  { id: "winter", label: "شتوي" },
  { id: "fall", label: "خريفي" },
  { id: "spring", label: "ربيعي" },
];

const VALID_KEYS = new Set(["top", "bottom", "dress", "outerwear", "shoes", "accessory", "others"]);

// مطابقة الفئة مع معايير الباك إند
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
  if (VALID_KEYS.has(clean)) return clean;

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

export default function CategoryDetailScreen({ route, navigation }) {
  const { showAlert } = useAppAlert();

  const { categoryId, categoryTitle } = route.params || {
    categoryId: "top",
    categoryTitle: "البلوزات والتيشيرتات",
  };

  const [allItems, setAllItems] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSeason, setSelectedSeason] = useState("all");
  const [uploading, setUploading] = useState(false);

  // جلب كافة عناصر الخزانة
  const fetchCategoryItems = async () => {
    try {
      setLoading(true);
      const res = await getMyWardrobe();
      const list = res?.data?.items || res?.items || (Array.isArray(res?.data) ? res.data : []) || [];
      setAllItems(list);
    } catch (err) {
      console.log("Error loading category items:", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategoryItems();
  }, []);

  // فلترة العناصر حسب القسم والموسم
  useEffect(() => {
    let filtered = allItems.filter((item) => detectItemSlot(item) === categoryId);

    if (selectedSeason !== "all") {
      filtered = filtered.filter((item) => {
        const seasons = Array.isArray(item.season)
          ? item.season
          : Array.isArray(item.attributes?.season)
          ? item.attributes.season
          : [item.season || item.attributes?.season || "all_season"];

        return seasons.includes(selectedSeason) || seasons.includes("all_season");
      });
    }

    setItems(filtered);
  }, [allItems, categoryId, selectedSeason]);

  const handleAddNewPiece = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setUploading(true);
        const uploadRef = await uploadImageToCloudinary(result.assets[0].uri, "wardrobe");
        await createWardrobeItem(uploadRef);
        await fetchCategoryItems();
        showAlert("تم بنجاح", "تمت إضافة القطعة وتحليلها بالذكاء الاصطناعي", {
          type: "success",
        });
      }
    } catch (err) {
      showAlert(
        "خطأ",
        getArabicErrorMessage(err, "تعذر رفع القطعة، حاول مرة أخرى."),
        { type: "error" }
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* هيدر فاخر بالبورجندي */}
      <View style={styles.header}>
        <BackButton variant="onDark" />
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{categoryTitle}</Text>
          <Text style={styles.itemCountText}>{items.length} قطعة</Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      {/* شريط فلترة المواسم */}
      <View style={styles.seasonBar}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={SEASONS}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.seasonContent}
          renderItem={({ item }) => {
            const isSelected = selectedSeason === item.id;
            return (
              <TouchableOpacity
                style={[styles.seasonChip, isSelected && styles.activeSeasonChip]}
                onPress={() => setSelectedSeason(item.id)}
                activeOpacity={0.7}
              >
                <Text style={[styles.seasonText, isSelected && styles.activeSeasonText]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* شبكة القطع وزر الإضافة (+) */}
      {loading ? (
        <ActivityIndicator size="large" color={AppColors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={[...items, { isAddButton: true }]}
          numColumns={2}
          keyExtractor={(item, index) => (item.id || item._id || `add-${index}`).toString()}
          contentContainerStyle={styles.gridContent}
          renderItem={({ item }) => {
            if (item.isAddButton) {
              return (
                <TouchableOpacity
                  style={styles.addCard}
                  onPress={handleAddNewPiece}
                  disabled={uploading}
                  activeOpacity={0.8}
                >
                  {uploading ? (
                    <ActivityIndicator size="small" color={AppColors.primary} />
                  ) : (
                    <>
                      <Ionicons name="add" size={28} color={AppColors.primary} />
                      <Text style={styles.addCardText}>إضافة قطعة</Text>
                    </>
                  )}
                </TouchableOpacity>
              );
            }

            return (
              <TouchableOpacity
                style={styles.itemCard}
                activeOpacity={0.85}
                onPress={() => navigation.navigate("Outfits", { initialOutfit: { [categoryId]: item } })}
              >
                <Image source={{ uri: getItemImage(item) }} style={styles.itemImage} resizeMode="contain" />
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.subcategory || item.name || item.attributes?.subcategory || "قطعة ملابس"}
                  </Text>
                  <Text style={styles.itemColor}>
                    {item.primaryColor || item.attributes?.primaryColor || "متعدد الألوان"}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? 36 : 12,
    paddingBottom: 18,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerCenter: { alignItems: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800", color: AppColors.white },
  itemCountText: { fontSize: 11, color: AppColors.gold, marginTop: 2 },
  seasonBar: { marginVertical: 12 },
  seasonContent: { gap: 8, paddingHorizontal: 16, flexDirection: "row-reverse" },
  seasonChip: {
    backgroundColor: AppColors.white,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  activeSeasonChip: {
    backgroundColor: AppColors.surfaceSoft,
    borderColor: AppColors.primary,
  },
  seasonText: { fontSize: 11, fontWeight: "700", color: AppColors.textMuted },
  activeSeasonText: { color: AppColors.primary, fontWeight: "800" },
  gridContent: { padding: 12, paddingBottom: 40 },
  itemCard: {
    flex: 1,
    margin: 6,
    height: 190,
    backgroundColor: AppColors.white,
    borderRadius: 20,
    padding: 8,
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1.2,
    borderColor: AppColors.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  itemImage: { width: "100%", height: 130 },
  itemInfo: { width: "100%", alignItems: "center", marginTop: 4 },
  itemName: { fontSize: 11.5, fontWeight: "800", color: AppColors.text },
  itemColor: { fontSize: 10, color: AppColors.textSubtle, marginTop: 2 },
  addCard: {
    flex: 1,
    margin: 6,
    height: 190,
    backgroundColor: AppColors.white,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: AppColors.gold,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  addCardText: { color: AppColors.primary, fontSize: 12, fontWeight: "800" },
});