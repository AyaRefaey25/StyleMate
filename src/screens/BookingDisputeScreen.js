import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  ScrollView,
  Image,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import axiosInstance from "../liv/axios";
import { imageUpload } from "../api/users";
import { useAuth } from "../context/AuthContext";
import { useAppAlert } from "../context/AlertContext";

import { getArabicErrorMessage } from "../utils/errorMessages";
const isHttpUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
};

const getId = (value) => {
  if (!value) return null;
  if (typeof value === "object") {
    const id = value.id || value._id;
    return id ? String(id) : null;
  }
  return String(value);
};

const getReporterIds = (record) =>
  [
    record?.noShowDetails,
    record?.booking?.noShowDetails,
    record?.disputeDetails?.noShowDetails,
    record?.disputeDetails,
    record,
  ]
    .map((details) =>
      getId(
        details?.reportedBy ||
          details?.reporterId ||
          details?.reporterUserId ||
          details?.reporter ||
          details?.raisedBy
      )
    )
    .filter(Boolean);

export default function BookingDisputeScreen({ navigation, route }) {
  const { bookingId } = route.params || {};
  const { user } = useAuth();
  const { showAlert } = useAppAlert();

  const [activeTab, setActiveTab] = useState("noshow"); // 'cancel' | 'noshow' | 'dispute'
  const [loading, setLoading] = useState(false);

  // حالات الإلغاء
  const [cancelReason, setCancelReason] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [cancellationQuote, setCancellationQuote] = useState(null);

  // حالات النزاع والأدلة
  const [disputeReason, setDisputeReason] = useState("");
  const [evidenceImage, setEvidenceImage] = useState(null);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [existingDispute, setExistingDispute] = useState(null);
  const userId = getId(user?.id || user?._id);
  const role = String(user?.role || "").toLowerCase();
  const isAdmin = ["admin", "administrator", "superadmin", "super_admin"].includes(role);
  const reportRecords = [
    existingDispute?.noShowDetails,
    existingDispute?.disputeDetails?.noShowDetails,
    existingDispute?.disputeDetails,
    existingDispute,
    route.params?.booking?.noShowDetails,
    route.params?.booking?.raw?.noShowDetails,
  ].filter(Boolean);
  const canViewSensitiveDisputeDetails =
    isAdmin || Boolean(userId && reportRecords.some((record) => getReporterIds(record).includes(userId)));

  useEffect(() => {
    let isMounted = true;
    const fetchDisputeDetails = async () => {
      try {
        const res = await axiosInstance.get(`/bookings/${bookingId}/dispute`);
        const data = res?.data?.data || res?.data;
        if (
          isMounted &&
          data &&
          (data.disputeDetails || data.noShowDetails || data.reason || data.evidence)
        ) {
          const canViewDetails =
            isAdmin || Boolean(userId && getReporterIds(data).includes(userId));
          setExistingDispute(
            canViewDetails
              ? data
              : {
                  status: "قيد المراجعة",
                  reason: null,
                }
          );
        }
      } catch (err) {
        // لا يوجد نزاع قائم
      }
    };
    if (bookingId) fetchDisputeDetails();
    return () => {
      isMounted = false;
    };
  }, [bookingId, isAdmin, userId]);

  // حساب تسعيرة وغرامة الإلغاء
  const handleGetCancellationQuote = async () => {
    setQuoteLoading(true);
    try {
      const res = await axiosInstance.get(`/bookings/${bookingId}/cancellation-quote`);
      const data = res?.data?.data || res?.data;
      setCancellationQuote(data);
    } catch (err) {
      showAlert("تنبيه", getArabicErrorMessage(err, "تعذر حساب رسوم الإلغاء حالياً"), {
        type: "warning",
      });
    } finally {
      setQuoteLoading(false);
    }
  };

  // تأكيد الإلغاء
  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      showAlert("تنبيه", "يرجى توضيح سبب الإلغاء", { type: "warning" });
      return;
    }
    Keyboard.dismiss();
    setLoading(true);
    try {
      await axiosInstance.patch(`/bookings/${bookingId}/cancel`, {
        reason: cancelReason.trim(),
      });
      showAlert("تم الإلغاء", "تم إلغاء الحجز بنجاح وتطبيق سياسة الرسوم.", {
        type: "success",
        confirmText: "حسناً",
        onOk: () => navigation.navigate("Home"),
      });
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "تعذر إلغاء الحجز"), {
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  // توثيق بلاغ عدم الحضور
  const handleReportNoShow = async () => {
    Keyboard.dismiss();
    setLoading(true);
    try {
      const evidence = isHttpUrl(evidenceImage) ? [evidenceImage] : [];

      await axiosInstance.post(`/bookings/${bookingId}/no-show`, { evidence });

      showAlert(
        "تم تسجيل البلاغ",
        "تم إرسال إشعار عدم الحضور ومنح الطرف الآخر مهلة ساعتين لتوضيح موقفه.",
        {
          type: "success",
          confirmText: "حسناً",
          onOk: () => navigation.goBack(),
        }
      );
    } catch (err) {
      showAlert("تنبيه", getArabicErrorMessage(err, "تعذر تسجيل بلاغ عدم الحضور"), {
        type: "warning",
      });
    } finally {
      setLoading(false);
    }
  };

  // اختيار صورة كدليل
  const pickEvidenceImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAlert("إذن مطلوب", "نحتاج الوصول لمكتبة الصور لاختيار الإثبات", {
        type: "warning",
      });
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.7,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setEvidenceImage(res.assets[0].uri);
    }
  };

  // فتح نزاع وإرفاق الدليل
  const handleFileDispute = async () => {
    if (!disputeReason.trim()) {
      showAlert("تنبيه", "يرجى كتابة سبب النزاع بالتفصيل", { type: "warning" });
      return;
    }
    Keyboard.dismiss();
    setLoading(true);
    try {
      await axiosInstance.post(`/bookings/${bookingId}/dispute`, {
        reason: disputeReason.trim(),
      });

      if (evidenceImage) {
        setUploadingEvidence(true);
        const upRes = await imageUpload(evidenceImage, "dispute-evidence");
        const evidenceUrl = upRes?.data?.url || upRes?.url;

        if (evidenceUrl) {
          await axiosInstance.post(`/bookings/${bookingId}/dispute/evidence`, {
            text: disputeReason.trim(),
            images: [evidenceUrl],
          });
        }
      }

      showAlert(
        "تم فتح النزاع",
        "تم تعليق تسوية الحجز وتحويل الأمر للإدارة للتحكيم والفصل.",
        {
          type: "success",
          confirmText: "حسناً",
          onOk: () => navigation.goBack(),
        }
      );
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "تعذر تسجيل النزاع"), {
        type: "error",
      });
    } finally {
      setLoading(false);
      setUploadingEvidence(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.8}>
          <Ionicons name="arrow-forward" size={20} color="#1F1A1B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>إجراءات الحجز والنزاعات</Text>
        <View style={{ width: 38 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "cancel" && styles.activeTab]}
          onPress={() => setActiveTab("cancel")}
          activeOpacity={0.85}
        >
          <Text style={[styles.tabText, activeTab === "cancel" && styles.activeTabText]}>
            إلغاء الموعد
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "noshow" && styles.activeTab]}
          onPress={() => setActiveTab("noshow")}
          activeOpacity={0.85}
        >
          <Text style={[styles.tabText, activeTab === "noshow" && styles.activeTabText]}>
            عدم الحضور
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "dispute" && styles.activeTab]}
          onPress={() => setActiveTab("dispute")}
          activeOpacity={0.85}
        >
          <Text style={[styles.tabText, activeTab === "dispute" && styles.activeTabText]}>
            فتح نزاع
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* ===================== إلغاء الموعد ===================== */}
        {activeTab === "cancel" && (
          <View style={styles.card}>
            <View style={styles.infoBanner}>
              <Ionicons name="alert-circle-outline" size={20} color="#6B1D2F" />
              <Text style={styles.infoBannerText}>
                سيتم احتساب رسوم الإلغاء وتحديد قيمة المبلغ المسترد بناءً على الوقت المتبقي للموعد.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.quoteBtn}
              onPress={handleGetCancellationQuote}
              disabled={quoteLoading}
              activeOpacity={0.85}
            >
              {quoteLoading ? (
                <ActivityIndicator size="small" color="#6B1D2F" />
              ) : (
                <>
                  <Ionicons name="calculator-outline" size={18} color="#6B1D2F" />
                  <Text style={styles.quoteBtnText}>عرض نسبة الاسترداد والغرامة المتوقعة</Text>
                </>
              )}
            </TouchableOpacity>

            {cancellationQuote && (
              <View style={styles.quoteResultBox}>
                <Text style={styles.quoteResultTitle}>تقرير احتساب رسوم الإلغاء:</Text>
                <Text style={styles.quoteRow}>
                  • قيمة الغرامة: {cancellationQuote?.penaltyFee || cancellationQuote?.fee || 0} ج.م
                </Text>
                <Text style={styles.quoteRow}>
                  • المسترد إليك: {cancellationQuote?.refundAmount || cancellationQuote?.refund || 0} ج.م
                </Text>
              </View>
            )}

            <Text style={styles.label}>سبب إلغاء الموعد *</Text>
            <TextInput
              style={styles.textArea}
              placeholder="يرجى ذكر سبب الإلغاء..."
              placeholderTextColor="#A89F97"
              value={cancelReason}
              onChangeText={setCancelReason}
              multiline
              textAlignVertical="top"
              textAlign="right"
            />

            <TouchableOpacity
              style={[styles.submitBtn, loading && styles.btnDisabled]}
              onPress={handleConfirmCancel}
              disabled={loading}
              activeOpacity={0.88}
            >
              <View style={styles.submitBtnContent}>
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>تأكيد إلغاء الحجز نهائياً</Text>
                )}
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* ===================== عدم الحضور ===================== */}
        {activeTab === "noshow" && (
          <View style={styles.card}>
            <View style={styles.infoBanner}>
              <Ionicons name="time-outline" size={20} color="#6B1D2F" />
              <Text style={styles.infoBannerText}>
                يُشترط أن تكون متواجداً في المكان المحدد وسجلت الوصول مع انتهاء مهلة الانتظار قبل تقديم البلاغ.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, loading && styles.btnDisabled]}
              onPress={handleReportNoShow}
              disabled={loading}
              activeOpacity={0.88}
            >
              <View style={styles.submitBtnContent}>
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>توثيق بلاغ عدم الحضور</Text>
                )}
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* ===================== فتح نزاع ===================== */}
        {activeTab === "dispute" && (
          <View style={styles.card}>
            {existingDispute ? (
              <View style={styles.existingBox}>
                <View style={styles.existingIconCircle}>
                  <Ionicons name="shield-checkmark" size={32} color="#6B1D2F" />
                </View>
                <Text style={styles.existingTitle}>يوجد نزاع مفتوح بالفعل لهذا الحجز</Text>
                <Text style={styles.existingStatusBadge}>
                  الحالة: {existingDispute.status || "قيد المراجعة"}
                </Text>
                {(existingDispute.reason || existingDispute.disputeDetails?.reason) &&
                canViewSensitiveDisputeDetails ? (
                  <Text style={styles.existingText}>
                    تفاصيل النزاع: {existingDispute.reason || existingDispute.disputeDetails.reason}
                  </Text>
                ) : (
                  <Text style={styles.existingText}>
                    {canViewSensitiveDisputeDetails
                      ? "تم تعليق تسوية الحجز وتحويل الأمر للإدارة للتحكيم."
                      : "تفاصيل البلاغ متاحة للمبلّغ أو إدارة المنصة فقط."}
                  </Text>
                )}
              </View>
            ) : (
              <>
                <View style={styles.infoBanner}>
                  <Ionicons name="shield-outline" size={20} color="#6B1D2F" />
                  <Text style={styles.infoBannerText}>
                    فتح النزاع يقوم بتجميد تسوية الحجز وتحويل الأمر للإدارة للتحكيم والفصل.
                  </Text>
                </View>

                <Text style={styles.label}>شرح تفاصيل النزاع *</Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="اشرح المشكلة بوضوح للجنة التحكيم..."
                  placeholderTextColor="#A89F97"
                  value={disputeReason}
                  onChangeText={setDisputeReason}
                  multiline
                  textAlignVertical="top"
                  textAlign="right"
                />

                <Text style={styles.label}>إرفاق صورة إثبات (اختياري)</Text>
                <TouchableOpacity style={styles.imagePickerBox} onPress={pickEvidenceImage} activeOpacity={0.8}>
                  {evidenceImage ? (
                    <Image source={{ uri: evidenceImage }} style={styles.evidencePreview} />
                  ) : (
                    <View style={styles.imagePickerPlaceholder}>
                      <Ionicons name="camera-outline" size={24} color="#6B1D2F" />
                      <Text style={styles.imagePickerText}>انقر لرفع صورة إثبات</Text>
                    </View>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.submitBtn, (loading || uploadingEvidence) && styles.btnDisabled]}
                  onPress={handleFileDispute}
                  disabled={loading || uploadingEvidence}
                  activeOpacity={0.88}
                >
                  <View style={styles.submitBtnContent}>
                    {loading || uploadingEvidence ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.submitBtnText}>إرسال النزاع للإدارة</Text>
                    )}
                  </View>
                </TouchableOpacity>
              </>
            )}
          </View>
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
    paddingHorizontal: 18,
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
  headerTitle: { fontSize: 16.5, fontWeight: "800", color: "#1F1A1B" },
  tabsRow: {
    flexDirection: "row-reverse",
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#ECE5DE",
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "#FAF7F4",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  activeTab: {
    backgroundColor: "#6B1D2F",
    borderColor: "#6B1D2F",
  },
  tabText: { fontSize: 12.5, fontWeight: "700", color: "#6B6264" },
  activeTabText: { color: "#FFFFFF" },
  content: { padding: 18, paddingBottom: 40 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  infoBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#FAF3F5",
    borderWidth: 1,
    borderColor: "#EAD7DC",
    borderRadius: 14,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  infoBannerText: { flex: 1, fontSize: 12, color: "#6B1D2F", textAlign: "right", lineHeight: 18, fontWeight: "600" },
  quoteBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#DFCEB4",
    borderRadius: 14,
    height: 48,
    gap: 6,
    marginBottom: 14,
  },
  quoteBtnText: { fontSize: 13, fontWeight: "700", color: "#6B1D2F" },
  quoteResultBox: {
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#DFCEB4",
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  quoteResultTitle: { fontSize: 13, fontWeight: "800", color: "#6B1D2F", textAlign: "right", marginBottom: 6 },
  quoteRow: { fontSize: 12.5, color: "#1F1A1B", textAlign: "right", lineHeight: 22 },
  label: { fontSize: 13, fontWeight: "700", color: "#1F1A1B", textAlign: "right", marginBottom: 8, marginTop: 4 },
  textArea: {
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    borderRadius: 16,
    padding: 14,
    minHeight: 110,
    fontSize: 13,
    color: "#1F1A1B",
    marginBottom: 18,
  },
  imagePickerBox: {
    height: 120,
    backgroundColor: "#FAF7F4",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#DFCEB4",
    borderRadius: 16,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },
  imagePickerPlaceholder: { alignItems: "center", gap: 6 },
  imagePickerText: { fontSize: 12, color: "#6B6264", fontWeight: "600" },
  evidencePreview: { width: "100%", height: "100%" },
  submitBtn: {
    height: 52,
    minHeight: 52,
    backgroundColor: "#6B1D2F",
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    overflow: "hidden",
  },
  submitBtnContent: {
    width: "100%",
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  submitBtnText: { color: "#fff", fontSize: 14.5, fontWeight: "800" },
  btnDisabled: { opacity: 0.6 },
  existingBox: { alignItems: "center", paddingVertical: 24, gap: 12 },
  existingIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#FAF3F5",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  existingTitle: { fontSize: 15.5, fontWeight: "800", color: "#1F1A1B", textAlign: "center" },
  existingStatusBadge: {
    backgroundColor: "#FAF3F5",
    color: "#6B1D2F",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    fontSize: 12,
    fontWeight: "700",
  },
  existingText: { fontSize: 13, color: "#6B6264", textAlign: "center", lineHeight: 20, paddingHorizontal: 10 },
});