import React, { useState, useContext, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
  ActivityIndicator,
  Image,
  Linking,
  KeyboardAvoidingView,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

import { AuthContext } from "../../../context/AuthContext";
import { createServiceRequest } from "../../../api/requests";
import LuxuryDatePickerModal from "../../../components/shared/LuxuryDatePickerModal";
import LuxuryTimePickerModal, { isPastTime, to24Hour } from "../../../components/shared/LuxuryTimePickerModal";
import { getArabicErrorMessage } from "../../../utils/errorMessages";
import useVerificationGate from "../../../hooks/useVerificationGate";
import MeetingPlacePicker from "../../../components/shared/MeetingPlacePicker";
import { DATE_LOCALE } from "../../../utils/locale";

const C = {
  primary: "#6B1D2F",
  primaryDark: "#4E1222",
  bg: "#F5EEE6",
  beige: "#F1E5D5",
  mauve: "#EFE6EE",
  card: "#FFFFFF",
  field: "#FBF8F4",
  text: "#2D2427",
  muted: "#7A6E75",
  border: "#EADFD3",
  gold: "#DFCEB4",
};

const DURATION_LABEL = "مدة الجلسة";
const hoursLabel = (hours) => `${hours} ${hours === 1 ? "ساعة" : "ساعات"}`;
const buildDurationLine = (hours) => `${DURATION_LABEL}: ${hoursLabel(hours)}`;

function FormCard({ icon, title, tone = "white", children }) {
  const tones = {
    white: { bg: C.card, bubble: C.beige, icon: C.primary, title: C.text },
    beige: { bg: C.beige, bubble: "#FFFFFF", icon: C.primary, title: C.text },
    mauve: { bg: C.mauve, bubble: "#FFFFFF", icon: C.primary, title: C.text },
    dark: { bg: C.primaryDark, bubble: "rgba(255,255,255,0.14)", icon: "#F3E7D8", title: "#FFFFFF" },
  }[tone];

  return (
    <View style={[styles.card, { backgroundColor: tones.bg }, tone === "dark" && styles.cardDark]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: tones.title }]}>{title}</Text>
        <View style={[styles.iconBubble, { backgroundColor: tones.bubble }]}>
          <Ionicons name={icon} size={19} color={tones.icon} />
        </View>
      </View>
      {children}
    </View>
  );
}

