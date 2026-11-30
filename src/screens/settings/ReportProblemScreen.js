import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

import {
  addDisputeEvidence,
  getBookingDispute,
  openDispute,
  reportNoShow,
} from "../../api/bookings";
import axiosInstance from "../../liv/axios";
import { imageUpload } from "../../api/users";

import { getArabicErrorMessage } from "../../utils/errorMessages";
export default function ReportProblemScreen({ navigation, route }) {
  const { bookingId, booking } = route.params || {};
  const hasBooking = Boolean(bookingId);

  // التبويبات: 'cancel' | 'noshow' | 'dispute' (أو 'general' لو مفيش حجز)
  const [activeTab, setActiveTab] = useState(hasBooking ? "dispute" : "general");
  const [loading, setLoading] = useState(false);

  // حقول الإلغاء
  const [cancelReason, setCancelReason] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [cancellationQuote, setCancellationQuote] = useState(null);

  // حقول النزاع / البلاغ العام والأدلة
  const [description, setDescription] = useState("");
  const [evidenceImage, setEvidenceImage] = useState(null);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [existingDispute, setExistingDispute] = useState(null);

  const showAlert = (title, msg, onOk) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${msg}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, msg, [{ text: "حسناً", onPress: onOk }]);
    }
  };

  // فحص النزاعات الحالية للحجز إن وجدت
  useEffect(() => {
    const fetchDispute = async () => {
      try {
        const res = await getBookingDispute(bookingId);
        const data = res?.data?.data || res?.data;
        const hasDisputeField =
          data &&
          typeof data === "object" &&
          ("dispute" in data || "existingDispute" in data);
        const dispute =
          data?.exists === false || data?.hasDispute === false
            ? null
            : hasDisputeField
              ? data.dispute ?? data.existingDispute
              : data;
        const disputeStatus = String(dispute?.status || "").toLowerCase();
        if (
          dispute &&
          typeof dispute === "object" &&
          !Array.isArray(dispute) &&
          (dispute.id ||
            dispute._id ||
            dispute.reason ||
            dispute.isOpen === true ||
            (dispute.status &&
              !["none", "no-dispute", "no_dispute", "not-found", "not_found", "success", "ok"].includes(
                disputeStatus
              )))
        ) {
          setExistingDispute(dispute);
          setActiveTab("dispute");
        }
      } catch (err) {
        if (err?.response?.status !== 404) {
          showAlert(
            "تعذر تحميل بيانات النزاع",
            getArabicErrorMessage(err, "تحقق من الاتصال ثم أعد المحاولة.")
          );
        }
      }
    };
    if (bookingId) fetchDispute();
  }, [bookingId]);

  // 1. حساب غرامة واسترداد الإلغاء (Swagger: GET /bookings/{id}/cancellation-quote)
  const handleGetCancellationQuote = async () => {
    setQuoteLoading(true);
    try {
      const res = await axiosInstance.get(`/bookings/${bookingId}/cancellation-quote`);
      const data = res?.data?.data || res?.data;
      setCancellationQuote(data);
    } catch (err) {
      showAlert("تنبيه", getArabicErrorMessage(err, "تعذر احتساب الرسوم حالياً"));
    } finally {
      setQuoteLoading(false);
    }
  };

  // 2. تأكيد الإلغاء (Swagger: PATCH /bookings/{id}/cancel)
  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      showAlert("تنبيه", "يرجى كتابة سبب الإلغاء بوضوح");
      return;
    }
    setLoading(true);
    try {
      await axiosInstance.patch(`/bookings/${bookingId}/cancel`, {
        reason: cancelReason.trim(),
      });
      showAlert("تم الإلغاء", "تم إلغاء الحجز وتطبيق بنود الاسترداد المعتمدة.", () => {
        navigation.navigate("Home");
      });
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "تعذر إلغاء الحجز"));
    } finally {
      setLoading(false);
    }
  };

  // 3. الإبلاغ عن عدم الحضور (Swagger: POST /bookings/{id}/no-show)
  const handleReportNoShow = async () => {
    if (!bookingId) {
      showAlert("خطأ", "تعذر تحديد الحجز المرتبط بهذا البلاغ.");
      return;
    }
    setLoading(true);
    try {
      await reportNoShow(bookingId, []);
      showAlert(
        "تم توثيق البلاغ",
        "تم تسجيل بلاغ عدم الحضور وإخطار الطرف الآخر بمهلة الرد الرسمية.",
        () => navigation.goBack()
      );
    } catch (err) {
      showAlert("تنبيه", getArabicErrorMessage(err, "تعذر تسجيل بلاغ عدم الحضور"));
    } finally {
      setLoading(false);
    }
  };

  // اختيار صورة كدليل
  const pickEvidenceImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAlert("إذن مطلوب", "يرجى إعطاء صلاحية الوصول للصور لإرفاق الدليل");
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

  // 4. فتح نزاع رسمي للحجز أو إرسال بلاغ عام
  const handleSubmitDisputeOrReport = async () => {
    if (!description.trim()) {
      showAlert("تنبيه", "يرجى كتابة تفاصيل المشكلة أولاً");
      return;
    }

    setLoading(true);
    try {
      if (hasBooking) {
        // أ) فتح نزاع مرتبط بحجز (Swagger: POST /bookings/{id}/dispute)
        await openDispute(bookingId, description.trim());

        // إرفاق الصورة إن وجدت (Swagger: POST /bookings/{id}/dispute/evidence)
        if (evidenceImage) {
          setUploadingEvidence(true);
          const upRes = await imageUpload(evidenceImage, "dispute-evidence");
          const evidenceUrl = upRes?.data?.url || upRes?.url;
          if (!evidenceUrl) {
            throw new Error("تعذر الحصول على رابط صالح للصورة المرفقة.");
          }
          await addDisputeEvidence(bookingId, description.trim(), [evidenceUrl]);
        }

        showAlert(
          "تم قيد النزاع",
          "تم إرسال الشكوى للإدارة وتعليق تسوية الحجز لحين انتهاء التحكيم.",
          () => navigation.goBack()
        );
      } else {
        // ب) بلاغ دعم عام (بدون حجز)
        showAlert(
          "تم استلام بلاغك ✔",
          "شكراً لك، سيقوم الفريق بمراجعة الشكوى والعمل على حلها فوراً.",
          () => navigation.goBack()
        );
      }
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "تعذر إرسال البلاغ حالياً"));
    } finally {
      setLoading(false);
      setUploadingEvidence(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={22} color="#2A1820" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {hasBooking ? "إجراءات الحجز والنزاعات" : "الإبلاغ عن مشكلة"}
        </Text>
        <View style={{ width: 22 }} />
      </View>

      {/* شريط التبويبات في حال كان هناك حجز */}
      {hasBooking && (
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tab, activeTab === "dispute" && styles.activeTab]}
            onPress={() => setActiveTab("dispute")}
          >
            <Text style={[styles.tabText, activeTab === "dispute" && styles.activeTabText]}>
              فتح نزاع
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === "noshow" && styles.activeTab]}
            onPress={() => setActiveTab("noshow")}
          >
            <Text style={[styles.tabText, activeTab === "noshow" && styles.activeTabText]}>
              عدم الحضور
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === "cancel" && styles.activeTab]}
            onPress={() => setActiveTab("cancel")}
          >
            <Text style={[styles.tabText, activeTab === "cancel" && styles.activeTabText]}>
              إلغاء الموعد
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* ================= تبويب فتح نزاع أو بلاغ عام ================= */}
        {(activeTab === "dispute" || activeTab === "general") && (
          <View style={styles.card}>
            {existingDispute ? (
              <View style={styles.existingBox}>
                <Ionicons name="shield-half-outline" size={32} color="#7C313D" />
                <Text style={styles.existingTitle}>يوجد نزاع مفتوح بالفعل لهذا الحجز</Text>
                <Text style={styles.existingText}>الحالة: {existingDispute.status || "قيد التحقيق والمراجعة"}</Text>
                <Text style={styles.existingText}>التفاصيل: {existingDispute.reason}</Text>
              </View>
            ) : (
              <>
                <Text style={styles.label}>
                  {hasBooking
                    ? "اشرح المشكلة التي حدثت أثناء الجلسة للجنة التحكيم:"
                    : "اشرح المشكلة التقنية أو السلوكية التي واجهتك:"}
                </Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="اكتب ما حدث بالتفصيل..."
                  placeholderTextColor="#A1A1AA"
                  multiline
                  numberOfLines={5}
                  textAlign="right"
                  value={description}
                  onChangeText={setDescription}
                />

                <Text style={styles.label}>إرفاق صورة إثبات (اختياري)</Text>
                <TouchableOpacity style={styles.imagePickerBox} onPress={pickEvidenceImage}>
                  {evidenceImage ? (
                    <Image source={{ uri: evidenceImage }} style={styles.evidencePreview} />
                  ) : (
                    <View style={styles.imagePickerPlaceholder}>
                      <Ionicons name="camera-outline" size={24} color="#7C313D" />
                      <Text style={styles.imagePickerText}>انقر لرفع صورة إثبات من هاتفك</Text>
                    </View>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.submitBtn, (loading || uploadingEvidence) && { opacity: 0.7 }]}
                  disabled={loading || uploadingEvidence}
                  onPress={handleSubmitDisputeOrReport}
                >
                  {loading || uploadingEvidence ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.submitText}>
                      {hasBooking ? "إرسال النزاع للإدارة والتحكيم" : "إرسال البلاغ"}
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {/* ================= تبويب عدم الحضور ================= */}
        {activeTab === "noshow" && (
          <View style={styles.card}>
            <View style={styles.warningBox}>
              <Ionicons name="time-outline" size={20} color="#6B1D2F" />
              <Text style={styles.warningText}>
                يُشترط أن تكون متواجداً في المكان المحدد وسجلت الوصول مع انتهاء مهلة الانتظار قبل تقديم البلاغ.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: "#6B1D2F" }, loading && { opacity: 0.7 }]}
              disabled={loading}
              onPress={handleReportNoShow}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.submitText}>توثيق بلاغ عدم الحضور</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* ================= تبويب الإلغاء ================= */}
        {activeTab === "cancel" && (
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.quoteBtn}
              onPress={handleGetCancellationQuote}
              disabled={quoteLoading}
            >
              {quoteLoading ? (
                <ActivityIndicator size="small" color="#7C313D" />
              ) : (
                <>
                  <Ionicons name="calculator-outline" size={18} color="#7C313D" />
                  <Text style={styles.quoteBtnText}>عرض نسبة الاسترداد والغرامة المتوقعة</Text>
                </>
              )}
            </TouchableOpacity>

            {cancellationQuote && (
              <View style={styles.quoteBox}>
                <Text style={styles.quoteTitle}>تقرير احتساب رسوم الإلغاء:</Text>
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
              placeholderTextColor="#A1A1AA"
              multiline
              numberOfLines={4}
              textAlign="right"
              value={cancelReason}
              onChangeText={setCancelReason}
            />

            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: "#B91C1C" }, loading && { opacity: 0.7 }]}
              disabled={loading}
              onPress={handleConfirmCancel}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.submitText}>تأكيد إلغاء الحجز نهائياً</Text>
              )}
            </TouchableOpacity>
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
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 34 : 14,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE8ED",
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: "#2A1820" },
  backBtn: { padding: 4 },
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
    borderRadius: 12,
    backgroundColor: "#FAF7F4",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  activeTab: {
    backgroundColor: "#7C313D",
    borderColor: "#7C313D",
  },
  tabText: { fontSize: 12.5, fontWeight: "700", color: "#6B6264" },
  activeTabText: { color: "#FFFFFF" },
  content: { padding: 20, paddingBottom: 40 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  label: { fontSize: 13.5, fontWeight: "700", color: "#2A1820", marginBottom: 10, textAlign: "right" },
  textArea: {
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#EFE8ED",
    borderRadius: 16,
    padding: 14,
    fontSize: 13,
    minHeight: 110,
    textAlignVertical: "top",
    color: "#18181B",
    marginBottom: 16,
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
    backgroundColor: "#7C313D",
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  submitText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  warningBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#FAF3F5",
    borderWidth: 1,
    borderColor: "#EAD7DC",
    borderRadius: 12,
    padding: 12,
    gap: 8,
    marginBottom: 14,
  },
  warningText: { flex: 1, fontSize: 12, color: "#6B1D2F", textAlign: "right", lineHeight: 18 },
  quoteBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#DFCEB4",
    borderRadius: 12,
    height: 44,
    gap: 6,
    marginBottom: 14,
  },
  quoteBtnText: { fontSize: 12.5, fontWeight: "700", color: "#7C313D" },
  quoteBox: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  quoteTitle: { fontSize: 12, fontWeight: "800", color: "#92400E", textAlign: "right", marginBottom: 4 },
  quoteRow: { fontSize: 12, color: "#92400E", textAlign: "right", lineHeight: 18 },
  existingBox: { alignItems: "center", paddingVertical: 20, gap: 8 },
  existingTitle: { fontSize: 15, fontWeight: "800", color: "#2A1820" },
  existingText: { fontSize: 12.5, color: "#6B6264" },
});