import React, { useState, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import Ionicons from "@expo/vector-icons/Ionicons";
import axiosInstance from "../../../liv/axios";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import { DATE_LOCALE } from "../../../utils/locale";
import { AppColors } from "../../../styles/colors";
// اسم شاشة تفاصيل العرض كما هو مسجل في stack المرافقة. غيّره هنا فقط إن اختلف.
const OFFER_DETAILS_SCREEN = "OfferDetails";

const MIN_FETCH_GAP_MS = 15_000;

const STATUS_META = {
  pending: { label: "قيد الانتظار", color: AppColors.warning, bg: AppColors.warningSoft, icon: "time-outline" },
  accepted: { label: "مقبول", color: "#166534", bg: AppColors.successSoft, icon: "checkmark-circle-outline" },
  rejected: { label: "مرفوض", color: AppColors.dangerDark, bg: AppColors.dangerSoft, icon: "close-circle-outline" },
  withdrawn: { label: "تم سحبه", color: AppColors.gray500, bg: AppColors.gray100, icon: "arrow-undo-outline" },
  expired: { label: "منتهي", color: AppColors.gray500, bg: AppColors.gray100, icon: "hourglass-outline" },
  closed: { label: "تم اختيار عرض آخر", color: AppColors.gray500, bg: AppColors.gray100, icon: "lock-closed-outline" },
};

const FILTERS = [
  { key: "all", label: "الكل" },
  { key: "pending", label: "قيد الانتظار" },
  { key: "accepted", label: "مقبولة" },
  { key: "rejected", label: "مرفوضة" },
  { key: "other", label: "أخرى" },
];

const getStatus = (offer) => String(offer?.status || "pending").toLowerCase();
const getOfferId = (offer) => String(offer?.id || offer?._id || "");

const asId = (value) => {
  if (!value) return null;
  if (typeof value === "object") {
    const id = value.id || value._id;
    return id ? String(id) : null;
  }
  return String(value);
};

const matchesFilter = (offer, filterKey) => {
  const status = getStatus(offer);
  if (filterKey === "all") return true;
  if (filterKey === "other") return !["pending", "accepted", "rejected"].includes(status);
  return status === filterKey;
};

const formatDuration = (minutes) => {
  const m = Number(minutes);
  if (!m || m <= 0) return "";
  if (m < 60) return `${m} دقيقة`;
  if (m % 60 !== 0) return `${Math.round((m / 60) * 10) / 10} ساعة`;

  const h = m / 60;
  if (h === 1) return "ساعة";
  if (h === 2) return "ساعتان";
  if (h <= 10) return `${h} ساعات`;
  return `${h} ساعة`;
};

const showMessage = (title, message) => {
  if (Platform.OS === "web") window.alert(`${title}\n${message}`);
  else Alert.alert(title, message);
};

const confirmAction = (title, message, onConfirm) => {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n${message}`)) onConfirm();
  } else {
    Alert.alert(title, message, [
      { text: "تراجع", style: "cancel" },
      { text: "تأكيد", style: "destructive", onPress: onConfirm },
    ]);
  }
};

const isRateLimited = (err) => err?.response?.status === 429;

export default function OffersScreen({ navigation }) {
  const [offers, setOffers] = useState([]);
  const [activeFilter, setActiveFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorKind, setErrorKind] = useState(null); // null | "network" | "rate"
  const [withdrawingId, setWithdrawingId] = useState(null);

  const lastFetchRef = useRef(0);
  const hasLoadedRef = useRef(false);

  const fetchOffers = useCallback(async () => {
    lastFetchRef.current = Date.now();
    try {
      setErrorKind(null);
      const res = await axiosInstance.get("/offers/mine", {
        params: { page: 1, limit: 50 },
      });
      const payload = res?.data?.data ?? res?.data;
      const list = Array.isArray(payload) ? payload : payload?.items || payload?.offers || [];
      setOffers(Array.isArray(list) ? list : []);
      hasLoadedRef.current = true;
    } catch (err) {
      console.log("Offers fetch error:", err?.response?.status, err?.response?.data?.message || err?.message);
      setErrorKind(isRateLimited(err) ? "rate" : "network");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // يحدّث عند العودة للشاشة، مع فاصل أدنى لتقليل الطلبات
  useFocusEffect(
    useCallback(() => {
      if (hasLoadedRef.current && Date.now() - lastFetchRef.current < MIN_FETCH_GAP_MS) return;
      fetchOffers();
    }, [fetchOffers])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchOffers();
  };

  const handleRetry = () => {
    setLoading(true);
    fetchOffers();
  };

  const handleWithdraw = (offer) => {
    if (withdrawingId) return;
    const id = getOfferId(offer);

    confirmAction("سحب العرض", "هل تريد سحب هذا العرض؟ لا يمكن التراجع بعد ذلك.", async () => {
      try {
        setWithdrawingId(id);
        await axiosInstance.patch(`/offers/${id}/withdraw`);
        // تحديث محلي بدل طلب جلب إضافي
        setOffers((prev) =>
          prev.map((o) => (getOfferId(o) === id ? { ...o, status: "withdrawn" } : o))
        );
      } catch (err) {
        showMessage("خطأ", getArabicErrorMessage(err, "تعذر سحب العرض."));
      } finally {
        setWithdrawingId(null);
      }
    });
  };

  const openDetails = (item) => {
    const id = getOfferId(item);
    const requestId = asId(item.requestId) || asId(item.request);
    navigation.navigate(OFFER_DETAILS_SCREEN, {
      offer: item,
      offerId: id,
      ...(requestId ? { requestId } : {}),
    });
  };

  const counts = useMemo(() => {
    const result = {};
    FILTERS.forEach((f) => {
      result[f.key] = offers.filter((o) => matchesFilter(o, f.key)).length;
    });
    return result;
  }, [offers]);

  const filteredOffers = useMemo(
    () => offers.filter((o) => matchesFilter(o, activeFilter)),
    [offers, activeFilter]
  );

  const renderOffer = ({ item }) => {
    const id = getOfferId(item);
    const status = getStatus(item);
    const meta = STATUS_META[status] || STATUS_META.pending;
    const isWithdrawing = withdrawingId === id;

    const requestTitle =
      item.request?.title || item.requestId?.title || item.requestTitle || "طلب مرافقة";
    const clientName = item.client?.name || item.clientId?.name || item.clientName || "";
    const createdAt = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString(DATE_LOCALE, { day: "numeric", month: "long" })
      : "";
    const durationLabel = formatDuration(item.duration);

    return (
      <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={() => openDetails(item)}>
        <View style={styles.cardTop}>
          <Text style={styles.requestTitle} numberOfLines={2}>
            {requestTitle}
          </Text>
          <View style={[styles.badge, { backgroundColor: meta.bg }]}>
            <Ionicons name={meta.icon} size={13} color={meta.color} />
            <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
          </View>
        </View>

        {clientName ? <Text style={styles.clientName}>العميل: {clientName}</Text> : null}

        <View style={styles.metaRow}>
          <View style={styles.metaPill}>
            <Ionicons name="cash-outline" size={14} color={AppColors.primary} />
            <Text style={styles.metaText}>{item.price} ج.م</Text>
          </View>
          {durationLabel ? (
            <View style={styles.metaPill}>
              <Ionicons name="time-outline" size={14} color={AppColors.primary} />
              <Text style={styles.metaText}>{durationLabel}</Text>
            </View>
          ) : null}
        </View>

        {item.message ? (
          <Text style={styles.messagePreview} numberOfLines={2}>
            {item.message}
          </Text>
        ) : null}

        <View style={styles.cardFooter}>
          <Text style={styles.dateText}>{createdAt ? `أُرسل في ${createdAt}` : ""}</Text>

          {status === "pending" && (
            <TouchableOpacity
              style={[styles.withdrawBtn, withdrawingId && !isWithdrawing && styles.btnDisabled]}
              onPress={() => handleWithdraw(item)}
              disabled={Boolean(withdrawingId)}
              activeOpacity={0.8}
            >
              {isWithdrawing ? (
                <ActivityIndicator size="small" color={AppColors.dangerDark} />
              ) : (
                <Text style={styles.withdrawText}>سحب العرض</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmpty = () => {
    // الخطأ يظهر فقط إذا لم يوجد شيء نعرضه
    if (errorKind && offers.length === 0) {
      const isRate = errorKind === "rate";
      return (
        <View style={styles.centered}>
          <Ionicons
            name={isRate ? "time-outline" : "cloud-offline-outline"}
            size={44}
            color="#D1C7BD"
          />
          <Text style={styles.emptyTitle}>
            {isRate ? "طلبات كثيرة في وقت قصير" : "تعذر تحميل العروض"}
          </Text>
          <Text style={styles.emptySub}>
            {isRate ? "انتظر قليلاً ثم أعد المحاولة." : "تحقق من الاتصال ثم أعد المحاولة."}
          </Text>
          <TouchableOpacity style={styles.retryBtn} onPress={handleRetry}>
            <Text style={styles.retryText}>إعادة المحاولة</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.centered}>
        <Ionicons name="pricetag-outline" size={44} color="#D1C7BD" />
        <Text style={styles.emptyTitle}>
          {activeFilter === "all" ? "لم تقدّم أي عروض بعد" : "لا توجد عروض في هذا التصنيف"}
        </Text>
        <Text style={styles.emptySub}>
          {activeFilter === "all"
            ? "تصفّح الطلبات المتاحة من الرئيسية وقدّم عرضك الأول."
            : "جرّب تصنيفاً آخر من الأعلى."}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>عروضي</Text>
        <Text style={styles.headerSub}>
          {loading ? "جارٍ التحميل..." : `${offers.length} عرض مقدَّم`}
        </Text>
      </View>

      <View style={styles.filtersWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersScroll}
        >
          {FILTERS.map((f) => {
            const isActive = activeFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.chip, isActive && styles.chipActive]}
                onPress={() => setActiveFilter(f.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                  {f.label} ({counts[f.key] ?? 0})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={AppColors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredOffers}
          keyExtractor={getOfferId}
          renderItem={renderOffer}
          extraData={withdrawingId}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={AppColors.primary}
              colors={[AppColors.primary]}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 12,
    backgroundColor: AppColors.white,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  headerTitle: { fontSize: 22, fontWeight: "800", color: AppColors.text, textAlign: "right" },
  headerSub: { fontSize: 12, color: AppColors.textSubtle, marginTop: 2, textAlign: "right" },

  filtersWrapper: { paddingVertical: 10 },
  filtersScroll: {
    paddingHorizontal: 16,
    flexDirection: "row-reverse",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  chipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  chipText: { fontSize: 12, fontWeight: "700", color: AppColors.textMuted },
  chipTextActive: { color: AppColors.white },

  listContent: { paddingHorizontal: 16, paddingBottom: 40, flexGrow: 1 },

  card: {
    backgroundColor: AppColors.white,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardTop: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  requestTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    color: AppColors.text,
    textAlign: "right",
    lineHeight: 22,
  },
  badge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  badgeText: { fontSize: 11, fontWeight: "800" },
  clientName: { fontSize: 12, color: AppColors.textSubtle, marginTop: 4, textAlign: "right" },

  metaRow: { flexDirection: "row-reverse", gap: 8, marginTop: 10 },
  metaPill: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    backgroundColor: AppColors.surfaceSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  metaText: { fontSize: 12.5, fontWeight: "700", color: AppColors.text },

  messagePreview: {
    marginTop: 10,
    fontSize: 12.5,
    color: AppColors.textMuted,
    lineHeight: 19,
    textAlign: "right",
  },

  cardFooter: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    minHeight: 28,
  },
  dateText: { fontSize: 11, color: AppColors.placeholder },
  withdrawBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: AppColors.dangerMuted,
    backgroundColor: AppColors.dangerSoft,
    minWidth: 80,
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.55 },
  withdrawText: { fontSize: 12, fontWeight: "700", color: AppColors.dangerDark },

  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60,
    paddingHorizontal: 30,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: AppColors.text,
    marginTop: 12,
    textAlign: "center",
  },
  emptySub: {
    fontSize: 12.5,
    color: AppColors.textSubtle,
    marginTop: 6,
    textAlign: "center",
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 14,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 12,
  },
  retryText: { color: AppColors.white, fontWeight: "700", fontSize: 13 },
});