export default function BookingRequestScreen({ navigation, route }) {
  const { user } = useContext(AuthContext);
  const { requireVerified, handleVerificationError } = useVerificationGate();

  // الحجز المباشر محتاج حساب موثّق: ننبّه اليوزر أول ما يفتح الشاشة بدل ما يملا الفورم على الفاضي
  useEffect(() => {
    requireVerified();
  }, []);

  const stylist = route.params?.stylist || {};

  const rawId =
    stylist.userId ||
    stylist.user?._id ||
    stylist.user?.id ||
    stylist.id ||
    stylist._id ||
    route.params?.companionId ||
    route.params?.id;

  const stylistTargetId =
    typeof rawId === "object" && rawId !== null
      ? String(rawId._id || rawId.id || "")
      : String(rawId || "");

  const stylistName =
    stylist.name || stylist.user?.name || route.params?.companionName || "خبير المظهر";
  const stylistImage = stylist.profileImage || stylist.user?.profileImage;
  const pricePerHour = Number(stylist.hourlyPrice || route.params?.pricePerHour || 150);

  const [chosenDate, setChosenDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // الوقت بيتختار من LuxuryTimePickerModal بس، فدايماً صحيح (ساعة 1-12 ودقائق 00/15/30/45)
  const [time, setTime] = useState({ hour: 6, minute: 0, period: "PM" });
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [durationHours, setDurationHours] = useState(2);

  const [place, setPlace] = useState(null);
  const [manualLocation, setManualLocation] = useState("");
  const [showMap, setShowMap] = useState(false);

  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // التنبيه المخصص: بيظهر الآن في Modal فوق الشاشة كلها
  const [alertState, setAlertState] = useState({
    visible: false,
    title: "",
    message: "",
    onOk: null,
    isError: false,
  });

  const showAlert = (title, message, onOk, isError = false) => {
    setAlertState({
      visible: true,
      title,
      message,
      onOk: onOk || null,
      isError,
    });
  };

  const handleAlertClose = () => {
    const callback = alertState.onOk;
    setAlertState({ visible: false, title: "", message: "", onOk: null, isError: false });
    if (callback) callback();
  };

  const totalPrice = pricePerHour * durationHours;

  const placeLabel = place
    ? place.name && place.address && !place.address.includes(place.name)
      ? `${place.name}\n${place.address}`
      : place.name || place.address || "موقع محدد على الخريطة"
    : "";

  const finalAddress = place ? placeLabel : manualLocation.trim();
  const isFormValid = finalAddress.length >= 3;

  const handlePlaceConfirmed = (picked) => {
    setPlace(picked);
    setManualLocation("");
    setShowMap(false);
  };

  const openInMaps = () => {
    if (!place) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
    Linking.openURL(url).catch(() => showAlert("تنبيه", "تعذر فتح الخرائط.", null, true));
  };

  const handleConfirmBooking = async () => {
    if (submitting) return;

    if (!isFormValid) {
      showAlert("بيانات ناقصة", "يرجى تحديد عنوان اللقاء بدقة", null, true);
      return;
    }

    if (!stylistTargetId) {
      showAlert("خطأ", "تعذر تحديد خبير المظهر المستهدف، يرجى إعادة المحاولة", null, true);
      return;
    }

    // ممكن الوقت يبقى صح وقت اختياره ويفوت بعدين (أو اليوزر غيّر اليوم للنهارده)
    if (isPastTime(chosenDate, time.hour, time.minute, time.period)) {
      showAlert("الموعد مرّ بالفعل", "يرجى اختيار يوم أو وقت لاحق.", null, true);
      return;
    }

    const hour24 = to24Hour(time.hour, time.period);
    const minuteValue = time.minute;
    const selectedTime = `${String(hour24).padStart(2, "0")}:${String(minuteValue).padStart(2, "0")}`;

    const scheduledDate = new Date(
      chosenDate.getFullYear(),
      chosenDate.getMonth(),
      chosenDate.getDate(),
      hour24,
      minuteValue,
      0
    );

    setSubmitting(true);

    try {
      const meetingLocation = {
        address: finalAddress.slice(0, 200),
        city: user?.city || "القاهرة",
        governorate: user?.governorate || "القاهرة",
        country: "Egypt",
      };

      const baseDescription = notes.trim() || "جلسة استشارة ومرافقة مظهر خاصة";

      const payload = {
        visibility: "direct",
        stylistId: stylistTargetId,
        title: `طلب حجز موعد خاص مع ${stylistName}`,
        description: `${baseDescription}\n\n${buildDurationLine(durationHours)}`,
        date: scheduledDate.toISOString(),
        time: selectedTime,
        meetingLocation,
        budgetRange: {
          min: Number(totalPrice),
          max: Number(totalPrice),
        },
      };

      if (place) {
        payload.meetingLocation = {
          ...meetingLocation,
          location: { type: "Point", coordinates: [place.lng, place.lat] },
        };
      }

      try {
        await createServiceRequest(payload);
      } catch (firstError) {
        if (firstError?.response?.status === 400 && payload.meetingLocation.location) {
          if (__DEV__) console.log("Retrying without coordinates:", firstError?.response?.data?.message);
          await createServiceRequest({ ...payload, meetingLocation });
        } else {
          throw firstError;
        }
      }

      showAlert(
        "تم إرسال طلب الحجز بنجاح",
        `تم إرسال طلب الموعد المباشر إلى ${stylistName}. ستصلك إشعارات فور اعتماده الموعد.`,
        () => {
          navigation.navigate("ExploreMain");
        },
        false
      );
    } catch (err) {
      // التفاصيل التقنية للوج بس، واليوزر يشوف رسالة عربي مفهومة
      if (__DEV__) console.log("Create Request Error:", err?.response?.status, err?.response?.data || err?.message);

      // السيرفر رفض عشان الحساب مش موثّق: تنبيه التوثيق (فيه زرار لشاشة التوثيق) بدل رسالة الخطأ
      if (handleVerificationError(err)) return;

      showAlert(
        "فشل إرسال الطلب",
        getArabicErrorMessage(err, "تعذر إرسال الطلب، يرجى إعادة المحاولة."),
        null,
        true
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formattedDate = chosenDate.toLocaleDateString(DATE_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === "android" ? 20 : 0}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        >
          {/* الهيدر */}
          <View style={styles.headerRow}>
            <TouchableOpacity
  style={styles.backBtn}
  onPress={() => (navigation.canGoBack() ? navigation.goBack() : null)}
  activeOpacity={0.7}
  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
>
  <Ionicons name="chevron-forward" size={18} color={C.text} />
</TouchableOpacity>
          </View>

          <Text style={styles.pageTitle}>طلب حجز موعد خاص</Text>
          <Text style={styles.pageSubtitle}>أنت تحدد الموعد والمكان، وخبير المظهر يقبل أو يعتذر</Text>

          {/* بطاقة المرافق المستهدف */}
          <View style={styles.stylistCard}>
            <View style={styles.stylistMeta}>
              <View style={styles.stylistNameRow}>
                <Text style={styles.stylistName}>{stylistName}</Text>
                <Ionicons name="shield-checkmark" size={15} color={C.gold} />
              </View>
              <Text style={styles.stylistRate}>
                الأتعاب: <Text style={styles.rateHighlight}>{pricePerHour} ج.م</Text> / ساعة
              </Text>
            </View>

            {stylistImage ? (
              <Image source={{ uri: stylistImage }} style={styles.stylistAvatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarFallbackText}>{stylistName.charAt(0).toUpperCase()}</Text>
              </View>
            )}
          </View>

          {/* 1. التاريخ */}
          <FormCard icon="calendar-outline" title="تاريخ وموعد الجلسة" tone="beige">
            <TouchableOpacity style={styles.dateSelector} onPress={() => setShowDatePicker(true)} activeOpacity={0.85}>
              <Ionicons name="chevron-back" size={18} color={C.muted} />
              <View style={styles.dateTextGroup}>
                <Text style={styles.dateValue}>{formattedDate}</Text>
                <Text style={styles.dateHint}>اضغط لتغيير اليوم أو الشهر من التقويم</Text>
              </View>
            </TouchableOpacity>
            <LuxuryDatePickerModal
              visible={showDatePicker}
              onClose={() => setShowDatePicker(false)}
              selectedDate={chosenDate}
              onSelectDate={(newDate) => setChosenDate(newDate)}
            />
          </FormCard>

          {/* 2. الوقت */}
          <FormCard icon="time-outline" title="موعد البدء المحدد" tone="dark">
            <View style={styles.timeRow}>
              <TouchableOpacity
                style={styles.timeField}
                onPress={() => setShowTimePicker(true)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="اختيار الساعة"
              >
                <Text style={styles.timeLabel}>الساعة</Text>
                <Text style={styles.timeValue}>{time.hour}</Text>
              </TouchableOpacity>

              <Text style={styles.timeSeparator}>:</Text>

              <TouchableOpacity
                style={styles.timeField}
                onPress={() => setShowTimePicker(true)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="اختيار الدقائق"
              >
                <Text style={styles.timeLabel}>الدقائق</Text>
                <Text style={styles.timeValue}>{String(time.minute).padStart(2, "0")}</Text>
              </TouchableOpacity>

              <View style={styles.periodGroup}>
                {[
                  { value: "AM", label: "صباحاً" },
                  { value: "PM", label: "مساءً" },
                ].map((o) => {
                  const active = time.period === o.value;
                  return (
                    <TouchableOpacity
                      key={o.value}
                      style={[styles.periodBtn, active && styles.periodBtnActive]}
                      onPress={() => setTime((t) => ({ ...t, period: o.value }))}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.periodText, active && styles.periodTextActive]}>{o.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            <Text style={styles.timeHint}>اضغط على الساعة أو الدقائق لتغيير الموعد</Text>
            <LuxuryTimePickerModal
              visible={showTimePicker}
              onClose={() => setShowTimePicker(false)}
              value={time}
              date={chosenDate}
              onConfirm={setTime}
            />
          </FormCard>

          {/* 3. المدة */}
          <FormCard icon="hourglass-outline" title="مدة الجلسة التقديرية">
            <View style={styles.chipsRow}>
              {[1, 2, 3, 4].map((hours) => {
                const active = durationHours === hours;
                return (
                  <TouchableOpacity
                    key={hours}
                    activeOpacity={0.85}
                    style={[styles.chipBtn, active && styles.chipBtnActive]}
                    onPress={() => setDurationHours(hours)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{hoursLabel(hours)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </FormCard>

          {/* 4. مكان اللقاء */}
          <FormCard icon="location-outline" title="مكان اللقاء" tone="mauve">
            {place ? (
              <View style={styles.placeCard}>
                <View style={styles.placeIcon}>
                  <Ionicons name="location" size={20} color={C.primary} />
                </View>
                <View style={styles.placeTextWrap}>
                  <Text style={styles.placeName} numberOfLines={2}>
                    {place.name || place.address || "موقع محدد على الخريطة"}
                  </Text>
                  {place.name && place.address ? (
                    <Text style={styles.placeAddress} numberOfLines={2}>{place.address}</Text>
                  ) : null}
                  <View style={styles.placeActions}>
                    <TouchableOpacity onPress={() => setShowMap(true)} activeOpacity={0.7}>
                      <Text style={styles.placeActionText}>تغيير</Text>
                    </TouchableOpacity>
                    <Text style={styles.placeDot}>•</Text>
                    <TouchableOpacity onPress={openInMaps} activeOpacity={0.7}>
                      <Text style={styles.placeActionText}>عرض على الخرائط</Text>
                    </TouchableOpacity>
                    <Text style={styles.placeDot}>•</Text>
                    <TouchableOpacity onPress={() => setPlace(null)} activeOpacity={0.7}>
                      <Text style={[styles.placeActionText, { color: "#B91C1C" }]}>إزالة</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : (
              <>
                <TouchableOpacity style={styles.mapBtn} onPress={() => setShowMap(true)} activeOpacity={0.88}>
                  <Ionicons name="map-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.mapBtnText}>اختاري مكان اللقاء من الخريطة</Text>
                </TouchableOpacity>
                <Text style={styles.orText}>أو اكتبي العنوان يدوياً</Text>
                <TextInput
                  placeholder="مثال: مول مصر، أمام بوابة 3، أو التجمع الخامس"
                  placeholderTextColor={C.muted}
                  value={manualLocation}
                  onChangeText={setManualLocation}
                  style={[styles.input, styles.inputOnTint]}
                />
              </>
            )}
          </FormCard>

          {/* 5. ملاحظات */}
          <FormCard icon="create-outline" title="ملاحظات وتفضيلات خاصة (اختياري)">
            <TextInput
              multiline
              textAlignVertical="top"
              placeholder="المناسبة المستهدفة، أو نمط التنسيق والقطع التي ترغب باختيارها..."
              placeholderTextColor={C.muted}
              value={notes}
              onChangeText={setNotes}
              style={[styles.input, styles.textArea]}
            />
          </FormCard>

          {/* 6. الملخص */}
          <FormCard icon="sparkles-outline" title="ملخص الحجز والميزانية التقديرية" tone="dark">
            <View style={styles.summaryRow}>
              <Text style={styles.summaryVal}>{pricePerHour} ج.م</Text>
              <Text style={styles.summaryKey}>أتعاب الساعة الواحدة</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryVal}>{hoursLabel(durationHours)}</Text>
              <Text style={styles.summaryKey}>إجمالي مدة الجلسة</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.summaryTotalRow}>
              <View style={styles.totalBadge}>
                <Text style={styles.totalCurrency}>ج.م</Text>
                <Text style={styles.totalNum}>{totalPrice}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.totalLabel}>المبلغ الإجمالي </Text>
                <Text style={styles.escrowNote}>دفع نقدي (كاش) عند المقابلة</Text>
              </View>
            </View>
          </FormCard>
        </ScrollView>

        {/* زر التأكيد */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.confirmButton, (!isFormValid || submitting) && styles.confirmButtonDisabled]}
            onPress={handleConfirmBooking}
            disabled={submitting}
            activeOpacity={0.88}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <Ionicons name="calendar-outline" size={18} color="#FFFFFF" />
                <Text style={styles.confirmButtonText}>تأكيد وإرسال طلب الحجز الخاص</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <MeetingPlacePicker
        visible={showMap}
        onClose={() => setShowMap(false)}
        onConfirm={handlePlaceConfirmed}
        initial={place}
      />

      {/* التنبيه المخصص: يظهر فوق كل شيء بغض النظر عن مكان التمرير */}
      <Modal
        visible={alertState.visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={handleAlertClose}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.customAlertBox}>
            <View style={styles.customAlertHeader}>
              <Ionicons
                name={alertState.isError ? "alert-circle" : "checkmark-circle"}
                size={24}
                color={alertState.isError ? "#B91C1C" : C.primary}
              />
              <Text style={[styles.customAlertTitle, alertState.isError && { color: "#B91C1C" }]}>
                {alertState.title}
              </Text>
            </View>
            <Text style={styles.customAlertMessage}>{alertState.message}</Text>
            <TouchableOpacity style={styles.customAlertBtn} onPress={handleAlertClose} activeOpacity={0.85}>
              <Text style={styles.customAlertBtnText}>حسناً</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 18, paddingTop: Platform.OS === "android" ? 30 : 8, paddingBottom: 30 },

  headerRow: { flexDirection: "row-reverse", marginBottom: 14 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
    shadowColor: "#30242B",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  pageTitle: { fontSize: 25, fontWeight: "900", color: C.text, textAlign: "right" },
  pageSubtitle: {
    fontSize: 13,
    color: C.muted,
    textAlign: "right",
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 20,
    fontWeight: "600",
  },

  /* التنبيه المخصص داخل Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  customAlertBox: {
    backgroundColor: C.card,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1.5,
    borderColor: C.primary,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  customAlertHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  customAlertTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: "800",
    color: C.primary,
    textAlign: "right",
  },
  customAlertMessage: {
    fontSize: 14,
    color: C.text,
    textAlign: "right",
    lineHeight: 22,
    marginBottom: 16,
  },
  customAlertBtn: {
    backgroundColor: C.primary,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  customAlertBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },

  stylistCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.primary,
    borderRadius: 24,
    padding: 14,
    marginBottom: 14,
    elevation: 4,
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  stylistAvatar: { width: 54, height: 54, borderRadius: 27 },
  avatarFallback: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarFallbackText: { fontSize: 19, fontWeight: "800", color: "#FFFFFF" },
  stylistMeta: { flex: 1, alignItems: "flex-end" },
  stylistNameRow: { flexDirection: "row-reverse", alignItems: "center", gap: 5 },
  stylistName: { fontSize: 16, fontWeight: "800", color: "#FFFFFF" },
  stylistRate: { fontSize: 12, color: "#EADCD4", marginTop: 3 },
  rateHighlight: { fontWeight: "800", color: C.gold },

  card: {
    borderRadius: 26,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: C.border,
    elevation: 3,
    shadowColor: "#30242B",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  cardDark: { borderColor: C.primaryDark },
  cardHeader: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginBottom: 14 },
  iconBubble: { width: 38, height: 38, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  cardTitle: { flex: 1, fontSize: 14.5, fontWeight: "800", textAlign: "right" },

  input: {
    backgroundColor: C.field,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
    textAlign: "right",
    color: C.text,
  },
  inputOnTint: { backgroundColor: "#FFFFFF" },
  textArea: { minHeight: 92 },

  dateSelector: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dateTextGroup: { flex: 1, alignItems: "flex-end" },
  dateValue: { fontSize: 14.5, fontWeight: "800", color: C.text, textAlign: "right" },
  dateHint: { fontSize: 11.5, color: C.muted, marginTop: 3, textAlign: "right" },

  timeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  timeField: {
    flex: 1,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 18,
  },
  timeLabel: { color: "rgba(255,255,255,0.65)", fontSize: 10.5, fontWeight: "700" },
  timeValue: {
    marginTop: 2,
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
  },
  timeHint: { marginTop: 10, color: "rgba(255,255,255,0.6)", fontSize: 11, textAlign: "center" },
  timeSeparator: { color: "#F3E7D8", fontSize: 24, fontWeight: "800" },
  periodGroup: {
    flex: 1.15,
    height: 72,
    padding: 4,
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 18,
  },
  periodBtn: { flex: 1, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  periodBtnActive: { backgroundColor: "#F3E7D8" },
  periodText: { color: "rgba(255,255,255,0.85)", fontSize: 12.5, fontWeight: "800" },
  periodTextActive: { color: C.primaryDark },

  chipsRow: { flexDirection: "row-reverse", gap: 8 },
  chipBtn: {
    flex: 1,
    paddingVertical: 13,
    backgroundColor: C.field,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
  },
  chipBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 12.5, fontWeight: "700", color: C.muted },
  chipTextActive: { color: "#FFFFFF" },

  mapBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    height: 54,
    borderRadius: 18,
    backgroundColor: C.primary,
  },
  mapBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  orText: { textAlign: "center", fontSize: 11.5, color: C.muted, fontWeight: "700", marginVertical: 11 },
  placeCard: {
    flexDirection: "row-reverse",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
  },
  placeIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: C.beige,
    justifyContent: "center",
    alignItems: "center",
  },
  placeTextWrap: { flex: 1, alignItems: "flex-end" },
  placeName: { fontSize: 14.5, fontWeight: "800", color: C.text, textAlign: "right" },
  placeAddress: { fontSize: 12, color: C.muted, marginTop: 3, textAlign: "right", lineHeight: 18 },
  placeActions: { flexDirection: "row-reverse", alignItems: "center", gap: 8, marginTop: 10 },
  placeActionText: { fontSize: 12, fontWeight: "800", color: C.primary },
  placeDot: { color: "#CDBFB0", fontSize: 10 },

  summaryRow: { flexDirection: "row-reverse", justifyContent: "space-between", marginBottom: 10 },
  summaryKey: { fontSize: 12.5, color: "rgba(255,255,255,0.7)", fontWeight: "600" },
  summaryVal: { fontSize: 13.5, fontWeight: "800", color: "#FFFFFF" },
  divider: { height: 1, backgroundColor: "rgba(255,255,255,0.18)", marginVertical: 8 },
  summaryTotalRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  totalBadge: { flexDirection: "row-reverse", alignItems: "baseline", gap: 5 },
  totalNum: { fontSize: 30, fontWeight: "900", color: "#FFFFFF" },
  totalCurrency: { fontSize: 14, fontWeight: "800", color: "#F3E7D8" },
  totalLabel: { fontSize: 13.5, fontWeight: "800", color: "#FFFFFF" },
  escrowNote: { fontSize: 11, color: "rgba(255,255,255,0.65)", marginTop: 3 },

  footer: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: Platform.OS === "ios" ? 30 : 16,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    elevation: 10,
    shadowColor: "#30242B",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  confirmButton: {
    height: 56,
    backgroundColor: C.primary,
    borderRadius: 20,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  confirmButtonDisabled: { opacity: 0.5 },
  confirmButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
});