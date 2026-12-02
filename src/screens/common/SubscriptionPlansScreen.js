import React, { useState, useEffect, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import axiosInstance from "../../liv/axios";
import { AuthContext } from "../../context/AuthContext";

import { getArabicErrorMessage } from "../../utils/errorMessages";
import BackButton from "../../components/shared/BackButton";
// الترقية للباقات المدفوعة موجودة في v1 بس (شوفي config/appMode.js)
import { FEATURES } from "../../config/appMode";
import { AppColors } from "../../styles/colors";

// حدود الباقة اللي بنعرضها لليوزر (الأسماء دي زي ما السيرفر بيبعتها في entitlements)
const LIMIT_LABELS = [
  ["requests.active", (n) => `${n} طلب نشط في نفس الوقت`],
  ["requests.daily", (n) => `${n} طلب جديد يومياً`],
  ["offers.daily", (n) => `${n} عرض يومياً`],
  ["ai.messages.lifetime", (n) => `${n} رسالة للمنسق الذكي`],
  ["ai.messages.daily", (n) => `${n} رسالة يومياً للمنسق الذكي`],
  ["wardrobe.photos.max", (n) => `حتى ${n} قطعة في الخزانة`],
  ["offers.active", (n) => `${n} عرض معلّق في نفس الوقت`],
];

const describeLimits = (entitlements = {}) =>
  LIMIT_LABELS.filter(([key]) => Number.isFinite(Number(entitlements?.[key])) && entitlements?.[key] !== null)
    .map(([key, label]) => label(Number(entitlements[key])));

// حدود حساب اليوزر الحقيقية.
// في الديمو السيرفر بيرجّع اسم وحدود الباقة المجانية في plan وentitlements مهما كانت باقة الحساب،
// بس capacity بتاخد من باقة الحساب الحقيقية (وهي اللي السيرفر بيطبّقها فعلاً).
// فبناخد الحدود من capacity، وفي الديمو بنعرضها هي بس (عشان متطلعش أرقام المجانية لحساب مترقّي).
const getMyLimits = (subscription) => {
  const fromCapacity = {};
  for (const [key, value] of Object.entries(subscription?.capacity || {})) {
    if (Number.isFinite(Number(value?.limit))) fromCapacity[key] = Number(value.limit);
  }
  return FEATURES.subscriptionUpgrade ? { ...subscription?.entitlements, ...fromCapacity } : fromCapacity;
};

export default function SubscriptionPlansScreen({ navigation }) {
  const [plans, setPlans] = useState([]);
  const [mySubscription, setMySubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subscribingId, setSubscribingId] = useState(null);
  // باقات العميل غير باقات المرافق، فبنبعت الدور عشان السيرفر يرجّع باقات اليوزر بس
  const { user } = useContext(AuthContext);
  const role = String(user?.role || "").toLowerCase() === "stylist" ? "stylist" : "client";

  const showAlert = (title, msg) => {
    if (Platform.OS === "web") window.alert(`${title}\n${msg}`);
    else Alert.alert(title, msg);
  };

  useEffect(() => {
    const fetchPlansAndSub = async () => {
      try {
        const [plansRes, subRes] = await Promise.allSettled([
          axiosInstance.get("/subscriptions/plans", { params: { role } }),
          axiosInstance.get("/subscriptions/me"),
        ]);

        if (plansRes.status === "fulfilled") {
          const list = plansRes.value?.data?.data || plansRes.value?.data?.plans || plansRes.value?.data || [];
          setPlans(Array.isArray(list) ? list : []);
        }

        if (subRes.status === "fulfilled") {
          setMySubscription(subRes.value?.data?.data || subRes.value?.data);
        }
      } catch (err) {
        console.log("Error fetching subscription info:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchPlansAndSub();
  }, [role]);

  const handleSelectPlan = async (plan) => {
    // الديمو: مفيش ترقية (السيرفر نفسه بيخلّي كل الحسابات على الباقة المجانية)
    if (!FEATURES.subscriptionUpgrade) {
      showAlert(
        "النسخة التجريبية",
        "كل الحسابات حالياً على الباقة المجانية. الترقية للباقات المدفوعة ستتوفر في الإصدار الكامل من التطبيق."
      );
      return;
    }

    // v1: الدفع عن طريق Paymob، بيفتح صفحة الدفع في المتصفح
    try {
      setSubscribingId(plan._id || plan.id);
      const res = await axiosInstance.post("/subscriptions/checkout", {
        planId: plan._id || plan.id,
      });
      const checkoutUrl = res?.data?.data?.paymentUrl || res?.data?.paymentUrl;
      if (checkoutUrl) {
        await Linking.openURL(checkoutUrl);
      }
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "تعذر بدء جلسة الترقية"));
    } finally {
      setSubscribingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>باقات الاشتراك والعضوية</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* بطاقة الاشتراك الحالي */}
        <View style={styles.currentCard}>
          {/* في الديمو اسم الباقة اللي السيرفر بيرجّعه دايماً "المجانية"، فمنكتبهوش */}
          <Text style={styles.currentLabel}>{FEATURES.subscriptionUpgrade ? "باقتك الحالية" : "حدود حسابك"}</Text>
          {FEATURES.subscriptionUpgrade ? (
            <Text style={styles.currentPlanName}>{mySubscription?.plan?.name || "الباقة المجانية"}</Text>
          ) : null}
          {/* الحدود الحقيقية من السيرفر (مش أرقام ثابتة في الكود) */}
          {describeLimits(getMyLimits(mySubscription)).map((line) => (
            <Text key={line} style={styles.currentDetails}>• {line}</Text>
          ))}
        </View>

        {!FEATURES.subscriptionUpgrade ? (
          <View style={styles.demoNote}>
            <Ionicons name="information-circle-outline" size={18} color={AppColors.primary} />
            <Text style={styles.demoNoteText}>
              أنت على النسخة التجريبية: الترقية من داخل التطبيق ستتوفر في الإصدار الكامل.
            </Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>الباقات</Text>

        {loading ? (
          <ActivityIndicator color={AppColors.primary} style={{ marginTop: 30 }} />
        ) : plans.length === 0 ? (
          <Text style={styles.emptyText}>لا توجد باقات متاحة حالياً.</Text>
        ) : (
          plans.map((p) => {
            const planId = p._id || p.id;
            const price = Number(p.priceEgp ?? p.price ?? 0);
            // في الديمو السيرفر بيقول إن الباقة الحالية "المجانية" لكل الحسابات، فمنعلّمش على أي باقة
            const isCurrent =
              FEATURES.subscriptionUpgrade &&
              ((p.code && p.code === mySubscription?.subscription?.planCode) ||
                (planId && planId === (mySubscription?.plan?._id || mySubscription?.plan?.id)));
            const canSelect = FEATURES.subscriptionUpgrade && !isCurrent;
            return (
              <View key={planId || p.code} style={styles.planCard}>
                <Text style={styles.planName}>{p.name}</Text>
                <Text style={styles.planPrice}>{price > 0 ? `${price} ج.م / شهر` : "مجانية"}</Text>
                <View style={styles.featuresList}>
                  {describeLimits(p.entitlements).map((line) => (
                    <View key={line} style={styles.featureRow}>
                      <Ionicons name="checkmark-circle" size={16} color={AppColors.primary} />
                      <Text style={styles.featureText}>{line}</Text>
                    </View>
                  ))}
                </View>
                <TouchableOpacity
                  style={[styles.planBtn, !canSelect && styles.planBtnCurrent]}
                  onPress={() => handleSelectPlan(p)}
                  disabled={isCurrent || subscribingId === planId}
                >
                  {subscribingId === planId ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={[styles.planBtnText, !canSelect && styles.planBtnCurrentText]}>
                      {isCurrent
                        ? "باقتك الحالية"
                        : FEATURES.subscriptionUpgrade
                          ? "اختيار الباقة"
                          : price > 0
                            ? "متاحة في الإصدار الكامل"
                            : "الباقة الافتراضية"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.backgroundLavender },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: AppColors.text },
  content: { padding: 18, paddingBottom: 40 },
  currentCard: {
    backgroundColor: AppColors.primary,
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
  },
  currentLabel: { color: AppColors.gold, fontSize: 12, fontWeight: "700", textAlign: "right" },
  currentPlanName: { color: "#fff", fontSize: 18, fontWeight: "900", textAlign: "right", marginTop: 4 },
  currentDetails: { color: AppColors.primaryLight, fontSize: 12, textAlign: "right", marginTop: 8 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: AppColors.text, textAlign: "right", marginBottom: 14 },
  plansWrap: { gap: 14 },
  demoNote: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: AppColors.primarySoft,
    borderRadius: 14,
    padding: 12,
    marginBottom: 18,
  },
  demoNoteText: { flex: 1, fontSize: 12.5, lineHeight: 19, color: "#54131E", textAlign: "right", fontWeight: "600" },
  emptyText: { fontSize: 13, color: AppColors.textMuted, textAlign: "center", marginTop: 20 },
  planCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  vipCard: { borderColor: AppColors.gold, backgroundColor: AppColors.background },
  planName: { fontSize: 16, fontWeight: "800", color: AppColors.text, textAlign: "right" },
  planPrice: { fontSize: 20, fontWeight: "900", color: AppColors.primary, textAlign: "right", marginTop: 4, marginBottom: 14 },
  featuresList: { gap: 8, marginBottom: 18 },
  featureRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  featureText: { fontSize: 12.5, color: AppColors.textMuted },
  planBtn: {
    backgroundColor: AppColors.primary,
    height: 46,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  planBtnText: { color: "#fff", fontSize: 13.5, fontWeight: "800" },
  planBtnCurrent: { backgroundColor: AppColors.surfaceSoft, borderWidth: 1, borderColor: AppColors.gold },
  planBtnCurrentText: { color: AppColors.primary },
});