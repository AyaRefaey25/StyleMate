import React, { useState, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";

import HelperCard from "../../../components/HelperCard";
import { searchStylists } from "../../../api/stylists";
import { useUserLocation } from "../../../hooks/useUserLocation";

const LUXURY_PALETTE = {
  primary: "#7C313D",
  primaryLight: "#FAF3F5",
  gold: "#9E7844",
  goldLight: "#FAF6F0",
  bg: "#FAF8FC",
  card: "#FFFFFF",
  text: "#1F1A1B",
  subText: "#6B6264",
  border: "#ECE5DE",
  nearBg: "#F4F6F2",
  nearText: "#2D4436",
  nearBorder: "#D2DDD0",
};

const filters = [
  { key: "All", label: "الكل" },
  { key: "stylist", label: "ستايلست" },
  { key: "personal_shopper", label: "مرافق تسوق" },
];

const extractList = (res) => {
  const root = res?.data ?? res;
  if (Array.isArray(root)) return root;
  if (Array.isArray(root?.data)) return root.data;
  if (Array.isArray(root?.items)) return root.items;
  if (Array.isArray(root?.stylists)) return root.stylists;
  return [];
};

const getId = (item) => String(item?.id || item?._id || "");

function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export default function ExploreScreen({ navigation }) {
  const [searchText, setSearchText] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [stylists, setStylists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const { location } = useUserLocation();
  const lat = location?.lat;
  const lng = location?.lng;
  const requestSeq = useRef(0);

  const fetchStylists = useCallback(async () => {
    const seq = ++requestSeq.current;
    setError(null);

    try {
      const queryParams = { limit: 50 };

      if (activeFilter !== "All") {
        queryParams.specialty = activeFilter;
      }

      const response = await searchStylists(queryParams);
      const list = extractList(response);

      if (seq === requestSeq.current) {
        setStylists(list);
      }
    } catch (err) {
      console.log("خطأ في جلب المرافقين:", err?.response?.data?.message || err?.message);
      if (seq === requestSeq.current) {
        setError("تعذر تحميل قائمة الخبراء، تأكد من الاتصال بالإنترنت");
      }
    } finally {
      if (seq === requestSeq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [activeFilter]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchStylists();
      return () => {
        requestSeq.current += 1;
      };
    }, [fetchStylists])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchStylists();
  }, [fetchStylists]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    fetchStylists();
  }, [fetchStylists]);

  const filteredAndSortedHelpers = useMemo(() => {
    const query = searchText.trim().toLowerCase();

    let list = stylists.filter(
      (item) =>
        query.length === 0 ||
        item.name?.toLowerCase().includes(query) ||
        item.bio?.toLowerCase().includes(query) ||
        item.city?.toLowerCase().includes(query) ||
        item.governorate?.toLowerCase().includes(query)
    );

    if (lat && lng) {
      list = list.map((item) => {
        const coords = item.location?.coordinates;
        const itemLat = Array.isArray(coords) ? coords[1] : item.lat || item.latitude;
        const itemLng = Array.isArray(coords) ? coords[0] : item.lng || item.longitude;
        return { ...item, distanceKm: calculateDistanceKm(lat, lng, itemLat, itemLng) };
      });

      list.sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        if (a.distanceKm !== null) return -1;
        if (b.distanceKm !== null) return 1;
        return 0;
      });
    }

    return list;
  }, [stylists, searchText, lat, lng]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* الهيدر المدمج والمرتب */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity
            onPress={() => (navigation.canGoBack() ? navigation.goBack() : null)}
            style={styles.backBtn}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="chevron-forward" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitleText}>اختر مرافقك</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={styles.searchContainer}>
          <Ionicons name="search-outline" size={18} color={LUXURY_PALETTE.gold} />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="ابحث بالاسم أو المدينة..."
            placeholderTextColor="#A89F97"
            style={styles.searchInput}
            textAlign="right"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText("")} activeOpacity={0.7}>
              <Ionicons name="close-circle" size={17} color="#A89F97" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filtersRow}>
          {filters.map((item) => {
            const isActive = activeFilter === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.filterButton, isActive && styles.filterButtonActive]}
                activeOpacity={0.8}
                onPress={() => setActiveFilter(item.key)}
              >
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* عنوان القسم */}
      <View style={styles.titleSection}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>الخبراء المتاحون</Text>
          {lat && lng ? (
            <View style={styles.nearBadge}>
              <Ionicons name="navigate-outline" size={12} color={LUXURY_PALETTE.nearText} />
              <Text style={styles.nearBadgeText}>مرتبون حسب الأقرب إليك</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.subtitle}>
          {loading ? "جارٍ التحديث..." : `${filteredAndSortedHelpers.length} خبير ومرافق معتمد وموثق`}
        </Text>
      </View>

      {/* المحتوى */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={LUXURY_PALETTE.primary} />
        </View>
      ) : error && stylists.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="alert-circle-outline" size={44} color={LUXURY_PALETTE.border} />
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={handleRetry} activeOpacity={0.85}>
            <Text style={styles.retryText}>إعادة المحاولة</Text>
          </TouchableOpacity>
        </View>
      ) : filteredAndSortedHelpers.length === 0 ? (
        <View style={styles.centered}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="people-outline" size={30} color={LUXURY_PALETTE.primary} />
          </View>
          <Text style={styles.emptyTitle}>لا يوجد خبراء مطابقون لبحثك</Text>
          <Text style={styles.emptyText}>جرّب تغيير كلمات البحث أو اختيار تصنيف آخر</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAndSortedHelpers}
          keyExtractor={getId}
          renderItem={({ item }) => (
            <HelperCard
              helper={item}
              onPress={() =>
                navigation.navigate("HelperProfile", { helper: item, id: item.id || item._id })
              }
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={LUXURY_PALETTE.primary}
              colors={[LUXURY_PALETTE.primary]}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: LUXURY_PALETTE.bg },

  header: {
    backgroundColor: LUXURY_PALETTE.primary,
    paddingTop: 8,
    paddingBottom: 12,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    elevation: 3,
    shadowColor: LUXURY_PALETTE.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
  },
  headerTop: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitleText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  backBtn: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },

  searchContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 42,
    marginTop: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: LUXURY_PALETTE.text,
  },

  filtersRow: {
    flexDirection: "row-reverse",
    gap: 6,
    marginTop: 10,
  },
  filterButton: {
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  filterButtonActive: { backgroundColor: "#FFFFFF", borderColor: "#FFFFFF" },
  filterText: { color: "#F6ECE9", fontWeight: "700", fontSize: 11.5 },
  filterTextActive: { color: LUXURY_PALETTE.primary, fontWeight: "900" },

  titleSection: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 2 },
  titleRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 16.5,
    fontWeight: "800",
    color: LUXURY_PALETTE.text,
    textAlign: "right",
  },
  nearBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: LUXURY_PALETTE.nearBg,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: LUXURY_PALETTE.nearBorder,
    gap: 4,
  },
  nearBadgeText: { fontSize: 10.5, fontWeight: "700", color: LUXURY_PALETTE.nearText },
  subtitle: {
    fontSize: 11.5,
    color: LUXURY_PALETTE.subText,
    textAlign: "right",
    marginTop: 3,
    marginBottom: 4,
    fontWeight: "600",
  },

  listContent: { paddingHorizontal: 16, paddingBottom: 30, paddingTop: 4 },

  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30,
    gap: 6,
  },
  emptyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#FAF7F4",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
    borderWidth: 1,
    borderColor: LUXURY_PALETTE.border,
  },
  emptyTitle: { fontSize: 14.5, fontWeight: "800", color: LUXURY_PALETTE.text },
  emptyText: {
    fontSize: 12,
    color: LUXURY_PALETTE.subText,
    textAlign: "center",
    lineHeight: 17,
  },
  retryBtn: {
    marginTop: 8,
    backgroundColor: LUXURY_PALETTE.primary,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 10,
  },
  retryText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12.5 },
});