import React, { useState, useEffect, useContext, useCallback } from "react";
import {

  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import useFocusRefresh from "../../hooks/useFocusRefresh";
import axiosInstance from "../../liv/axios";
import { AuthContext } from "../../context/AuthContext";

import { getArabicErrorMessage } from "../../utils/errorMessages";
import { DATE_LOCALE } from "../../utils/locale";
import BackButton from "../../components/shared/BackButton";
import { FEATURES, IS_DEMO } from "../../config/appMode";
import { AppColors } from "../../styles/colors";

// نصيب المرافق من سعر الجلسة:
// - الديمو: المرافق بياخد المبلغ كله كاش من العميل، ومفيش خصم (قرار آية 2026-12-02)
// - v1: السيرفر بياخد عمولة 20% (PLATFORM_FEE_DEFAULT_PERCENTAGE في الباك إند)
const STYLIST_SHARE = IS_DEMO ? 1 : 0.8;
export default function EarningsScreen({ navigation }) {
  const { user } = useContext(AuthContext);

  const [stats, setStats] = useState({
    totalEarnings: 0,
    escrowBalance: 0,
    availableBalance: 0,
  });

  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState("instapay");

  const [accountNumber, setAccountNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [iban, setIban] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);

  const showAlert = (title, msg, onOk) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${msg}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, msg, [{ text: "حسناً", onPress: onOk }]);
    }
  };

  const fetchPayoutAccount = async () => {
    // حساب استلام المستحقات موجود في v1 بس (في الديمو المرافق بياخد فلوسه كاش من العميل)
    if (!FEATURES.payouts) return;
    try {
      const res = await axiosInstance.get("/payouts/account");
      const acc = res?.data?.data || res?.data || {};

      if (acc.method) {
        if (acc.method === "vodafone_cash") setPayoutMethod("wallet");
        else if (acc.method === "bank_transfer") setPayoutMethod("bank");
        else setPayoutMethod("instapay");
      }
      if (acc.accountNumber) setAccountNumber(acc.accountNumber);
      if (acc.bankName) setBankName(acc.bankName);
      if (acc.beneficiaryName) setBeneficiaryName(acc.beneficiaryName);
      if (acc.iban) setIban(acc.iban);
    } catch (err) {}
  };

  const extractList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.data?.items)) return payload.data.items;
    if (Array.isArray(payload?.data?.bookings)) return payload.data.bookings;
    if (Array.isArray(payload?.bookings)) return payload.bookings;
    return [];
  };

  const fetchEarningsAndHistory = useCallback(async () => {
    try {
      const res = await axiosInstance.get("/bookings/stylist");
      const bookingsList = extractList(res?.data);

      let total = 0;
      let pending = 0;
      const calculatedTransactions = [];

    bookingsList.forEach((b) => {
        const raw = b.raw || b;
        const bookingPrice = Number(raw.totalPrice || raw.price || b.totalPrice || b.price || 0);
        const stylistShare = Math.round(bookingPrice * STYLIST_SHARE);

        const bookStatus = String(raw.status || b.status || "").trim().toLowerCase();
        const isClientConfirmed = Boolean(raw.clientConfirmedAt || b.clientConfirmedAt);
        const isStylistConfirmed = Boolean(raw.stylistConfirmedAt || b.stylistConfirmedAt);

        const isCompleted =
          bookStatus === "completed" ||
          Boolean(raw.completedAt || b.completedAt) ||
          (isClientConfirmed && isStylistConfirmed);

        const isCancelled = bookStatus === "cancelled";

        const isPending =
          !isCompleted &&
          !isCancelled &&
          (bookStatus === "confirmed" ||
            bookStatus === "in-progress" ||
            bookStatus === "paid" ||
            String(raw.paymentStatus || "").toUpperCase() === "PAID");

        const clientObj = raw.client || raw.clientId || raw.user || b.client || {};
        const clientName = clientObj.name || clientObj.userName || raw.clientName || "العميل";

        // تحديد حالة المعاملة والسجل
        let txStatus = "pending";
        let subtitle = "مبلغ مؤمّن قيد التنفيذ";

        if (isCompleted) {
          total += stylistShare;
          txStatus = "completed";
          subtitle = "جلسة مكتملة ومحررة";
        } else if (isPending) {
          pending += stylistShare;
          txStatus = "pending";
          subtitle = "جلسة جارية مؤمّنة بالوساطة";
        } else if (isCancelled) {
          txStatus = "cancelled";
          subtitle = raw.cancellationReason === "Stale session: zero attendance recorded"
            ? "أُلغيت لعدم تسجيل الحضور في الموعد"
            : "موعد ملغي ومسترد للعميل";
        }

        // إضافة المعاملة لسجل العمليات
        calculatedTransactions.push({
          id: raw._id || raw.id || b._id || b.id,
          title: clientName,
          subtitle: subtitle,
          amount: stylistShare,
          status: txStatus,
          date: raw.cancelledAt || raw.completedAt || raw.createdAt,
        });
      });

      setStats({
        totalEarnings: total,
        escrowBalance: pending,
        availableBalance: total,
      });

      setPayouts(calculatedTransactions);
    } catch (err) {
      console.log("Error loading earnings:", err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusRefresh(() => {
      fetchPayoutAccount();
      fetchEarningsAndHistory();
  }, [fetchEarningsAndHistory]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchEarningsAndHistory();
    fetchPayoutAccount();
  };

  const handleSavePayoutDetails = async () => {
    if (payoutMethod === "bank") {
      if (!bankName.trim() || !iban.trim()) {
        showAlert("تنبيه", "يرجى كتابة اسم البنك ورقم الآيبان (IBAN)");
        return;
      }
    } else {
      if (!accountNumber.trim()) {
        showAlert("تنبيه", "يرجى إدخال رقم المحفظة أو عنوان الدفع (IPA)");
        return;
      }
    }

    setSavingAccount(true);

    let backendMethod = "instapay";
    if (payoutMethod === "wallet") backendMethod = "vodafone_cash";
    if (payoutMethod === "bank") backendMethod = "bank_transfer";

    const payload = {
      method: backendMethod,
      accountNumber: payoutMethod === "bank" ? iban.trim().toUpperCase() : accountNumber.trim(),
      ...(backendMethod === "bank_transfer" && { bankName: bankName.trim() }),
    };

    try {
      await axiosInstance.patch("/payouts/account", payload);
      setModalVisible(false);
      showAlert("تم بنجاح ✔", "تم حفظ وتحديث بيانات استلام الأرباح بنجاح.");
    } catch (err) {
      const msg = getArabicErrorMessage(err, "تعذر حفظ البيانات في السيرفر حالياً");
      showAlert("خطأ", msg);
    } finally {
      setSavingAccount(false);
    }
  };

 const renderPayoutItem = ({ item }) => {
    const isCompleted = item.status === "completed";
    const isCancelled = item.status === "cancelled";

    const dateFormatted = item.date
      ? new Date(item.date).toLocaleDateString(DATE_LOCALE, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "جلسة حديثة";

    // تحديد ألوان الشارة
    let badgeBg = AppColors.surfaceSoft;
    let badgeColor = AppColors.warning;
    let badgeText = "معلقة بالوساطة";

    if (isCompleted) {
      badgeBg = AppColors.surfaceSoft;
      badgeColor = "#2D4436";
      badgeText = "أرباح محررة";
    } else if (isCancelled) {
      badgeBg = AppColors.primaryLight;
      badgeColor = "#8C4A50";
      badgeText = "موعد ملغي";
    }

    return (
      <View style={styles.txCard}>
        <View style={styles.txTop}>
          <View style={[styles.txBadge, { backgroundColor: badgeBg }]}>
            <View style={[styles.txBadgeDot, { backgroundColor: badgeColor }]} />
            <Text style={[styles.txBadgeText, { color: badgeColor }]}>
              {badgeText}
            </Text>
          </View>
          <Text
            style={[
              styles.txAmount,
              { color: isCancelled ? AppColors.textSubtle : isCompleted ? AppColors.primary : AppColors.warning },
            ]}
          >
            {isCancelled ? "" : "+"}{item.amount} <Text style={styles.txCurrency}>ج.م</Text>
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.txBottom}>
          <View style={{ alignItems: "flex-end", flex: 1 }}>
            <Text style={styles.txClientName}>{item.title}</Text>
            <Text style={styles.txService}>{item.subtitle}</Text>
          </View>
          <Text style={styles.txDate}>{dateFormatted}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* الرأس العلوي */}
      <View style={styles.header}>
        <BackButton onPress={() => navigation?.goBack()} />
        <Text style={styles.headerTitle}>أرباحي والمحفظة</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={AppColors.primary} />
        </View>
      ) : (
        <FlatList
          data={payouts}
          keyExtractor={(item, index) => item.id || String(index)}
          renderItem={renderPayoutItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
          }
          ListHeaderComponent={
            <View>
              {/* بطاقة الرصيد الملكية (Luxury Wallet Pass) */}
              <View style={styles.walletPass}>
                <View style={styles.passHeaderRow}>
                  <View style={styles.passChip}>
                    <Ionicons name={FEATURES.payouts ? "shield-checkmark" : "cash-outline"} size={14} color={AppColors.gold} />
                    <Text style={styles.passChipText}>{FEATURES.payouts ? "محفظة آمنة" : "الدفع نقداً عند المقابلة"}</Text>
                  </View>
                  <Text style={styles.passBrand}>Murafiq Pay</Text>
                </View>

                <View style={styles.passAmountBlock}>
                  <Text style={styles.passAmountLabel}>
                    {FEATURES.payouts ? "الرصيد المتاح للسحب الفوري" : "أرباحك من الجلسات المكتملة"}
                  </Text>
                  <View style={styles.passAmountRow}>
                    <Text style={styles.passCurrency}>ج.م</Text>
                    <Text style={styles.passAmountNumber}>{stats.availableBalance}</Text>
                  </View>
                </View>

                {/* إعداد حساب استلام المستحقات: v1 بس */}
                {FEATURES.payouts ? (
                  <TouchableOpacity
                    style={styles.passActionBtn}
                    activeOpacity={0.85}
                    onPress={() => navigation.navigate("PayoutSettings")}
                  >
                    <Ionicons name="card-outline" size={17} color={AppColors.text} />
                    <Text style={styles.passActionText}>إعداد وسيلة استلام المستحقات</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* بطاقات الإحصائيات المختصرة */}
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <View style={styles.statIconWrap}>
                    <Ionicons name="hourglass-outline" size={17} color={AppColors.warning} />
                  </View>
                  <Text style={styles.statValue}>{stats.escrowBalance} ج.م</Text>
                  <Text style={styles.statLabel}>
                    {FEATURES.payouts ? "معلق بالوساطة (Escrow)" : "جلسات لم تكتمل بعد"}
                  </Text>
                </View>

                <View style={styles.statBox}>
                  <View style={styles.statIconWrap}>
                    <Ionicons name="trending-up-outline" size={17} color={AppColors.primary} />
                  </View>
                  <Text style={styles.statValue}>{stats.totalEarnings} ج.م</Text>
                  <Text style={styles.statLabel}>إجمالي الأرباح المحققة</Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>سجل التحويلات وحصص الجلسات</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="receipt-outline" size={26} color={AppColors.primary} />
              </View>
              <Text style={styles.emptyTitle}>لا توجد معاملات مسجلة بعد</Text>
              <Text style={styles.emptySub}>
                ستظهر حصتك المالية من الجلسات هنا فور تأكيد العملاء وإتمام المواعيد.
              </Text>
            </View>
          }
        />
      )}

      {/* نافذة تحديد وسيلة استلام الأرباح */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalIndicator} />
            <Text style={styles.modalTitle}>إعدادات استلام المستحقات</Text>
            <Text style={styles.modalSubtitle}>حدد القناة المفضلة لتحويل أرباحك وجلساتك عليها</Text>

            <View style={styles.modalTabs}>
              <TouchableOpacity
                style={[styles.modalTab, payoutMethod === "instapay" && styles.modalTabActive]}
                onPress={() => setPayoutMethod("instapay")}
                activeOpacity={0.8}
              >
                <Text style={[styles.modalTabText, payoutMethod === "instapay" && styles.modalTabTextActive]}>
                  إنستاباي
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalTab, payoutMethod === "wallet" && styles.modalTabActive]}
                onPress={() => setPayoutMethod("wallet")}
                activeOpacity={0.8}
              >
                <Text style={[styles.modalTabText, payoutMethod === "wallet" && styles.modalTabTextActive]}>
                  محفظة كاش
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalTab, payoutMethod === "bank" && styles.modalTabActive]}
                onPress={() => setPayoutMethod("bank")}
                activeOpacity={0.8}
              >
                <Text style={[styles.modalTabText, payoutMethod === "bank" && styles.modalTabTextActive]}>
                  تحويل بنكي
                </Text>
              </TouchableOpacity>
            </View>

            {payoutMethod !== "bank" ? (
              <TextInput
                style={styles.modalInput}
                placeholder={
                  payoutMethod === "instapay"
                    ? "عنوان الدفع IPA أو رقم الهاتف المسجل بإنستاباي"
                    : "رقم المحفظة (فودافون كاش، أورنج...)"
                }
                placeholderTextColor={AppColors.placeholder}
                value={accountNumber}
                onChangeText={setAccountNumber}
                textAlign="right"
              />
            ) : (
              <View style={{ width: "100%", gap: 10, marginBottom: 12 }}>
                <TextInput
                  style={styles.modalInput}
                  placeholder="اسم البنك (مثال: البنك الأهلي، CIB...)"
                  placeholderTextColor={AppColors.placeholder}
                  value={bankName}
                  onChangeText={setBankName}
                  textAlign="right"
                />
                <TextInput
                  style={styles.modalInput}
                  placeholder="اسم المستفيد الرباعي المسجل بالبنك"
                  placeholderTextColor={AppColors.placeholder}
                  value={beneficiaryName}
                  onChangeText={setBeneficiaryName}
                  textAlign="right"
                />
                <TextInput
                  style={[styles.modalInput, { textTransform: "uppercase" }]}
                  placeholder="رقم الآيبان (IBAN) يبدأ بـ EG..."
                  placeholderTextColor={AppColors.placeholder}
                  value={iban}
                  onChangeText={setIban}
                  textAlign="right"
                  autoCapitalize="characters"
                />
              </View>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalSaveBtn, savingAccount && styles.btnDisabled]}
                onPress={handleSavePayoutDetails}
                disabled={savingAccount}
                activeOpacity={0.85}
              >
                {savingAccount ? (
                  <ActivityIndicator color={AppColors.white} size="small" />
                ) : (
                  <Text style={styles.modalSaveText}>تأكيد وحفظ البيانات</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={savingAccount}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCancelText}>إلغاء</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },

  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 16,
    backgroundColor: AppColors.white,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: AppColors.text },
  listContent: { padding: 18, paddingBottom: 40 },

  /* بطاقة الرصيد الفاخرة */
  walletPass: {
    backgroundColor: AppColors.primary,
    borderRadius: 24,
    padding: 22,
    marginBottom: 20,
    elevation: 4,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  passHeaderRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  passBrand: {
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontSize: 16,
    fontWeight: "800",
    color: AppColors.gold,
    letterSpacing: 0.8,
  },
  passChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 5,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  passChipText: {
    color: AppColors.white,
    fontSize: 11,
    fontWeight: "700",
  },
  passAmountBlock: {
    alignItems: "flex-end",
    marginBottom: 22,
  },
  passAmountLabel: {
    color: AppColors.gold,
    fontSize: 12.5,
    fontWeight: "600",
    marginBottom: 6,
  },
  passAmountRow: {
    flexDirection: "row-reverse",
    alignItems: "baseline",
    gap: 8,
  },
  passAmountNumber: {
    fontSize: 38,
    fontWeight: "900",
    color: AppColors.white,
    letterSpacing: -0.5,
  },
  passCurrency: {
    fontSize: 16,
    fontWeight: "700",
    color: AppColors.gold,
  },
  passActionBtn: {
    backgroundColor: AppColors.gold,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  passActionText: {
    color: AppColors.text,
    fontSize: 13,
    fontWeight: "800",
  },

  /* بطاقات الإحصائيات */
  statsRow: {
    flexDirection: "row-reverse",
    gap: 12,
    marginBottom: 24,
  },
  statBox: {
    flex: 1,
    backgroundColor: AppColors.white,
    borderRadius: 18,
    padding: 14,
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: AppColors.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    gap: 4,
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AppColors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  statValue: {
    fontSize: 16,
    fontWeight: "800",
    color: AppColors.text,
  },
  statLabel: {
    fontSize: 11,
    color: AppColors.textMuted,
    fontWeight: "600",
    textAlign: "center",
  },

  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: AppColors.text,
    textAlign: "right",
    marginBottom: 12,
  },

  /* كروت المعاملات */
  txCard: {
    backgroundColor: AppColors.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
  },
  txTop: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  txAmount: {
    fontSize: 16,
    fontWeight: "900",
  },
  txCurrency: {
    fontSize: 12,
    fontWeight: "600",
  },
  txBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 6,
  },
  txBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  txBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: AppColors.surfaceSoft,
    marginVertical: 10,
  },
  txBottom: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  txClientName: {
    fontSize: 14,
    fontWeight: "800",
    color: AppColors.text,
    marginBottom: 2,
  },
  txService: {
    fontSize: 11.5,
    color: AppColors.textMuted,
  },
  txDate: {
    fontSize: 11,
    color: AppColors.textSubtle,
  },

  emptyCard: {
    alignItems: "center",
    paddingVertical: 36,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    gap: 6,
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: AppColors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: AppColors.text,
  },
  emptySub: {
    fontSize: 12,
    color: AppColors.textSubtle,
    textAlign: "center",
    lineHeight: 18,
  },

  /* المودال */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(31, 26, 27, 0.55)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 34 : 24,
    alignItems: "center",
  },
  modalIndicator: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: AppColors.border,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: AppColors.text,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 12.5,
    color: AppColors.textMuted,
    marginBottom: 18,
    textAlign: "center",
  },
  modalTabs: {
    flexDirection: "row-reverse",
    gap: 8,
    marginBottom: 16,
    width: "100%",
  },
  modalTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    backgroundColor: AppColors.background,
    alignItems: "center",
  },
  modalTabActive: {
    borderColor: AppColors.primary,
    backgroundColor: AppColors.surfaceSoft,
  },
  modalTabText: {
    fontSize: 12,
    fontWeight: "600",
    color: AppColors.textMuted,
  },
  modalTabTextActive: {
    color: AppColors.primary,
    fontWeight: "800",
  },
  modalInput: {
    width: "100%",
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13.5,
    color: AppColors.text,
    outlineWidth: 0,
  },
  modalActions: {
    width: "100%",
    gap: 8,
    marginTop: 14,
  },
  modalSaveBtn: {
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    elevation: 3,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  modalSaveText: {
    color: AppColors.white,
    fontWeight: "800",
    fontSize: 14.5,
  },
  modalCancelBtn: {
    alignItems: "center",
    paddingVertical: 10,
  },
  modalCancelText: {
    color: AppColors.textSubtle,
    fontWeight: "600",
    fontSize: 13,
  },
  btnDisabled: {
    opacity: 0.65,
  },
});