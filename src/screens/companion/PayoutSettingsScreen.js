import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import axiosInstance from "../../liv/axios";
import { getArabicErrorMessage } from "../../utils/errorMessages";
import BackButton from "../../components/shared/BackButton";
import { AppColors } from "../../styles/colors";
import { useAppAlert } from "../../context/AlertContext"; // ربط نظام التنبيهات الموحد

export default function PayoutSettingsScreen({ navigation }) {
  const { showAlert } = useAppAlert(); // استخدام الـ Alert الموحد

  // طريقة الاستلام: instapay | wallet | bank
  const [method, setMethod] = useState("instapay");

  // حقول الإدخال
  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [instapayAddress, setInstapayAddress] = useState("");
  const [walletPhone, setWalletPhone] = useState("");
  const [walletProvider, setWalletProvider] = useState("فودافون كاش");
  const [bankName, setBankName] = useState("");
  const [iban, setIban] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  // جلب البيانات المحفوظة مسبقاً
  useEffect(() => {
    const fetchExistingData = async () => {
      try {
        const res = await axiosInstance.get("/stylists/profile/me");
        const profile = res?.data?.data || res?.data || {};
        const payout = profile?.payoutAccount || {};

        if (payout.method) setMethod(payout.method);
        if (payout.beneficiaryName) setBeneficiaryName(payout.beneficiaryName);
        if (payout.instapayAddress) setInstapayAddress(payout.instapayAddress);
        if (payout.walletPhone) setWalletPhone(payout.walletPhone);
        if (payout.walletProvider) setWalletProvider(payout.walletProvider);
        if (payout.bankName) setBankName(payout.bankName);
        if (payout.iban) setIban(payout.iban);
      } catch (err) {
        console.log("Error loading payout settings:", err?.response?.data || err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchExistingData();
  }, []);

  // حفظ وتحديث البيانات
  const handleSave = async () => {
    if (method === "instapay" && !instapayAddress.trim()) {
      showAlert({
        title: "تنبيه",
        message: "يرجى إدخال عنوان الدفع اللحظي (IPA) أو رقم هاتف إنستاباي.",
        type: "warning"
      });
      return;
    }
    if (method === "wallet" && !walletPhone.trim()) {
      showAlert({
        title: "تنبيه",
        message: "يرجى إدخال رقم المحفظة الإلكترونية.",
        type: "warning"
      });
      return;
    }
    if (method === "bank") {
      if (!bankName.trim() || !beneficiaryName.trim() || !iban.trim()) {
        showAlert({
          title: "تنبيه",
          message: "يرجى إكمال جميع بيانات الحساب البنكي والآيبان (IBAN).",
          type: "warning"
        });
        return;
      }
    }

    setSaving(true);
    try {
      await axiosInstance.put("/stylists/profile", {
        payoutAccount: {
          method,
          beneficiaryName: beneficiaryName.trim(),
          instapayAddress: method === "instapay" ? instapayAddress.trim() : undefined,
          walletPhone: method === "wallet" ? walletPhone.trim() : undefined,
          walletProvider: method === "wallet" ? walletProvider : undefined,
          bankName: method === "bank" ? bankName.trim() : undefined,
          iban: method === "bank" ? iban.trim().toUpperCase() : undefined,
        },
      });

      showAlert({
        title: "تم الحفظ بنجاح ✔",
        message: "تم تحديث بيانات استلام الأرباح بنجاح، وسيتم إيداع مستحقاتك عليها دورياً.",
        type: "success",
        onConfirm: () => navigation?.goBack()
      });
    } catch (err) {
      const msg = getArabicErrorMessage(err, "تعذر حفظ البيانات حالياً، يرجى المحاولة لاحقاً.");
      showAlert({
        title: "خطأ",
        message: msg,
        type: "error"
      });
    } finally {
      setSaving(false);
    }
  };

  const getInputStyle = (fieldName) => [
    styles.input,
    focusedField === fieldName && styles.inputFocused,
  ];

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.centerContainer]}>
        <ActivityIndicator size="large" color={AppColors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* الرأس العلوي */}
      <View style={styles.header}>
        <BackButton onPress={() => navigation?.goBack()} />
        <Text style={styles.headerTitle}>بيانات استلام الأرباح</Text>
        <View style={{ width: 38 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* بانر توضيحي موثوق */}
          <View style={styles.infoBanner}>
            <View style={styles.infoIconWrap}>
              <Ionicons name="shield-checkmark" size={18} color={AppColors.primary} />
            </View>
            <Text style={styles.infoText}>
              تُحوّل أرباح الجلسات المكتملة إلى حسابك المعتمد تلقائياً فور انتهاء الجلسة وتأكيد العميل.
            </Text>
          </View>

          <Text style={styles.sectionLabel}>وسيلة التحويل المعتمدة</Text>

          {/* تبويبات اختيار وسيلة السحب */}
          <View style={styles.tabsRow}>
            <TouchableOpacity
              style={[styles.tabBtn, method === "instapay" && styles.tabBtnActive]}
              onPress={() => setMethod("instapay")}
              activeOpacity={0.8}
            >
              <Ionicons
                name="flash-outline"
                size={17}
                color={method === "instapay" ? AppColors.primary : AppColors.textSubtle}
              />
              <Text style={[styles.tabText, method === "instapay" && styles.tabTextActive]}>
                إنستاباي
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, method === "wallet" && styles.tabBtnActive]}
              onPress={() => setMethod("wallet")}
              activeOpacity={0.8}
            >
              <Ionicons
                name="phone-portrait-outline"
                size={17}
                color={method === "wallet" ? AppColors.primary : AppColors.textSubtle}
              />
              <Text style={[styles.tabText, method === "wallet" && styles.tabTextActive]}>
                محفظة كاش
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, method === "bank" && styles.tabBtnActive]}
              onPress={() => setMethod("bank")}
              activeOpacity={0.8}
            >
              <Ionicons
                name="business-outline"
                size={17}
                color={method === "bank" ? AppColors.primary : AppColors.textSubtle}
              />
              <Text style={[styles.tabText, method === "bank" && styles.tabTextActive]}>
                تحويل بنكي
              </Text>
            </TouchableOpacity>
          </View>

          {/* نموذج إنستاباي */}
          {method === "instapay" && (
            <View style={styles.formContainer}>
              <Text style={styles.inputLabel}>عنوان الدفع اللحظي (IPA) أو رقم الهاتف</Text>
              <TextInput
                style={getInputStyle("instapayAddress")}
                placeholder="مثال: username@instapay أو 010xxxxxxxx"
                placeholderTextColor={AppColors.placeholder}
                value={instapayAddress}
                onChangeText={setInstapayAddress}
                onFocus={() => setFocusedField("instapayAddress")}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
                autoCapitalize="none"
              />

              <Text style={styles.inputLabel}>اسم صاحب الحساب بالكامل</Text>
              <TextInput
                style={getInputStyle("beneficiaryName")}
                placeholder="الاسم الرباعي كما يظهر في البنك"
                placeholderTextColor={AppColors.placeholder}
                value={beneficiaryName}
                onChangeText={setBeneficiaryName}
                onFocus={() => setFocusedField("beneficiaryName")}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
              />
            </View>
          )}

          {/* نموذج المحفظة الإلكترونية */}
          {method === "wallet" && (
            <View style={styles.formContainer}>
              <Text style={styles.inputLabel}>رقم المحفظة الإلكترونية</Text>
              <TextInput
                style={getInputStyle("walletPhone")}
                placeholder="010xxxxxxxx"
                placeholderTextColor={AppColors.placeholder}
                value={walletPhone}
                onChangeText={setWalletPhone}
                onFocus={() => setFocusedField("walletPhone")}
                onBlur={() => setFocusedField(null)}
                keyboardType="phone-pad"
                textAlign="right"
              />

              <Text style={styles.inputLabel}>شبكة المحفظة</Text>
              <View style={styles.providerRow}>
                {["فودافون كاش", "أورنج كاش", "اتصالات كاش", "WE Pay"].map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.providerChip,
                      walletProvider === p && styles.providerChipActive,
                    ]}
                    onPress={() => setWalletProvider(p)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.providerChipText,
                        walletProvider === p && styles.providerChipTextActive,
                      ]}
                    >
                      {p}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>اسم صاحب المحفظة</Text>
              <TextInput
                style={getInputStyle("walletBeneficiary")}
                placeholder="الاسم المسجل به الخط"
                placeholderTextColor={AppColors.placeholder}
                value={beneficiaryName}
                onChangeText={setBeneficiaryName}
                onFocus={() => setFocusedField("walletBeneficiary")}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
              />
            </View>
          )}

          {/* نموذج الحساب البنكي */}
          {method === "bank" && (
            <View style={styles.formContainer}>
              <Text style={styles.inputLabel}>اسم البنك</Text>
              <TextInput
                style={getInputStyle("bankName")}
                placeholder="مثال: البنك الأهلي المصري، CIB..."
                placeholderTextColor={AppColors.placeholder}
                value={bankName}
                onChangeText={setBankName}
                onFocus={() => setFocusedField("bankName")}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
              />

              <Text style={styles.inputLabel}>اسم المستفيد (صاحب الحساب)</Text>
              <TextInput
                style={getInputStyle("bankBeneficiary")}
                placeholder="الاسم الرباعي المسجل لدى البنك"
                placeholderTextColor={AppColors.placeholder}
                value={beneficiaryName}
                onChangeText={setBeneficiaryName}
                onFocus={() => setFocusedField("bankBeneficiary")}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
              />

              <Text style={styles.inputLabel}>رقم الآيبان الدولي (IBAN)</Text>
              <TextInput
                style={[
                  getInputStyle("iban"),
                  { textTransform: "uppercase" },
                ]}
                placeholder="EGxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                placeholderTextColor={AppColors.placeholder}
                value={iban}
                onChangeText={setIban}
                onFocus={() => setFocusedField("iban")}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
                autoCapitalize="characters"
              />
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* زر الحفظ السفلي */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.btnDisabled]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator color={AppColors.white} size="small" />
          ) : (
            <Text style={styles.saveBtnText}>حفظ وتأكيد البيانات</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  centerContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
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
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: AppColors.text,
  },
  scroll: {
    padding: 18,
  },

  /* بانر التنبيه */
  infoBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 14,
    borderRadius: 16,
    gap: 12,
    marginBottom: 20,
  },
  infoIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AppColors.white,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: AppColors.textMuted,
    lineHeight: 19,
    textAlign: "right",
    fontWeight: "600",
  },

  sectionLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: AppColors.text,
    textAlign: "right",
    marginBottom: 12,
  },

  /* تبويبات القنوات */
  tabsRow: {
    flexDirection: "row-reverse",
    gap: 10,
    marginBottom: 18,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    backgroundColor: AppColors.white,
  },
  tabBtnActive: {
    borderColor: AppColors.primary,
    backgroundColor: AppColors.surfaceSoft,
  },
  tabText: {
    fontSize: 12,
    fontWeight: "600",
    color: AppColors.textMuted,
  },
  tabTextActive: {
    color: AppColors.primary,
    fontWeight: "800",
  },

  /* بطاقة الحقول */
  formContainer: {
    backgroundColor: AppColors.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: AppColors.text,
    textAlign: "right",
    marginBottom: 7,
    marginTop: 10,
  },
  input: {
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 13.5,
    color: AppColors.text,
    outlineWidth: 0,
  },
  inputFocused: {
    borderColor: AppColors.primary,
    backgroundColor: AppColors.surfaceSoft,
  },

  /* خيارات الشبكات */
  providerRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
    marginBottom: 6,
  },
  providerChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: AppColors.background,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  providerChipActive: {
    backgroundColor: AppColors.surfaceSoft,
    borderColor: AppColors.primary,
  },
  providerChipText: {
    fontSize: 11.5,
    color: AppColors.textMuted,
    fontWeight: "600",
  },
  providerChipTextActive: {
    color: AppColors.primary,
    fontWeight: "800",
  },

  /* الشريط السفلي */
  footer: {
    backgroundColor: AppColors.white,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 28 : 16,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  saveBtn: {
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  saveBtnText: {
    color: AppColors.white,
    fontSize: 15,
    fontWeight: "800",
  },
  btnDisabled: {
    opacity: 0.65,
  },
});