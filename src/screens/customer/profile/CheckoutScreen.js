import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,

  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import Ionicons from "@expo/vector-icons/Ionicons";

import client from "../../../api/users";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import BackButton from "../../../components/shared/BackButton";
import { AppColors } from "../../../styles/colors";
export default function CheckoutScreen({ navigation, route }) {
  const { booking, bookingId: paramBookingId } = route.params || {};
  const bookingId = paramBookingId || booking?._id || booking?.id;

  // الحسابات المالية
  const basePrice = Number(booking?.price || booking?.totalAmount || booking?.totalPrice || 350);
  const [couponCode, setCouponCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponApplied, setCouponApplied] = useState(false);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);

  // طريقة الدفع المختارة: الافتراضي كاش / تجريبي للنسخة الحالية
  const [paymentMethod, setPaymentMethod] = useState("cash"); 

  // كوبونات العميل المتاحة من السيرفر
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);

  const finalTotal = Math.max(0, basePrice - discountAmount);

  // 1. جلب الكوبونات الممنوحة للمستخدم: GET /coupons/mine
  useEffect(() => {
    const fetchUserCoupons = async () => {
      try {
        setLoadingCoupons(true);
        const res = await client.get("/coupons/mine");
        const list =
          res?.data?.coupons ||
          res?.data?.items ||
          (Array.isArray(res?.data) ? res.data : []) ||
          [];
        setAvailableCoupons(list);
      } catch (err) {
        console.log("Error fetching my coupons:", err?.response?.data || err.message);
      } finally {
        setLoadingCoupons(false);
      }
    };

    fetchUserCoupons();
  }, []);

  // 2. فحص وتطبيق الكوبون: POST /coupons/validate
  const handleApplyCoupon = async (codeToApply) => {
    const code = (codeToApply || couponCode).trim();
    if (!code) {
      Alert.alert("تنبيه", "يرجى إدخال أو اختيار كود الخصم أولاً.");
      return;
    }

    try {
      setValidatingCoupon(true);
      const res = await client.post("/coupons/validate", {
        code,
        bookingId,
      });

      const discount =
        res?.data?.discountAmount ||
        res?.data?.discount ||
        res?.data?.data?.discountAmount ||
        50;

      setCouponCode(code);
      setDiscountAmount(Number(discount));
      setCouponApplied(true);
      Alert.alert("تم تطبيق الخصم! 🎉", `تم تطبيق خصم بقيمة ${discount} ج.م على جلستك.`);
    } catch (err) {
      Alert.alert(
        "كود غير صالح",
        getArabicErrorMessage(err, "كود الخصم غير متاح أو انتهت صلاحيته.")
      );
    } finally {
      setValidatingCoupon(false);
    }
  };

  // 3. معالجة التأكيد والدفع (شرط الكاش والتجريبي)
  const handlePayAndConfirm = async () => {
    if (!bookingId) {
      Alert.alert("خطأ", "تعذر تحديد معرّف الحجز.");
      return;
    }

    try {
      setPaymentLoading(true);

      // ========================================================
      // فحص نوع الدفع (كاش / تجريبي vs Paymob)
      // ========================================================
      const isCashOrDemo = paymentMethod === "cash" || paymentMethod === "demo";

      if (isCashOrDemo) {
        // وضع الدفع عند اللقاء أو النسخة التجريبية:
        // ننتقل مباشرة لشاشة تفاصيل الحجز مع توفير كود التحقق OTP
        Alert.alert(
          "تم تأكيد الحجز بنجاح! 🎉",
          "تم اختيار الدفع نقداً عند بدء الجلسة. ستجد كود التأكيد (OTP) في تفاصيل الحجز لمشاركته مع المرافق.",
          [
            {
              text: "عرض تفاصيل الحجز",
              onPress: () => {
                navigation.replace("BookingDetails", {
                  bookingId,
                  paymentMethod: "cash",
                });
              },
            },
          ]
        );
        return;
      }

      // ========================================================
      // مسار الدفع الإلكتروني عبر بوابة Paymob
      // ========================================================
      const res = await client.post(`/payments/${bookingId}/initialize`, {
        couponCode: couponApplied ? couponCode.trim() : undefined,
      });

      const paymobUrl =
        res?.data?.paymobUrl ||
        res?.data?.data?.paymobUrl ||
        res?.data?.paymentUrl ||
        res?.data?.data?.paymentUrl;

      if (paymobUrl) {
        try {
          await WebBrowser.openBrowserAsync(paymobUrl);
        } catch {
          await Linking.openURL(paymobUrl);
        }

        Alert.alert(
          "تأكيد الدفع",
          "بعد إتمام الدفع بنجاح عبر Paymob، اضغط على متابعة للانتقال لجدول مواعيدك.",
          [
            {
              text: "الانتقال للبلانر",
              onPress: () => {
                try {
                  navigation.navigate("PlannerStack");
                } catch {
                  navigation.navigate("Planner");
                }
              },
            },
          ]
        );
      } else {
        Alert.alert(
          "تم تأكيد الحجز! 🎉",
          "تم تسجيل الموعد بنجاح وهو متاح الآن في جدول مواعيدك.",
          [
            {
              text: "عرض في البلانر",
              onPress: () => {
                try {
                  navigation.navigate("PlannerStack");
                } catch {
                  navigation.navigate("Planner");
                }
              },
            },
          ]
        );
      }
    } catch (err) {
      console.log("Payment Error:", err?.response?.data || err.message);
      Alert.alert(
        "تعذر إتمام العملية",
        getArabicErrorMessage(err, "حدث خطأ أثناء معالجة الطلب، برجاء المحاولة لاحقاً.")
      );
    } finally {
      setPaymentLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>تأكيد الحجز والدفع</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ملخص الجلسة */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>ملخص الجلسة</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>الخدمة:</Text>
            <Text style={styles.infoValue}>
              {booking?.serviceTitle || booking?.title || "جلسة مرافقة وتنسيق أزياء"}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>المرافق:</Text>
            <Text style={styles.infoValue}>
              {booking?.stylist?.name || booking?.stylistName || "Laya"}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>الموعد:</Text>
            <Text style={styles.infoValue}>{booking?.time || "اليوم - موعد مقترح"}</Text>
          </View>
        </View>

        {/* تحديد طريقة الدفع */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>طريقة الدفع</Text>
          <View style={styles.paymentMethodsRow}>
            <TouchableOpacity
              style={[
                styles.methodOption,
                paymentMethod === "cash" && styles.methodOptionActive,
              ]}
              onPress={() => setPaymentMethod("cash")}
            >
              <Ionicons
                name="cash-outline"
                size={20}
                color={paymentMethod === "cash" ? AppColors.rose : AppColors.gray500}
              />
              <Text
                style={[
                  styles.methodOptionText,
                  paymentMethod === "cash" && styles.methodOptionTextActive,
                ]}
              >
                الدفع نقداً (كاش / تجريبي)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.methodOption,
                paymentMethod === "online" && styles.methodOptionActive,
              ]}
              onPress={() => setPaymentMethod("online")}
            >
              <Ionicons
                name="card-outline"
                size={20}
                color={paymentMethod === "online" ? AppColors.rose : AppColors.gray500}
              />
              <Text
                style={[
                  styles.methodOptionText,
                  paymentMethod === "online" && styles.methodOptionTextActive,
                ]}
              >
                بطاقة بنكية (Paymob)
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* قسم الكوبونات المتاحة */}
        {availableCoupons.length > 0 && !couponApplied && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>كوبونات متاحة لك 🎁</Text>
            <View style={styles.availableCouponsWrap}>
              {availableCoupons.map((c, index) => {
                const code = c.code || c;
                return (
                  <TouchableOpacity
                    key={index}
                    style={styles.couponChip}
                    onPress={() => handleApplyCoupon(code)}
                    disabled={validatingCoupon}
                  >
                    <Ionicons name="pricetag-outline" size={13} color={AppColors.rose} />
                    <Text style={styles.couponChipText}>{code}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* إدخال كود الخصم يدوياً */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>كود الخصم</Text>
          <View style={styles.couponRow}>
            <TouchableOpacity
              style={[styles.applyCouponBtn, couponApplied && styles.couponAppliedBtn]}
              onPress={() => handleApplyCoupon()}
              disabled={validatingCoupon || couponApplied}
            >
              {validatingCoupon ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.applyCouponText}>
                  {couponApplied ? "تم التطبيق" : "تطبيق"}
                </Text>
              )}
            </TouchableOpacity>

            <TextInput
              placeholder="أدخل كود الخصم إن وجد"
              placeholderTextColor={AppColors.placeholder}
              style={styles.couponInput}
              value={couponCode}
              onChangeText={setCouponCode}
              editable={!couponApplied}
              autoCapitalize="characters"
            />
          </View>
        </View>

        {/* تفاصيل الفاتورة */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>تفاصيل الفاتورة</Text>
          <View style={styles.billRow}>
            <Text style={styles.billVal}>{basePrice} ج.م</Text>
            <Text style={styles.billLabel}>سعر الجلسة الأساسي</Text>
          </View>

          {couponApplied && (
            <View style={styles.billRow}>
              <Text style={[styles.billVal, { color: "#166534" }]}>
                - {discountAmount} ج.م
              </Text>
              <Text style={[styles.billLabel, { color: "#166534" }]}>قيمة الخصم</Text>
            </View>
          )}

          <View style={styles.divider} />

          <View style={styles.billRow}>
            <Text style={styles.totalVal}>{finalTotal} ج.م</Text>
            <Text style={styles.totalLabel}>المبلغ الإجمالي</Text>
          </View>
        </View>
      </ScrollView>

      {/* زر الدفع وتأكيد الحجز */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.payBtn}
          activeOpacity={0.85}
          disabled={paymentLoading}
          onPress={handlePayAndConfirm}
        >
          {paymentLoading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Ionicons
                name={paymentMethod === "cash" ? "checkmark-circle-outline" : "lock-closed-outline"}
                size={18}
                color="#fff"
              />
              <Text style={styles.payBtnText}>
                {paymentMethod === "cash"
                  ? `تأكيد الحجز نقداً (${finalTotal} ج.م)`
                  : `دفع إلكتروني ${finalTotal} ج.م`}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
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
    paddingTop: Platform.OS === "android" ? 34 : 14,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: AppColors.borderMauve,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: AppColors.textPlum },
  scrollContent: { padding: 16, paddingBottom: 100 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: AppColors.textPlum,
    textAlign: "right",
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  infoLabel: { fontSize: 13, color: AppColors.gray500, fontWeight: "600" },
  infoValue: { fontSize: 13, fontWeight: "700", color: AppColors.text },
  paymentMethodsRow: {
    gap: 10,
  },
  methodOption: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: AppColors.borderMauve,
    backgroundColor: AppColors.backgroundLavender,
  },
  methodOptionActive: {
    borderColor: AppColors.rose,
    backgroundColor: AppColors.primaryLight,
  },
  methodOptionText: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.textMuted,
  },
  methodOptionTextActive: {
    color: AppColors.rose,
    fontWeight: "800",
  },
  availableCouponsWrap: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
  },
  couponChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: AppColors.primaryLight,
    borderWidth: 1,
    borderColor: "#FCE7F3",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  couponChipText: { fontSize: 12, fontWeight: "800", color: AppColors.rose },
  couponRow: { flexDirection: "row-reverse", gap: 10, alignItems: "center" },
  couponInput: {
    flex: 1,
    height: 44,
    backgroundColor: AppColors.backgroundLavender,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
    paddingHorizontal: 12,
    textAlign: "right",
    fontSize: 13,
    color: AppColors.text,
  },
  applyCouponBtn: {
    backgroundColor: AppColors.rose,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  couponAppliedBtn: { backgroundColor: "#166534" },
  applyCouponText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  billRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  billLabel: { fontSize: 13, color: AppColors.gray500 },
  billVal: { fontSize: 13, fontWeight: "700", color: AppColors.text },
  divider: { height: 1, backgroundColor: AppColors.gray100, marginVertical: 10 },
  totalLabel: { fontSize: 15, fontWeight: "800", color: AppColors.textPlum },
  totalVal: { fontSize: 17, fontWeight: "900", color: AppColors.rose },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 28 : 16,
    borderTopWidth: 1,
    borderTopColor: AppColors.borderMauve,
  },
  payBtn: {
    backgroundColor: AppColors.rose,
    height: 50,
    borderRadius: 14,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  payBtnText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});