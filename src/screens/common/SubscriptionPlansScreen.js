import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import axiosInstance from "../../liv/axios";

import { getArabicErrorMessage } from "../../utils/errorMessages";
// قراءة مرحلة التطبيق (V1 أو V2)
const APP_STAGE = process.env.EXPO_PUBLIC_APP_STAGE || "V1";

export default function SubscriptionPlansScreen({ navigation }) {
  const [plans, setPlans] = useState([]);
  const [mySubscription, setMySubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subscribingId, setSubscribingId] = useState(null);

  const showAlert = (title, msg) => {
    if (Platform.OS === "web") window.alert(`${title}\n${msg}`);
    else Alert.alert(title, msg);
  };

  useEffect(() => {
    const fetchPlansAndSub = async () => {
      try {
        const [plansRes, subRes] = await Promise.allSettled([
          axiosInstance.get("/subscriptions/plans"),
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
  }, []);

  const handleSelectPlan = async (plan) => {
    if (APP_STAGE === "V1") {
      showAlert(
        "نسخة الديمو (V1)",
        "أنتِ حالياً على الباقة التجريبية المفتوحة بالكامل. ستتوفر بوابات الدفع الإلكتروني والترقية في الإصدار الثاني (V2)."
      );
      return;
    }

    // تدفق V2: بوابة الدفع عبر Paymob
    try {
      setSubscribingId(plan._id || plan.id);
      const res = await axiosInstance.post("/subscriptions/checkout", {
        planId: plan._id || plan.id,
      });
      const checkoutUrl = res?.data?.data?.paymentUrl || res?.data?.paymentUrl;
      if (checkoutUrl) {
        navigation.navigate("PaymentWebView", { url: checkoutUrl });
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
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={22} color="#1F1A1B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>باقات الاشتراك والعضوية</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* بطاقة الاشتراك الحالي */}
        <View style={styles.currentCard}>
          <Text style={styles.currentLabel}>باقتك الحالية</Text>
          <Text style={styles.currentPlanName}>
            {mySubscription?.plan?.name || mySubscription?.planName || "الباقة الأساسية (مجانية)"}
          </Text>
          <Text style={styles.currentDetails}>
            متاح: {mySubscription?.entitlements?.maxActiveRequests || 3} طلبات نشطة • دعم مباشر
          </Text>
        </View>

        <Text style={styles.sectionTitle}>اختر الباقة المناسبة لاحتياجاتك</Text>

        {loading ? (
          <ActivityIndicator color="#7C313D" style={{ marginTop: 30 }} />
        ) : plans.length === 0 ? (
          /* عرض خطط افتراضية إذا كانت قاعدة البيانات فارغة في الديمو */
          <View style={styles.plansWrap}>
            {[
              {
                id: "free",
                name: "الباقة المجانية (Free)",
                price: "0 ج.م",
                features: ["نشر حتى 3 طلبات مرافقة", "محادثات مباشرة غير محدودة", "دفع كاش عند المقابلة"],
                isCurrent: true,
              },
              {
                id: "pro",
                name: "الباقة المميزة (VIP)",
                price: "199 ج.م / شهر",
                features: ["طلبات مرافقة مفتوحة", "أولوية ظهور لخبراء المظهر", "تنسيق إطلالات الذكاء الاصطناعي"],
                isCurrent: false,
              },
            ].map((p) => (
              <View key={p.id} style={[styles.planCard, p.id === "pro" && styles.vipCard]}>
                <Text style={styles.planName}>{p.name}</Text>
                <Text style={styles.planPrice}>{p.price}</Text>

                <View style={styles.featuresList}>
                  {p.features.map((f, i) => (
                    <View key={i} style={styles.featureRow}>
                      <Ionicons name="checkmark-circle" size={16} color="#7C313D" />
                      <Text style={styles.featureText}>{f}</Text>
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  style={[styles.planBtn, p.isCurrent && styles.planBtnCurrent]}
                  onPress={() => handleSelectPlan(p)}
                >
                  <Text style={[styles.planBtnText, p.isCurrent && styles.planBtnCurrentText]}>
                    {p.isCurrent ? "باقتك الحالية" : "ترقية الآن"}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : (
          plans.map((p) => (
            <View key={p._id || p.id} style={styles.planCard}>
              <Text style={styles.planName}>{p.name}</Text>
              <Text style={styles.planPrice}>{p.price} ج.م / شهر</Text>
              <TouchableOpacity
                style={styles.planBtn}
                onPress={() => handleSelectPlan(p)}
                disabled={subscribingId === (p._id || p.id)}
              >
                {subscribingId === (p._id || p.id) ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.planBtnText}>اختيار الباقة</Text>
                )}
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8FC" },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#ECE5DE",
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: "#1F1A1B" },
  content: { padding: 18, paddingBottom: 40 },
  currentCard: {
    backgroundColor: "#7C313D",
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
  },
  currentLabel: { color: "#DFCEB4", fontSize: 12, fontWeight: "700", textAlign: "right" },
  currentPlanName: { color: "#fff", fontSize: 18, fontWeight: "900", textAlign: "right", marginTop: 4 },
  currentDetails: { color: "#FAF3F5", fontSize: 12, textAlign: "right", marginTop: 8 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#1F1A1B", textAlign: "right", marginBottom: 14 },
  plansWrap: { gap: 14 },
  planCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
  },
  vipCard: { borderColor: "#DFCEB4", backgroundColor: "#FCFAF7" },
  planName: { fontSize: 16, fontWeight: "800", color: "#1F1A1B", textAlign: "right" },
  planPrice: { fontSize: 20, fontWeight: "900", color: "#7C313D", textAlign: "right", marginTop: 4, marginBottom: 14 },
  featuresList: { gap: 8, marginBottom: 18 },
  featureRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  featureText: { fontSize: 12.5, color: "#6B6264" },
  planBtn: {
    backgroundColor: "#7C313D",
    height: 46,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  planBtnText: { color: "#fff", fontSize: 13.5, fontWeight: "800" },
  planBtnCurrent: { backgroundColor: "#FAF7F4", borderWidth: 1, borderColor: "#DFCEB4" },
  planBtnCurrentText: { color: "#7C313D" },
});