import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { getBookingDetails, getBookingDispute, respondToNoShow } from "../../api/bookings";
import { useAuth } from "../../context/AuthContext";
import { useAppAlert } from "../../context/AlertContext";

import { getArabicErrorMessage } from "../../utils/errorMessages";
const THEME = {
  primary: "#6B1D2F",
  primaryDark: "#4E1222",
  primaryLight: "#FAF3F5",
  primaryBorder: "#EAD7DC",
  bg: "#FAF8FC",
  card: "#FFFFFF",
  text: "#1F1A1B",
  muted: "#6B6264",
  border: "#ECE5DE",
  gold: "#9E7844",
  goldSoft: "#F3E7D8",
};

const getPayload = (response) => response?.data?.data || response?.data || response || {};

const getRecordList = (payload) =>
  [
    payload,
    payload.dispute,
    payload.noShowReport,
    payload.noShow,
    payload.noShowDetails,
    payload.booking,
    payload.booking?.dispute,
    payload.booking?.noShowReport,
    payload.booking?.noShow,
    payload.booking?.noShowDetails,
    payload.disputeDetails,
    payload.disputeDetails?.noShowDetails,
  ].filter((record) => record && typeof record === "object");

const normalizePartyRole = (value) => {
  const role = String(
    typeof value === "object" ? value?.role || value?.userRole || value?.type || "" : value || ""
  )
    .toLowerCase()
    .replace(/s$/, "");
  if (["client", "customer"].includes(role)) return "client";
  if (["stylist", "companion", "helper"].includes(role)) return "stylist";
  return null;
};

const getId = (value) => {
  if (!value) return null;
  if (typeof value === "object") {
    const id = value.id || value._id || value.user?.id || value.user?._id;
    return id ? String(id) : null;
  }
  return String(value);
};

const isBookingParty = (records, role, userId) =>
  Boolean(
    userId &&
      records.some((record) => {
        const booking = record.booking || record;
        const party =
          role === "client"
            ? booking.clientId || booking.client
            : booking.stylistId || booking.stylist;
        return getId(party) === String(userId);
      })
  );

const resolveReportedParty = (records, routeParams, isStylist, userId) => {
  const userRole = isStylist ? "stylist" : "client";
  const statuses = records
    .flatMap((record) => [record.status, record.noShowStatus, record.bookingStatus])
    .map((status) => String(status || "").toLowerCase().replace(/[_\s]+/g, "-"));

  if (
    statuses.some(
      (status) =>
        ["no-show-client", "no-show-stylist", "resolved", "closed", "completed"].includes(
          status
        ) ||
        status.includes("resolved") ||
        status.includes("closed")
    )
  ) {
    return false;
  }

  const partyFields = [
    "accusedParty",
    "accusedUser",
    "accusedUserId",
    "reportedParty",
    "reportedUser",
    "reportedPartyId",
    "reportedUserId",
    "respondent",
    "respondentId",
    "responseRequiredFrom",
  ];
  for (const record of records) {
    const report = record.noShowDetails || record;
    for (const field of [...partyFields, "reportedAgainst"]) {
      const party = report[field];
      if (!party) continue;

      const role = normalizePartyRole(party);
      if (role) return role === userRole && isBookingParty(records, userRole, userId);

      const partyId = typeof party === "object" ? party.id || party._id : party;
      if (partyId && userId) return String(partyId) === String(userId);
    }

    const role =
      normalizePartyRole(report.accusedRole) ||
      normalizePartyRole(report.reportedPartyRole) ||
      normalizePartyRole(report.reportedUserRole) ||
      normalizePartyRole(report.accusedPartyRole) ||
      normalizePartyRole(report.respondentRole) ||
      normalizePartyRole(report.responseRequiredFrom);
    if (role) return role === userRole && isBookingParty(records, userRole, userId);
  }

  const noShowStatus = statuses.find((status) =>
    ["no-show-client", "no-show-stylist"].includes(status)
  );
  if (noShowStatus) {
    const reportedRole = noShowStatus === "no-show-client" ? "client" : "stylist";
    return reportedRole === userRole && isBookingParty(records, userRole, userId);
  }

  if (routeParams.requiresResponse === false) return false;
  const routeRole = normalizePartyRole(routeParams.reportedPartyRole);
  if (routeRole) {
    return routeRole === userRole && isBookingParty(records, userRole, userId);
  }
  const routeReportedPartyId = getId(routeParams.reportedPartyId);
  if (routeReportedPartyId && userId) {
    return (
      routeReportedPartyId === String(userId) &&
      isBookingParty(records, userRole, userId)
    );
  }
  if (routeParams.requiresResponse === true) {
    return isBookingParty(records, userRole, userId);
  }

  return false;
};

