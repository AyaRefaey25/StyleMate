import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { addDisputeEvidence, openDispute, reportNoShow } from "../api/bookings";
import axiosInstance from "../liv/axios";

import { getArabicErrorMessage } from "../utils/errorMessages";
export default function BookingActionsModal({
  visible,
  onClose,
  bookingId,
  isStylist,
  onActionSuccess,
}) {
  const [activeTab, setActiveTab] = useState("cancel"); // 'cancel' | 'noshow' | 'dispute'
  const [loading, setLoading] = useState(false);

  // حقول الإلغاء
  const [cancelReason, setCancelReason] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [cancellationQuote, setCancellationQuote] = useState(null);

  // حقول النزاع وعدم الحضور
  const [disputeReason, setDisputeReason] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");

  const showAlert = (title, msg) => {
    if (Platform.OS === "web") window.alert(`${title}\n${msg}`);
    else Alert.alert(title, msg);
  };

  // 1. جلب تسعيرة الإلغاء والغرامة المقدرة طبقاً لـ Swagger
  const handleGetCancellationQuote = async () => {
    setQuoteLoading(true);
    try {
      const res = await axiosInstance.get(`/bookings/${bookingId}/cancellation-quote`);
      const data = res?.data?.data || res?.data;
      setCancellationQuote(data);
    } catch (err) {
      showAlert("تنبيه", getArabicErrorMessage(err, "تعذر حساب رسوم الإلغاء حالياً"));
    } finally {
      setQuoteLoading(false);
    }
  };

  // 2. تأكيد الإلغاء الفعلي
  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      showAlert("تنبيه", "يرجى كتابة سبب الإلغاء");
      return;
    }
    setLoading(true);
    try {
      await axiosInstance.patch(`/bookings/${bookingId}/cancel`, {
        reason: cancelReason.trim(),
      });
      showAlert("تم الإلغاء", "تم إلغاء الحجز واحتساب الرسوم وفق سياسة الإلغاء.");
      onClose();
      if (onActionSuccess) onActionSuccess();
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "تعذر إلغاء الحجز"));
    } finally {
      setLoading(false);
    }
  };

  // 3. الإبلاغ عن عدم الحضور (No-Show)
  const handleReportNoShow = async () => {
    setLoading(true);
    try {
      await reportNoShow(bookingId, []);
      showAlert("تم البلاغ", "تم تسجيل بلاغ عدم الحضور وبدء فترة الرد المحددة.");
      onClose();
      if (onActionSuccess) onActionSuccess();
    } catch (err) {
      showAlert("تنبيه", getArabicErrorMessage(err, "تعذر تسجيل بلاغ عدم الحضور"));
    } finally {
      setLoading(false);
    }
  };

  // 4. فتح نزاع وإرفاق الأدلة (Dispute)
  const handleFileDispute = async () => {
    if (!disputeReason.trim()) {
      showAlert("تنبيه", "يرجى توضيح سبب النزاع");
      return;
    }
    setLoading(true);
    try {
      await openDispute(bookingId, disputeReason.trim());

      // إذا وُجد رابط صورة إثبات، نرفقه في مسار الأدلة
      if (evidenceUrl.trim()) {
        await addDisputeEvidence(bookingId, disputeReason.trim(), [evidenceUrl.trim()]);
      }

      showAlert("تم رفع النزاع", "تم إرسال تفاصيل النزاع للمراجعة والتحكيم من قبل الإدارة.");
      onClose();
      if (onActionSuccess) onActionSuccess();
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "تعذر فتح النزاع"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#1F1A1B" />
            </TouchableOpacity>
            <Text style={styles.title}>إدارة وإجراءات الحجز</Text>
          </View>

          {/* تبويبات الإجراءات */}
          <View style={styles.tabsRow}>
            <TouchableOpacity
              style={[styles.tab, activeTab === "cancel" && styles.activeTab]}
              onPress={() => setActiveTab("cancel")}
            >
              <Text style={[styles.tabText, activeTab === "cancel" && styles.activeTabText]}>
                إلغاء الموعد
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
              style={[styles.tab, activeTab === "dispute" && styles.activeTab]}
              onPress={() => setActiveTab("dispute")}
            >
              <Text style={[styles.tabText, activeTab === "dispute" && styles.activeTabText]}>
                فتح نزاع
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {/* تبويب الإلغاء */}
            {activeTab === "cancel" && (
              <View>
                <Text style={styles.subText}>
                  سيتم احتساب رسوم الإلغاء ونسبة الاسترداد وفق توقيت الإلغاء من موعد الجلسة.
                </Text>

                <TouchableOpacity
                  style={styles.quoteBtn}
                  onPress={handleGetCancellationQuote}
                  disabled={quoteLoading}
                >
                  {quoteLoading ? (
                    <ActivityIndicator size="small" color="#7C313D" />
                  ) : (
                    <>
                      <Ionicons name="calculator-outline" size={17} color="#7C313D" />
                      <Text style={styles.quoteBtnText}>حساب الغرامة والاسترداد المتوقع</Text>
                    </>
                  )}
                </TouchableOpacity>

                {cancellationQuote && (
                  <View style={styles.quoteBox}>
                    <Text style={styles.quoteTitle}>تقرير احتساب الإلغاء:</Text>
                    <Text style={styles.quoteDetail}>
                      • الغرامة والخصم: {cancellationQuote?.penaltyFee || cancellationQuote?.fee || 0} ج.م
                    </Text>
                    <Text style={styles.quoteDetail}>
                      • المبلغ المسترد: {cancellationQuote?.refundAmount || cancellationQuote?.refund || 0} ج.م
                    </Text>
                  </View>
                )}

                <Text style={styles.inputLabel}>سبب الإلغاء *</Text>
                <TextInput
                  style={styles.inputMultiline}
                  placeholder="يرجى ذكر سبب الإلغاء بوضوح..."
                  placeholderTextColor="#A89F97"
                  value={cancelReason}
                  onChangeText={setCancelReason}
                  multiline
                  textAlign="right"
                />

                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: "#7C313D" }]}
                  onPress={handleConfirmCancel}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.actionBtnText}>تأكيد إلغاء الحجز نهائياً</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* تبويب عدم الحضور */}
            {activeTab === "noshow" && (
              <View>
                <Text style={styles.subText}>
                  إذا قمتِ بتسجيل الوصول في مكان المقابلة وانتظرتِ انتهاء مهلة السماح ولم يحضر الطرف الآخر، يمكنكِ توثيق ذلك رسمياً.
                </Text>

                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: "#7C313D" }]}
                  onPress={handleReportNoShow}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.actionBtnText}>تسجيل بلاغ عدم الحضور</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* تبويب فتح نزاع */}
            {activeTab === "dispute" && (
              <View>
                <Text style={styles.subText}>
                  فتح نزاع رسمي يُحوّل مستحقات الحجز لحساب الوساطة ويمنع تحرير الأرباح حتى تفصل الإدارة في القضية.
                </Text>

                <Text style={styles.inputLabel}>سبب وتفاصيل النزاع *</Text>
                <TextInput
                  style={styles.inputMultiline}
                  placeholder="اشرح المشكلة بالتفصيل التي حدثت أثناء الجلسة..."
                  placeholderTextColor="#A89F97"
                  value={disputeReason}
                  onChangeText={setDisputeReason}
                  multiline
                  textAlign="right"
                />

                <Text style={styles.inputLabel}>رابط صورة الإثبات أو الدليل (إن وجد)</Text>
                <TextInput
                  style={styles.inputSingle}
                  placeholder="https://res.cloudinary.com/..."
                  placeholderTextColor="#A89F97"
                  value={evidenceUrl}
                  onChangeText={setEvidenceUrl}
                  textAlign="left"
                />

                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: "#7C313D" }]}
                  onPress={handleFileDispute}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.actionBtnText}>إرسال النزاع للإدارة والتحكيم</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  container: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "85%",
    paddingBottom: 30,
  },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#ECE5DE",
  },
  closeBtn: { padding: 4 },
  title: { fontSize: 17, fontWeight: "800", color: "#1F1A1B" },
  tabsRow: {
    flexDirection: "row-reverse",
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 8,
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
  body: { padding: 20 },
  subText: {
    fontSize: 12.5,
    color: "#6B6264",
    textAlign: "right",
    lineHeight: 20,
    marginBottom: 16,
  },
  quoteBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#DFCEB4",
    borderRadius: 12,
    marginBottom: 14,
  },
  quoteBtnText: { fontSize: 12.5, fontWeight: "700", color: "#7C313D" },
  quoteBox: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  quoteTitle: { fontSize: 12.5, fontWeight: "800", color: "#92400E", textAlign: "right", marginBottom: 4 },
  quoteDetail: { fontSize: 12, color: "#92400E", textAlign: "right" },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#1F1A1B",
    textAlign: "right",
    marginBottom: 6,
  },
  inputMultiline: {
    backgroundColor: "#FAF7F4",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 14,
    padding: 12,
    minHeight: 80,
    fontSize: 13,
    marginBottom: 16,
    textAlignVertical: "top",
  },
  inputSingle: {
    backgroundColor: "#FAF7F4",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 13,
    marginBottom: 16,
  },
  actionBtn: {
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
  },
  actionBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
});