import React, { useState, useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import useFocusRefresh from "../../../hooks/useFocusRefresh";
import { searchStylists } from "../../../api/stylists";
import { useUserLocation } from "../../../hooks/useUserLocation";
import { formatAverageRating } from "../../../utils/reviewUtils";
import { TrialColors as C } from "../../../styles/colors";
import { Spacing, Radius, Type } from "../../../styles/design";
import { CornerBackButton, CORNER_BLOB_WIDTH } from "../../../components/shared/BackButton";

// طول الجزء اللي فوق (خانة البحث بالمسافات): زرار الركن بياخد نفس الطول بالظبط
const TOP_BAR_HEIGHT = 70;

const DEFAULT_AVATAR = "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600";

// التصنيفات: كل واحد ليه أيقونة، والمختار بيبقى كبسولة ليموني (زي "Nail Salon" في التصميم)
const filters = [
  { key: "All", label: "الكل", icon: "grid-outline" },
  { key: "stylist", label: "ستايلست", icon: "color-palette-outline" },
  { key: "personal_shopper", label: "مرافق تسوق", icon: "bag-handle-outline" },
];

const extractList = (res) => {
  const root = res?.data ?? res;
  if (Array.isArray(root)) return root;
  if (Array.isArray(root?.data)) return root.data;
  if (Array.isArray(root?.items)) return root.items;
  if (Array.isArray(root?.stylists)) return root.stylists;
  return [];
};

// السيرفر بيقول هل فيه صفحة كمان ولا لأ، وعدد المرافقين كلهم
const extractMeta = (res) => res?.meta ?? res?.data?.meta ?? {};

const getId = (item) => String(item?.id || item?._id || "");

// كام مرافق نجيب في المرة الواحدة (السيرفر بيرتّبهم ويبعتهم صفحات)
const PAGE_SIZE = 20;
// لما يبقى عندنا مكان المستخدم، السيرفر بيرتّب بالأقرب، بس بيشيل اللي برّه النطاق ده.
// 2000 كم بتغطي مصر كلها، فمحدش هيختفي عشان بعيد
const SEARCH_RADIUS_KM = 2000;

// صورة المرافق، والتقييم بكل أسماء الحقول اللي السيرفر ممكن يبعتها
const getPhoto = (item) => item?.profileImage || item?.avatar || DEFAULT_AVATAR;
const getRating = (item) =>
  item?.averageRating ?? item?.avgRating ?? item?.rating ?? item?.ratingsAverage ?? 0;

// ===== كارت المرافق: صورة طويلة مدوّرة، وعليها التقييم فوق والاسم في مربع أبيض تحت =====
function ExploreCard({ helper, onPress }) {
  const isShopper = helper.specialty === "personal_shopper";
  const detail =
    helper.distanceKm != null
      ? helper.distanceKm < 1
        ? "قريب منك جداً" // بدل "0 كم منك"
        : `${Math.round(helper.distanceKm * 10) / 10} كم منك`
      : helper.city || helper.governorate || (isShopper ? "مرافق تسوق" : "ستايلست");

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.88}>
      <Image source={{ uri: getPhoto(helper) }} style={styles.cardPhoto} />

      <View style={styles.ratingBadge}>
        <Ionicons name="star" size={11} color={C.star} />
        <Text style={styles.ratingText}>{formatAverageRating(getRating(helper))}</Text>
      </View>

      <View style={styles.cardLabel}>
        <Text style={styles.cardName} numberOfLines={1}>
          {helper.name || "مرافق معتمد"}
        </Text>
        <Text style={styles.cardDetail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function ExploreScreen({ navigation }) {
  const [searchText, setSearchText] = useState("");
  const [searchQuery, setSearchQuery] = useState(""); // الكلمة اللي بتتبعت للسيرفر فعلاً
  const [activeFilter, setActiveFilter] = useState("All");
  const [stylists, setStylists] = useState([]);
  const [total, setTotal] = useState(0); // عدد المرافقين كلهم (مش اللي اتحمّلوا بس)
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const { location } = useUserLocation();
  const lat = location?.lat;
  const lng = location?.lng;
  const requestSeq = useRef(0);

  // البحث: بنستنى المستخدم يبطّل كتابة نص ثانية، وبعدين نبعت الكلمة للسيرفر.
  // كده مش بنبعت طلب مع كل حرف
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchText.trim()), 500);
    return () => clearTimeout(timer);
  }, [searchText]);

  // بيجيب صفحة واحدة من السيرفر. الصفحة 1 بتبدأ القايمة من الأول، والباقي بيتضاف تحتها
  const fetchPage = useCallback(
    async (pageNumber) => {
      const seq = ++requestSeq.current;
      setError(null);

      try {
        const queryParams = { page: pageNumber, limit: PAGE_SIZE };

        if (activeFilter !== "All") queryParams.specialty = activeFilter;
        if (searchQuery) queryParams.search = searchQuery;

        if (lat && lng) {
          // السيرفر يرتّب بالأقرب ويحسب المسافة بنفسه
          queryParams.lat = lat;
          queryParams.lng = lng;
          queryParams.radiusKm = SEARCH_RADIUS_KM;
          queryParams.sort = "distance";
        } else {
          // من غير مكان: الأعلى تقييم الأول
          queryParams.sort = "rating:desc";
        }

        const response = await searchStylists(queryParams);
        const list = extractList(response);
        const meta = extractMeta(response);

        if (seq !== requestSeq.current) return; // جه رد أحدث منه، نتجاهل ده

        setStylists((previous) => {
          if (pageNumber === 1) return list;
          // منضيفش مرافق موجود قبل كده (لو حد جديد اتسجّل والصفحات اتزحزحت)
          const seen = new Set(previous.map(getId));
          return [...previous, ...list.filter((item) => !seen.has(getId(item)))];
        });
        setPage(pageNumber);
        setHasMore(Boolean(meta.hasNextPage));
        setTotal(meta.total ?? list.length);
      } catch (err) {
        console.log("خطأ في جلب المرافقين:", err?.response?.data?.message || err?.message);
        if (seq === requestSeq.current) {
          setError("تعذر تحميل قائمة الخبراء، تأكد من الاتصال بالإنترنت");
        }
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [activeFilter, searchQuery, lat, lng]
  );

  // أول ما الشاشة تتفتح، أو التصنيف أو البحث أو المكان يتغير: نبدأ من الصفحة 1
  useFocusRefresh(() => {
    setLoading(true);
    fetchPage(1);
    return () => {
      requestSeq.current += 1;
    };
  }, [fetchPage]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchPage(1);
  }, [fetchPage]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    fetchPage(1);
  }, [fetchPage]);

  // لما المستخدم يوصل قرب آخر الكروت: نجيب الصفحة اللي بعدها
  const loadMore = useCallback(() => {
    if (!hasMore || loading || loadingMore || refreshing || error) return;
    setLoadingMore(true);
    fetchPage(page + 1);
  }, [hasMore, loading, loadingMore, refreshing, error, page, fetchPage]);

  // ===== الجزء اللي فوق الكروت: البانر والتصنيفات والعنوان (بيتحرك مع السكرول) =====
  const listHeader = (
    <View>
      {/* البانر البنفسجي (زي بانر العرض في التصميم)، وعليه صور أول 3 مرافقين */}
      <View style={styles.banner}>
        <View style={styles.bannerText}>
          <Text style={styles.bannerTitle}>مرافقك لحد باب المحل</Text>
          <Text style={styles.bannerSubtitle}>
            {loading ? "جارٍ التحديث..." : `${total} خبير ومرافق موثّق`}
          </Text>
          <View style={styles.bannerPill}>
            <Ionicons name={lat && lng ? "navigate" : "checkmark-circle"} size={14} color={C.onLime} />
            <Text style={styles.bannerPillText}>{lat && lng ? "الأقرب ليك الأول" : "كلهم موثّقين"}</Text>
          </View>
        </View>
        <View style={styles.bannerAvatars}>
          {stylists.slice(0, 3).map((item, index) => (
            <Image
              key={getId(item) || index}
              source={{ uri: getPhoto(item) }}
              style={[styles.bannerAvatar, { marginTop: index === 0 ? 0 : -18 }]}
            />
          ))}
        </View>
      </View>

      {/* التصنيفات: المختار ليموني، والباقي أبيض بحرف رفيع */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersRow}
        style={styles.filtersScroll}
      >
        {filters.map((item) => {
          const isActive = activeFilter === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.filterPill, isActive && styles.filterPillActive]}
              activeOpacity={0.8}
              onPress={() => setActiveFilter(item.key)}
            >
              <View style={[styles.filterIcon, isActive && styles.filterIconActive]}>
                <Ionicons name={item.icon} size={15} color={isActive ? C.onLime : C.lavender} />
              </View>
              <Text style={[styles.filterText, isActive && styles.filterTextActive]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>الخبراء المتاحين</Text>
        {!loading ? (
          <Text style={styles.sectionCount}>{total} نتيجة</Text>
        ) : null}
      </View>
    </View>
  );

  // ===== لو مفيش كروت: تحميل، أو خطأ، أو مفيش نتايج =====
  const listEmpty = loading ? (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={C.lavender} />
    </View>
  ) : error ? (
    <View style={styles.centered}>
      <View style={styles.emptyIcon}>
        <Ionicons name="cloud-offline-outline" size={28} color={C.lavender} />
      </View>
      <Text style={styles.emptyText}>{error}</Text>
      <TouchableOpacity style={styles.retryBtn} onPress={handleRetry} activeOpacity={0.85}>
        <Text style={styles.retryText}>إعادة المحاولة</Text>
      </TouchableOpacity>
    </View>
  ) : (
    <View style={styles.centered}>
      <View style={styles.emptyIcon}>
        <Ionicons name="people-outline" size={28} color={C.lavender} />
      </View>
      <Text style={styles.emptyTitle}>لا يوجد خبراء مطابقون لبحثك</Text>
      <Text style={styles.emptyText}>جرّب تغيير كلمات البحث أو اختيار تصنيف آخر</Text>
    </View>
  );

  // تحت آخر كارت: علامة تحميل وإحنا بنجيب الصفحة اللي بعدها، أو زرار لو التحميل فشل
  const listFooter =
    stylists.length === 0 ? null : loadingMore ? (
      <ActivityIndicator style={styles.footer} color={C.lavender} />
    ) : error ? (
      <TouchableOpacity
        style={styles.footer}
        onPress={() => {
          setLoadingMore(true);
          fetchPage(page + 1);
        }}
        activeOpacity={0.7}
      >
        <Text style={styles.footerRetry}>تعذّر تحميل المزيد، اضغط للمحاولة تاني</Text>
      </TouchableOpacity>
    ) : null;

  const canGoBack = navigation.canGoBack();

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* ===== فوق: خانة بحث كبسولة. ولو فيه صفحة نرجعلها، بتسيب مكان لزرار الرجوع اللي في الركن ===== */}
      <View style={[styles.topBar, canGoBack && { paddingRight: CORNER_BLOB_WIDTH }]}>
        <View style={styles.searchPill}>
          <Ionicons name="search-outline" size={18} color={C.textMuted} />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="ابحث بالاسم أو الخدمة..."
            placeholderTextColor={C.textMuted}
            style={styles.searchInput}
            textAlign="right"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText("")} activeOpacity={0.7}>
              <Ionicons name="close-circle" size={18} color={C.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ===== الكروت: عمودين جنب بعض ===== */}
      <FlatList
        data={loading ? [] : stylists}
        keyExtractor={getId}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        renderItem={({ item }) => (
          <ExploreCard
            helper={item}
            onPress={() => navigation.navigate("HelperProfile", { helper: item, id: item.id || item._id })}
          />
        )}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={C.lavender}
            colors={[C.lavender]}
          />
        }
      />

      {/* زرار الرجوع في الركن (زي التصميم وزي بروفايل المرافق): شكل أسود منحني وجواه دايرة ليموني */}
      {canGoBack ? <CornerBackButton height={TOP_BAR_HEIGHT} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.card },

  // البحث
  topBar: {
    height: TOP_BAR_HEIGHT,
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    paddingHorizontal: Spacing.lg,
    paddingTop: 6, // نفس مستوى الدايرة الليموني اللي في الركن
  },
  searchPill: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    height: 46,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  searchInput: { flex: 1, ...Type.body, color: C.text, paddingVertical: 0 },

  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: 110, flexGrow: 1 },

  // البانر
  banner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: C.lavenderSoft,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  bannerText: { flex: 1, alignItems: "flex-end" },
  bannerTitle: { ...Type.title, fontSize: 18, color: C.text, textAlign: "right" },
  bannerSubtitle: { ...Type.caption, color: C.textMuted, textAlign: "right", marginBottom: Spacing.md },
  bannerPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: C.lime,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
  },
  bannerPillText: { ...Type.label, color: C.onLime },
  bannerAvatars: { alignItems: "center" },
  bannerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: C.card,
    backgroundColor: C.border,
  },

  // التصنيفات
  filtersScroll: { marginTop: Spacing.lg, marginHorizontal: -Spacing.lg },
  filtersRow: { flexDirection: "row-reverse", gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  filterPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.xs,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  filterPillActive: { backgroundColor: C.lime, borderColor: C.lime },
  filterIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  filterIconActive: { backgroundColor: C.card },
  filterText: { ...Type.label, color: C.text },
  filterTextActive: { fontFamily: Type.title.fontFamily, color: C.onLime },

  // عنوان القسم
  sectionRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: Spacing.xl,
    marginBottom: Spacing.md,
  },
  sectionTitle: { ...Type.title, color: C.text },
  sectionCount: { ...Type.caption, color: C.textMuted },

  // الكروت
  gridRow: { flexDirection: "row-reverse", gap: Spacing.md, marginBottom: Spacing.md },
  card: {
    flex: 1,
    maxWidth: "50%",
    height: 230,
    borderRadius: Radius.lg,
    overflow: "hidden",
    backgroundColor: C.lavenderSoft,
  },
  cardPhoto: { width: "100%", height: "100%" },
  ratingBadge: {
    position: "absolute",
    top: Spacing.sm,
    right: Spacing.sm,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 3,
    backgroundColor: C.card,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  ratingText: { ...Type.caption, fontFamily: Type.label.fontFamily, color: C.text },
  cardLabel: {
    position: "absolute",
    left: Spacing.sm,
    right: Spacing.sm,
    bottom: Spacing.sm,
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
  },
  cardName: { ...Type.label, fontFamily: Type.title.fontFamily, color: C.text, textAlign: "right" },
  cardDetail: { ...Type.caption, fontSize: 11, lineHeight: 16, color: C.textMuted, textAlign: "right" },

  // تحت آخر كارت
  footer: { paddingVertical: Spacing.lg, alignItems: "center" },
  footerRetry: { ...Type.label, color: C.lavenderText },

  // الحالات الفاضية
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: Spacing.xxl,
    paddingVertical: Spacing.xxl,
    gap: Spacing.sm,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: C.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Spacing.xs,
  },
  emptyTitle: { ...Type.subtitle, color: C.text, textAlign: "center" },
  emptyText: { ...Type.caption, color: C.textMuted, textAlign: "center" },
  retryBtn: {
    marginTop: Spacing.sm,
    backgroundColor: C.lime,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.pill,
  },
  retryText: { ...Type.label, color: C.onLime },
});
