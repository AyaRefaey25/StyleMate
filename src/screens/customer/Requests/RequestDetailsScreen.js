import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import axiosInstance from "../../../liv/axios";
import { getMyClientRequests } from "../../../api/requests";
import { useAppAlert } from "../../../context/AlertContext";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import { DATE_LOCALE } from "../../../utils/locale";
import BackButton from "../../../components/shared/BackButton";
import { AppColors } from "../../../styles/colors";
export default function RequestDetailsScreen({ navigation, route }) {
  const { showAlert } = useAppAlert();

  const routeParams = route?.params || {};
  const initialRequest = routeParams.request || null;
  const routeRequestId = routeParams.requestId || routeParams.id;
  const [request, setRequest] = useState(initialRequest);
  const [requestLoading, setRequestLoading] = useState(!initialRequest && Boolean(routeRequestId));
  const [requestError, setRequestError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [actionLoading, setActionLoading] = useState(false);

  const requestId =
    request?._id ||
    request?.id ||
    (typeof routeRequestId === "object" ? routeRequestId?._id || routeRequestId?.id : routeRequestId);
  const isDirectRequest = request?.visibility === "direct" || Boolean(request?.stylist || request?.stylistId);
  const requestStatus = String(request?.status || "").toLowerCase();
  const isClosedRequest = ["declined", "rejected", "cancelled", "canceled", "closed", "expired"].includes(
    requestStatus
  );

  useEffect(() => {
    if (initialRequest) {
      setRequest(initialRequest);
      setRequestError("");
      setRequestLoading(false);
      return undefined;
    }

    if (!routeRequestId) {
      setRequest(null);
      setRequestError("معرّف الطلب غير متوفر.");
      setRequestLoading(false);
      return undefined;
    }

    let cancelled = false;
    setRequestLoading(true);
    setRequestError("");

    const loadRequest = async () => {
      try {
        const response = await getMyClientRequests();
        const payload = response?.data?.data ?? response?.data ?? response;
        const requests = Array.isArray(payload)
          ? payload
          : payload?.items || payload?.requests || payload?.data || [];
        const normalizedId =
          typeof routeRequestId === "object"
            ? routeRequestId?._id || routeRequestId?.id
            : routeRequestId;
        const match = requests.find(
          (item) => String(item?._id || item?.id || "") === String(normalizedId)
        );

        if (cancelled) return;
        if (match) {
          setRequest(match);
        } else {
          setRequest(null);
          setRequestError("تعذر العثور على تفاصيل هذا الطلب. قد لا يكون متاحاً في قائمة طلباتك.");
        }
      } catch (error) {
        if (!cancelled) {
          setRequest(null);
          setRequestError(
            getArabicErrorMessage(error, "تعذر تحميل تفاصيل الطلب. تحقق من الاتصال ثم حاول مرة أخرى.")
          );
          console.log("Error fetching client request details:", error?.response?.data || error.message);
        }
      } finally {
        if (!cancelled) setRequestLoading(false);
      }
    };

    loadRequest();
    return () => {
      cancelled = true;
    };
  }, [initialRequest, routeRequestId, loadAttempt]);

  // 1. قبول الطلب المباشر عبر إنشاء عرض معتمد بنفس ميزانية العميل
  const handleAcceptDirect = () => {
    const executeAccept = async () => {
      setActionLoading(true);
      try {
        const targetPrice = request?.budgetRange?.min || request?.budget || 150;
        const durationMinutes = request?.duration || 120;

        await axiosInstance.post(`/offers/requests/${requestId}`, {
          price: Number(targetPrice),
          duration: Number(durationMinutes),
          message: "تمت الموافقة وقبول طلب الموعد المباشر بنفس الشروط والميزانية المحددة.",
        });

        showAlert(
          "تم القبول",
          "تمت الموافقة بنجاح وإرسال تأكيد العرض للعميل!",
          {
            type: "success",
            confirmText: "حسناً",
            onOk: () => navigation.goBack(),
          }
        );
      } catch (err) {
        console.log("Error accepting direct request:", err?.response?.data || err.message);
        const errMsg = getArabicErrorMessage(err, "تعذر قبول الطلب المباشر.");
        showAlert("خطأ", errMsg, { type: "error" });
      } finally {
        setActionLoading(false);
      }
    };

    showAlert(
      "تأكيد قبول الطلب",
      "هل ترغب في قبول هذا الموعد المباشر واعتماد السعر المقترح؟",
      {
        type: "info",
        buttons: [
          { text: "تراجع", style: "cancel" },
          { text: "تأكيد وقبول", onPress: executeAccept },
        ],
      }
    );
  };

  // 2. الاعتذار عن الطلب
  const handleRejectDirect = () => {
    const executeReject = async () => {
      setActionLoading(true);
      try {
        await axiosInstance.patch(`/requests/${requestId}/decline`);
        showAlert("تم بنجاح", "تم الاعتذار عن الطلب بنجاح.", {
          type: "success",
          onOk: () => navigation.goBack(),
        });
      } catch (err) {
        const errMsg = getArabicErrorMessage(err, "تعذر الاعتذار عن الطلب.");
        showAlert("خطأ", errMsg, { type: "error" });
      } finally {
        setActionLoading(false);
      }
    };

    showAlert("تأكيد الرفض", "هل ترغب في الاعتذار عن هذا الطلب؟", {
      type: "warning",
      buttons: [
        { text: "إلغاء", style: "cancel" },
        { text: "تأكيد الرفض", style: "destructive", onPress: executeReject },
      ],
    });
  };

  if (requestLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={AppColors.primary} />
          <Text style={styles.errorText}>جاري تحميل تفاصيل الطلب...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!request) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <Text style={styles.errorText}>
            {requestError || "لم يتم العثور على بيانات الطلب"}
          </Text>
          {routeRequestId ? (
            <TouchableOpacity
              style={[styles.backBtnAlt, styles.retryBtn]}
              onPress={() => setLoadAttempt((attempt) => attempt + 1)}
            >
              <Text style={styles.backBtnAltText}>إعادة المحاولة</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity style={styles.backBtnAlt} onPress={() => navigation.goBack()}>
            <Text style={styles.backBtnAltText}>العودة للخلف</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const client = request.client || request.clientId || {};
  const clientName = client.name || client.nameAr || "عميل";
  const clientAvatar =
    client.profileImage || "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150";

  const dateVal = request.date || request.scheduledDate || request.createdAt;
  const formattedDate = dateVal
    ? new Date(dateVal).toLocaleDateString(DATE_LOCALE, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "تاريخ الموعد";

  const budget = request.budgetRange?.min || request.budget || 200;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>
          {isDirectRequest ? "طلب حجز مباشر موجه لك" : "تفاصيل طلب المرافقة"}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {isClosedRequest ? (
          <View style={styles.closedNotice}>
            <Ionicons name="close-circle-outline" size={20} color={AppColors.warning} />
            <Text style={styles.closedNoticeText}>
              {["declined", "rejected"].includes(requestStatus)
                ? "تم رفض هذا الطلب"
                : requestStatus === "expired"
                  ? "انتهت صلاحية هذا الطلب"
                  : "تم إلغاء هذا الطلب"}
            </Text>
          </View>
        ) : null}
        {isDirectRequest && (
          <View style={styles.directBadge}>
            <Ionicons name="sparkles" size={16} color={AppColors.primary} />
            <Text style={styles.directBadgeText}>
              طلب حجز مباشر: اختارك العميل خصيصاً لمرافقته
            </Text>
          </View>
        )}

        {/* بيانات العميل */}
        <View style={styles.card}>
          <View style={styles.clientRow}>
            <Image source={{ uri: clientAvatar }} style={styles.clientAvatar} />
            <View style={styles.clientMeta}>
              <Text style={styles.clientName}>{clientName}</Text>
              <Text style={styles.clientSub}>
                {client.completedBookings || 0} حجوزات سابقة • ⭐ {client.clientRating || "جديد"}
              </Text>
            </View>
          </View>
        </View>

        {/* تفاصيل الموعد والمكان */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>بيانات المقابلة</Text>
          <View style={styles.detailRow}>
            <Ionicons name="calendar-outline" size={18} color={AppColors.primary} />
            <Text style={styles.detailText}>{formattedDate}</Text>
          </View>
          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={18} color={AppColors.primary} />
            <Text style={styles.detailText}>{request.time || "18:00"}</Text>
          </View>
          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={18} color={AppColors.primary} />
            <Text style={styles.detailText}>
              {request.meetingLocation?.address ||
                request.meetingLocation?.city ||
                request.location ||
                "الموقع محدد في الطلب"}
            </Text>
          </View>
        </View>

        {/* الميزانية والوصف */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>الميزانية والملاحظات</Text>
          <View style={styles.budgetRow}>
            <Text style={styles.budgetLabel}>ميزانية العميل المحددة:</Text>
            <Text style={styles.budgetNum}>{budget} ج.م</Text>
          </View>
          {request.description ? (
            <View style={styles.descBox}>
              <Text style={styles.descText}>{request.description}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* شريط الإجراءات السفلي */}
      {!isClosedRequest ? (
        <View style={styles.bottomBar}>
          {isDirectRequest ? (
            <View style={styles.directActionsRow}>
              <TouchableOpacity
                style={[styles.rejectBtn, actionLoading && styles.btnDisabled]}
                onPress={handleRejectDirect}
                disabled={actionLoading}
              >
                <Text style={styles.rejectBtnText}>اعتذار</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.acceptDirectBtn, actionLoading && styles.btnDisabled]}
                onPress={handleAcceptDirect}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={18} color="#fff" />
                    <Text style={styles.acceptDirectText}>قبول الطلب واعتماد السعر</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.offerBtn}
              onPress={() => navigation.navigate("SendOffer", { request })}
            >
              <Ionicons name="paper-plane-outline" size={18} color="#fff" />
              <Text style={styles.offerBtnText}>تقديم عرض سعر مخصص</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}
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
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: AppColors.text },
  content: { padding: 16, paddingBottom: 100 },
  directBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: AppColors.primaryLight,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
    padding: 12,
    borderRadius: 14,
    marginBottom: 14,
    gap: 8,
  },
  directBadgeText: { fontSize: 13, fontWeight: "700", color: AppColors.primary },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: AppColors.border,
  },
  clientRow: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  clientAvatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: AppColors.surfaceSoft },
  clientMeta: { flex: 1, alignItems: "flex-end" },
  clientName: { fontSize: 17, fontWeight: "800", color: AppColors.text },
  clientSub: { fontSize: 12, color: AppColors.textMuted, marginTop: 4 },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: AppColors.text, marginBottom: 12, textAlign: "right" },
  detailRow: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 10 },
  detailText: { fontSize: 13, fontWeight: "600", color: "#444" },
  budgetRow: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  budgetLabel: { fontSize: 13, fontWeight: "600", color: AppColors.textMuted },
  budgetNum: { fontSize: 18, fontWeight: "900", color: AppColors.primary },
  descBox: { backgroundColor: AppColors.surfaceSoft, borderRadius: 12, padding: 12, marginTop: 12 },
  descText: { fontSize: 13, color: "#555", textAlign: "right", lineHeight: 20 },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  directActionsRow: { flexDirection: "row-reverse", gap: 10 },
  rejectBtn: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: AppColors.primaryLight,
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  rejectBtnText: { color: AppColors.primary, fontWeight: "800", fontSize: 14 },
  acceptDirectBtn: {
    flex: 1,
    flexDirection: "row-reverse",
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  acceptDirectText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  offerBtn: {
    flexDirection: "row-reverse",
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  offerBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  btnDisabled: { opacity: 0.6 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  errorText: { fontSize: 15, fontWeight: "700", color: "#666", marginBottom: 12 },
  backBtnAlt: { backgroundColor: AppColors.primary, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 12 },
  backBtnAltText: { color: "#fff", fontWeight: "700" },
  retryBtn: { marginBottom: 10 },
  closedNotice: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    padding: 12,
    marginBottom: 14,
    backgroundColor: AppColors.warningLight,
    borderWidth: 1,
    borderColor: AppColors.warningBorder,
    borderRadius: 14,
  },
  closedNoticeText: { color: AppColors.warningDark, fontSize: 14, fontWeight: "800" },
});