export default function NoShowResponseScreen({ navigation, route }) {
  const routeParams = route.params || {};
  const { bookingId } = routeParams;
  const { user, isStylist } = useAuth();
  const { showAlert } = useAppAlert();

  const userId = user?._id || user?.id;
  const [contest, setContest] = useState(true);
  const [responseNotes, setResponseNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [responseSubmitted, setResponseSubmitted] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [isReportedParty, setIsReportedParty] = useState(
    routeParams.requiresResponse === false
      ? false
      : routeParams.requiresResponse === true
      ? true
      : null
  );

  const fetchResponseStatus = useCallback(async (isMounted = () => true) => {
    if (!bookingId) {
      setStatusLoading(false);
      setStatusError("تعذر تحديد الحجز المرتبط ببلاغ عدم الحضور.");
      return;
    }

    setStatusLoading(true);
    setStatusError("");
    try {
      const [bookingResult, disputeResult] = await Promise.allSettled([
        getBookingDetails(bookingId),
        getBookingDispute(bookingId),
      ]);
      const bookingPayload =
        bookingResult.status === "fulfilled" ? getPayload(bookingResult.value) : null;
      const disputePayload =
        disputeResult.status === "fulfilled" ? getPayload(disputeResult.value) : null;
      const records = [
        ...(bookingPayload ? getRecordList(bookingPayload) : []),
        ...(disputePayload ? getRecordList(disputePayload) : []),
      ];
      if (!records.length) {
        const error =
          disputeResult.status === "rejected" && disputeResult.reason?.response?.status !== 404
            ? disputeResult.reason
            : bookingResult.status === "rejected"
            ? bookingResult.reason
            : null;
        if (error) throw error;
      }

      const reportedParty = resolveReportedParty(records, routeParams, isStylist, userId);
      const completedStatuses = new Set([
        "under-review",
        "disputed",
        "resolved",
        "in-review",
        "arbitration",
        "contested",
      ]);
      const hasSubmittedResponse = records.some((record) => {
        const status = String(record.status || "")
          .toLowerCase()
          .replace(/[_\s]+/g, "-");
        const response = [
          record.response,
          record.clientResponse,
          record.respondentResponse,
          record.noShowResponse,
          record.responseMessage,
          record.responseText,
          record.clientReply,
          record.reply,
        ].some((value) =>
          typeof value === "string" ? Boolean(value.trim()) : Boolean(value)
        );
        return (
          completedStatuses.has(status) ||
          record.responseSubmitted === true ||
          record.hasResponded === true ||
          record.responded === true ||
          Boolean(record.respondedAt || record.responseAt) ||
          response
        );
      });

      if (isMounted()) {
        setIsReportedParty(reportedParty);
        setResponseSubmitted(hasSubmittedResponse);
      }
    } catch (error) {
      if (error?.response?.status === 404) {
        if (isMounted()) setResponseSubmitted(false);
      } else if (isMounted()) {
        setStatusError(
          getArabicErrorMessage(error, "تعذر التحقق من حالة الرد. يرجى المحاولة مرة أخرى.")
        );
      }
    } finally {
      if (isMounted()) setStatusLoading(false);
    }
  }, [
    bookingId,
    isStylist,
    routeParams.reportedPartyId,
    routeParams.reportedPartyRole,
    routeParams.requiresResponse,
    userId,
  ]);

  useEffect(() => {
    let active = true;
    fetchResponseStatus(() => active);
    return () => {
      active = false;
    };
  }, [fetchResponseStatus]);

  const handleSubmitResponse = async () => {
    if (isReportedParty === false) return;
    if (!bookingId) {
      showAlert("خطأ", "تعذر تحديد الحجز المرتبط ببلاغ عدم الحضور.", {
        type: "error",
      });
      return;
    }

    if (contest && !responseNotes.trim()) {
      showAlert(
        "تنبيه",
        "يرجى كتابة توضيحك أو سبب التأخر وإثبات تواجدك للجنة التحكيم.",
        { type: "warning" }
      );
      return;
    }

    setLoading(true);
    try {
      const message =
        responseNotes.trim() || (contest ? "أعترض على البلاغ، كنت متواجداً." : "أقر بعدم الحضور.");
      await respondToNoShow(bookingId, contest, message);
      setResponseSubmitted(true);
    } catch (err) {
      if (err?.response?.status === 403) {
        showAlert(
          "لا يمكن إرسال الرد",
          "يقتصر الرد على الطرف المبلّغ عنه في هذا البلاغ.",
          {
            type: "warning",
            onOk: () => navigation.navigate("BookingDetails", { bookingId }),
          }
        );
        return;
      }
      showAlert("خطأ", getArabicErrorMessage(err, "تعذر إرسال الرد حالياً"), {
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.8}>
          <Ionicons name="arrow-forward" size={22} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>الرد على بلاغ عدم الحضور</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={
          statusLoading || statusError || responseSubmitted || isReportedParty === false
            ? styles.statusContent
            : styles.content
        }
        showsVerticalScrollIndicator={false}
      >
        {statusLoading ? (
          <View style={styles.statusCard}>
            <ActivityIndicator size="large" color={THEME.primary} />
            <Text style={styles.statusDescription}>جارٍ التحقق من حالة ردك...</Text>
          </View>
        ) : isReportedParty === false ? (
          <View style={styles.statusCard}>
            <Ionicons name="information-circle-outline" size={30} color={THEME.primary} />
            <Text style={styles.statusDescription}>
              هذا البلاغ لا يتطلب رداً منك؛ يمكنك متابعة تفاصيل الحجز من صفحة الحجوزات
            </Text>
            <TouchableOpacity
              style={styles.backToBookingButton}
              onPress={() => navigation.navigate("BookingDetails", { bookingId })}
              activeOpacity={0.88}
            >
              <Text style={styles.backToBookingText}>العودة إلى تفاصيل الحجز</Text>
            </TouchableOpacity>
          </View>
        ) : statusError ? (
          <View style={styles.statusCard}>
            <Ionicons name="alert-circle-outline" size={30} color={THEME.primary} />
            <Text style={styles.statusDescription}>{statusError}</Text>
            <TouchableOpacity
              style={styles.submitBtn}
              onPress={() => fetchResponseStatus()}
              activeOpacity={0.88}
            >
              <Text style={styles.submitBtnText}>إعادة المحاولة</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.backToBookingButton}
              onPress={() => navigation.navigate("BookingDetails", { bookingId })}
              activeOpacity={0.88}
            >
              <Text style={styles.backToBookingText}>العودة إلى تفاصيل الحجز</Text>
            </TouchableOpacity>
          </View>
        ) : responseSubmitted ? (
          <View style={styles.statusCard}>
            <Ionicons name="shield-checkmark-outline" size={34} color={THEME.primary} />
            <Text style={styles.statusTitle}>تم تسجيل ردك الرسمي بنجاح</Text>
            <Text style={styles.statusDescription}>
              اعتراضك وتوضيحك قيد المراجعة والتحكيم لدى إدارة المنصة. سيتم إخطارك بالقرار النهائي فور حسم النزاع.
            </Text>
            <TouchableOpacity
              style={styles.backToBookingButton}
              onPress={() => navigation.navigate("BookingDetails", { bookingId })}
              activeOpacity={0.88}
            >
              <Text style={styles.backToBookingText}>العودة إلى تفاصيل الحجز</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.alertCard}>
              <Ionicons name="shield-outline" size={26} color={THEME.primary} />
              <Text style={styles.alertTitle}>تم الإبلاغ عن عدم حضورك للجلسة</Text>
              <Text style={styles.alertDesc}>
                سجّل الطرف الآخر أنك لم تحضر في موعد ومكان الجلسة المحدد. يمكنكِ الرد الآن وتوضيح موقفك تجنباً لاحتساب أي غرامات تقصير.
              </Text>
            </View>

            <Text style={styles.sectionTitle}>موقفك من البلاغ:</Text>
            <View style={styles.optionsWrap}>
              <TouchableOpacity
                style={[styles.optionCard, contest && styles.optionCardActive]}
                onPress={() => setContest(true)}
                activeOpacity={0.85}
              >
                <View style={[styles.radioCircle, contest && styles.radioCircleActive]}>
                  {contest && <View style={styles.radioDot} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionTitle, contest && styles.optionTitleActive]}>
                    أعترض على البلاغ (كنت متواجداً في الموعد)
                  </Text>
                  <Text style={styles.optionSub}>سيتم نقل الحجز إلى الإدارة والتحكيم للتحقق.</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.optionCard, !contest && styles.optionCardActive]}
                onPress={() => setContest(false)}
                activeOpacity={0.85}
              >
                <View style={[styles.radioCircle, !contest && styles.radioCircleActive]}>
                  {!contest && <View style={styles.radioDot} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionTitle, !contest && styles.optionTitleActive]}>
                    أقر بعدم الحضور والالتزام باللائحة
                  </Text>
                  <Text style={styles.optionSub}>سيتم إنهاء الجلسة وتسويتها وفق السياسة.</Text>
                </View>
              </TouchableOpacity>
            </View>

            {contest && (
              <>
                <Text style={styles.label}>توضيحك وإثبات تواجدك *</Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="اكتب ردك بالتفصيل (مثال: كنت متواجداً في البوابة وحاولت الاتصال...)"
                  placeholderTextColor="#A89F97"
                  value={responseNotes}
                  onChangeText={setResponseNotes}
                  multiline
                  textAlignVertical="top"
                  textAlign="right"
                />
              </>
            )}

            <TouchableOpacity
              style={[styles.submitBtn, loading && styles.btnDisabled]}
              onPress={handleSubmitResponse}
              disabled={loading || isReportedParty === false}
              activeOpacity={0.88}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitBtnText}>إرسال الرد الرسمي للإدارة</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.primaryLight,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { fontSize: 16.5, fontWeight: "900", color: THEME.text },
  content: { padding: 20 },
  statusContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  statusCard: {
    width: "100%",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FAF8FC",
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: THEME.primaryBorder,
    padding: 24,
  },
  statusTitle: {
    color: THEME.primary,
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
  },
  statusDescription: {
    color: THEME.primary,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
  },
  backToBookingButton: {
    width: "100%",
    backgroundColor: THEME.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 16,
    alignSelf: "center",
    marginTop: 6,
    minHeight: 46,
    justifyContent: "center",
    alignItems: "center",
  },
  backToBookingText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "800",
    textAlign: "center",
  },
  alertCard: {
    backgroundColor: THEME.primaryLight,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.2,
    borderColor: THEME.primaryBorder,
    alignItems: "center",
    marginBottom: 20,
    gap: 8,
  },
  alertTitle: { fontSize: 14.5, fontWeight: "900", color: THEME.primary, textAlign: "center" },
  alertDesc: { fontSize: 12, color: THEME.text, textAlign: "center", lineHeight: 19 },
  sectionTitle: { fontSize: 13.5, fontWeight: "800", color: THEME.text, textAlign: "right", marginBottom: 10 },
  optionsWrap: { gap: 10, marginBottom: 18 },
  optionCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    backgroundColor: THEME.card,
    borderWidth: 1.2,
    borderColor: THEME.border,
    borderRadius: 16,
    padding: 14,
  },
  optionCardActive: { borderColor: THEME.primary, backgroundColor: "#FFFBFB" },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: THEME.border,
    justifyContent: "center",
    alignItems: "center",
  },
  radioCircleActive: { borderColor: THEME.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: THEME.primary },
  optionTitle: { fontSize: 13, fontWeight: "800", color: THEME.text, textAlign: "right" },
  optionTitleActive: { color: THEME.primary },
  optionSub: { fontSize: 11, color: THEME.muted, textAlign: "right", marginTop: 2 },
  label: { fontSize: 12.5, fontWeight: "800", color: THEME.text, textAlign: "right", marginBottom: 8 },
  textArea: {
    backgroundColor: THEME.card,
    borderWidth: 1.2,
    borderColor: THEME.border,
    borderRadius: 16,
    padding: 14,
    minHeight: 120,
    fontSize: 13,
    marginBottom: 20,
    color: THEME.text,
  },
  submitBtn: {
    backgroundColor: THEME.primary,
    height: 52,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  submitBtnText: { color: "#fff", fontSize: 14.5, fontWeight: "800" },
  btnDisabled: { opacity: 0.6 },
});