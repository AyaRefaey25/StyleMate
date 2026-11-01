import React, { useState, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Platform,
  ActivityIndicator,
  Image,
  Linking,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

import { AuthContext } from "../../../context/AuthContext";
import { createServiceRequest } from "../../../api/requests";
import LuxuryDatePickerModal from "../../../components/shared/LuxuryDatePickerModal";
import MeetingPlacePicker from "../../../components/shared/MeetingPlacePicker";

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

const toEnglishDigits = (value) =>
  String(value).replace(/[٠-٩۰-۹]/g, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });

const normalizeTimeDigits = (value) => toEnglishDigits(value).replace(/[^0-9]/g, "").slice(0, 2);

// السيرفر لا يخزّن حقل duration، لذلك نكتب المدة داخل الوصف بصيغة ثابتة
// تقرأها شاشة المرافق (RequestDetailsScreen) وتعرضها كشارة مستقلة.
const DURATION_LABEL = "مدة الجلسة";
const buildDurationLine = (hours) => `${DURATION_LABEL}: ${hours} ${hours === 1 ? "ساعة" : "ساعات"}`;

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

  const stylist = route.params?.stylist || {};

  // استخراج المعرف الصافي وتفادي أخطاء الـ Buffer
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

  // الوقت: ساعة ودقائق وصباحاً/مساءً (الافتراضي 6:00 مساءً = 18:00 كما كان)
  const [hour, setHour] = useState("6");
  const [minute, setMinute] = useState("00");
  const [period, setPeriod] = useState("PM");

  const [durationHours, setDurationHours] = useState(2);

  // مكان اللقاء من الخريطة: { lat, lng, name, address }
  const [place, setPlace] = useState(null);
  const [manualLocation, setManualLocation] = useState("");
  const [showMap, setShowMap] = useState(false);

  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const showAlert = (title, message, onOk) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${message}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, message, [{ text: "حسناً", onPress: onOk }]);
    }
  };

  const totalPrice = pricePerHour * durationHours;

  const placeLabel = place
    ? place.name && place.address && !place.address.includes(place.name)
      ? `${place.name} - ${place.address}`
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
    Linking.openURL(url).catch(() => showAlert("تنبيه", "تعذر فتح الخرائط."));
  };

  const handleConfirmBooking = async () => {
    // حماية فورية لمنع إرسال الطلب مرتين
    if (submitting) return;

    if (!isFormValid) {
      showAlert("بيانات ناقصة", "يرجى تحديد عنوان اللقاء بدقة");
      return;
    }

    if (!stylistTargetId) {
      showAlert("خطأ", "تعذر تحديد خبير المظهر المستهدف، يرجى إعادة المحاولة");
      return;
    }

    const hourValue = Number(hour);
    const minuteValue = Number(minute);
    if (!hour || !minute || hourValue < 1 || hourValue > 12 || minuteValue < 0 || minuteValue > 59) {
      showAlert("تنبيه", "يرجى إدخال ساعة من 1 إلى 12 ودقائق من 00 إلى 59");
      return;
    }

    const hour24 = (hourValue % 12) + (period === "PM" ? 12 : 0);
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

      // الوصف = ملاحظات العميل (أو نص افتراضي) + سطر المدة في النهاية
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

      // نقطة GPS للمكان بالضبط (تُضاف فقط عند الاختيار من الخريطة)
      if (place) {
        payload.meetingLocation = {
          ...meetingLocation,
          location: { type: "Point", coordinates: [place.lng, place.lat] },
        };
      }

      try {
        await createServiceRequest(payload);
      } catch (firstError) {
        // لو رفض السيرفر حقل الإحداثيات، نعيد المحاولة مرة واحدة بدونه
        if (firstError?.response?.status === 400 && payload.meetingLocation.location) {
          if (__DEV__) console.log("Retrying without coordinates:", firstError?.response?.data?.message);
          await createServiceRequest({ ...payload, meetingLocation });
        } else {
          throw firstError;
        }
      }

      showAlert(
        "تم إرسال طلب الحجز بنجاح 🎉",
        `تم إرسال طلب الموعد المباشر إلى ${stylistName}. ستصلك إشعارات فور اعتماده الموعد.`,
        () => {
          navigation.navigate("ExploreMain");
        }
      );
    } catch (err) {
      console.log("Create Request Error:", err?.response?.data || err.message);
      const msg =
        err?.response?.data?.message ||
        "تعذر إرسال الطلب، يرجى التأكد من حالة الاتصال وإعادة المحاولة";
      showAlert("فشل إرسال الطلب", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const formattedDate = chosenDate.toLocaleDateString("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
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
              activeOpacity={0.8}
            >
              <Ionicons name="chevron-forward" size={22} color={C.text} />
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
              <View style={styles.timeField}>
                <Text style={styles.timeLabel}>الساعة</Text>
                <TextInput
                  value={hour}
                  onChangeText={(v) => setHour(normalizeTimeDigits(v))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="6"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  style={styles.timeInput}
                  textAlign="center"
                />
              </View>

              <Text style={styles.timeSeparator}>:</Text>

              <View style={styles.timeField}>
                <Text style={styles.timeLabel}>الدقائق</Text>
                <TextInput
                  value={minute}
                  onChangeText={(v) => setMinute(normalizeTimeDigits(v))}
                  onBlur={() => {
                    if (!minute) setMinute("00");
                    else if (minute.length === 1) setMinute(`0${minute}`);
                  }}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="00"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  style={styles.timeInput}
                  textAlign="center"
                />
              </View>

              <View style={styles.periodGroup}>
                {[
                  { value: "AM", label: "صباحاً" },
                  { value: "PM", label: "مساءً" },
                ].map((o) => {
                  const active = period === o.value;
                  return (
                    <TouchableOpacity
                      key={o.value}
                      style={[styles.periodBtn, active && styles.periodBtnActive]}
                      onPress={() => setPeriod(o.value)}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.periodText, active && styles.periodTextActive]}>{o.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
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
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {hours} {hours === 1 ? "ساعة" : "ساعات"}
                    </Text>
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
              <Text style={styles.summaryVal}>{durationHours} ساعات</Text>
              <Text style={styles.summaryKey}>إجمالي مدة الجلسة</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.summaryTotalRow}>
              <View style={styles.totalBadge}>
                <Text style={styles.totalCurrency}>ج.م</Text>
                <Text style={styles.totalNum}>{totalPrice}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.totalLabel}>المبلغ الإجمالي المتوقع</Text>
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
            disabled={!isFormValid || submitting}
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

  /* بطاقة المرافق */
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

  /* الكروت */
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

  /* حقول */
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

  /* التاريخ */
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

  /* الوقت (LTR ليُقرأ 6 : 00) */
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
  timeInput: {
    width: "100%",
    paddingVertical: 2,
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
    writingDirection: "ltr",
  },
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

  /* المدة */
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

  /* مكان اللقاء */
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

  /* الملخص */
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

  /* الزر السفلي */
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