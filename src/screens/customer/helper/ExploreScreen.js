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
import { searchStylists, getNearbyStylists } from "../../../api/stylists";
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

const MIN_RESULTS_BEFORE_MERGE = 5;

const filters = [
  { key: "All", label: "الكل" },
  { key: "stylist", label: "ستايلست" },
  { key: "personal_shopper", label: "مرافق تسوق" },
];

// يستخرج مصفوفة المرافقين من أي شكل محتمل للرد
const extractList = (res) => {
  const p = res?.data ?? res;
  if (Array.isArray(p)) return p;
  const candidates = [p?.items, p?.stylists, p?.data?.items, p?.data?.stylists, p?.data];
  return candidates.find(Array.isArray) || [];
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
      const filtersToSend = activeFilter !== "All" ? { specialty: activeFilter } : {};

      // القريبون (فقط عند عدم وجود فلتر تخصص، لأن endpoint القرب لا يدعمه)
      let nearby = [];
      if (lat && lng && activeFilter === "All") {
        try {
          nearby = extractList(await getNearbyStylists(lat, lng));
        } catch (e) {
          console.log("nearby failed:", e?.response?.status, e?.message);
        }
      }

      // نكمّل من البحث العام إذا كانت النتائج قليلة
      let merged = nearby;
      if (nearby.length < MIN_RESULTS_BEFORE_MERGE) {
        const general = extractList(await searchStylists(filtersToSend));
        const seen = new Set(nearby.map(getId));
        merged = [...nearby, ...general.filter((s) => !seen.has(getId(s)))];
      }

      if (__DEV__) console.log("explore stylists:", { nearby: nearby.length, total: merged.length });

      if (seq === requestSeq.current) setStylists(merged);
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
  }, [activeFilter, lat, lng]);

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
    <SafeAreaView style={styles.container}>
      {/* الهيدر */}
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
        </View>

        <View style={styles.searchContainer}>
          <Ionicons name="search-outline" size={19} color={LUXURY_PALETTE.gold} />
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
              <Ionicons name="close-circle" size={18} color="#A89F97" />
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
              <Ionicons name="navigate-outline" size={13} color={LUXURY_PALETTE.nearText} />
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
          <Ionicons name="alert-circle-outline" size={48} color={LUXURY_PALETTE.border} />
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={handleRetry} activeOpacity={0.85}>
            <Text style={styles.retryText}>إعادة المحاولة</Text>
          </TouchableOpacity>
        </View>
      ) : filteredAndSortedHelpers.length === 0 ? (
        <View style={styles.centered}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="people-outline" size={32} color={LUXURY_PALETTE.primary} />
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
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 18,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    elevation: 4,
    shadowColor: LUXURY_PALETTE.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
  headerTop: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  // زر رجوع بدون خلفية: سهم بسيط (chevron) على الخلفية البورجندي مباشرة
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
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 48,
    marginTop: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: LUXURY_PALETTE.text,
  },

  filtersRow: {
    flexDirection: "row-reverse",
    gap: 8,
    marginTop: 12,
  },
  filterButton: {
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  filterButtonActive: { backgroundColor: "#FFFFFF", borderColor: "#FFFFFF" },
  filterText: { color: "#F6ECE9", fontWeight: "700", fontSize: 12.5 },
  filterTextActive: { color: LUXURY_PALETTE.primary, fontWeight: "900" },

  titleSection: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 },
  titleRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: LUXURY_PALETTE.text,
    textAlign: "right",
  },
  nearBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: LUXURY_PALETTE.nearBg,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LUXURY_PALETTE.nearBorder,
    gap: 4,
  },
  nearBadgeText: { fontSize: 11, fontWeight: "700", color: LUXURY_PALETTE.nearText },
  subtitle: {
    fontSize: 12,
    color: LUXURY_PALETTE.subText,
    textAlign: "right",
    marginTop: 4,
    marginBottom: 6,
    fontWeight: "600",
  },

  listContent: { paddingHorizontal: 18, paddingBottom: 40, paddingTop: 6 },

  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30,
    gap: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FAF7F4",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
    borderWidth: 1,
    borderColor: LUXURY_PALETTE.border,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: "800", color: LUXURY_PALETTE.text },
  emptyText: {
    fontSize: 12.5,
    color: LUXURY_PALETTE.subText,
    textAlign: "center",
    lineHeight: 18,
  },
  retryBtn: {
    marginTop: 10,
    backgroundColor: LUXURY_PALETTE.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
});