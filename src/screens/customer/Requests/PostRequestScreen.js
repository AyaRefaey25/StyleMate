import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Linking,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

import { createServiceRequest, updateServiceRequest } from "../../../api/requests";
import { useAppAlert } from "../../../context/AlertContext";
import useVerificationGate from "../../../hooks/useVerificationGate";
import LuxuryDatePickerModal from "../../../components/shared/LuxuryDatePickerModal";
import MeetingPlacePicker from "../../../components/shared/MeetingPlacePicker";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import { DATE_LOCALE } from "../../../utils/locale";
import { CornerBackButton, CORNER_BLOB_WIDTH } from "../../../components/shared/BackButton";
import { AppColors, TrialColors as T } from "../../../styles/colors";
import { Spacing, Radius, Type } from "../../../styles/design";
import SoftGradient from "../../../components/ui/SoftGradient";

// طول العنوان اللي فوق، وزرار الرجوع اللي في الركن بياخد نفس الطول
const HEADER_HEIGHT = 70;

const toEnglishDigits = (value) =>
  String(value).replace(/[٠-٩۰-۹]/g, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });

const normalizeTimeDigits = (value) => toEnglishDigits(value).replace(/[^0-9]/g, "").slice(0, 2);

// أقل مدة بين نشر الطلب وميعاد الجلسة (بالدقايق)
const MIN_LEAD_MINUTES = 60;

const DURATION_OPTIONS = [
  { hours: 1, label: "ساعة واحدة" },
  { hours: 2, label: "ساعتان" },
  { hours: 3, label: "3 ساعات" },
  { hours: 4, label: "4 ساعات" },
  { hours: 5, label: "5 ساعات" },
];

// اختيارات سريعة للعنوان: لمسة واحدة بتكتب العنوان بدالك
const QUICK_TITLES = [
  { icon: "sparkles-outline", label: "فستان سهرة", title: "مرافقة لاختيار فستان سهرة" },
  { icon: "shirt-outline", label: "بدلة زفاف", title: "مرافقة لاختيار بدلة زفاف" },
  { icon: "school-outline", label: "حفل تخرج", title: "مرافقة لاختيار ملابس حفل تخرج" },
  { icon: "briefcase-outline", label: "ملابس العمل", title: "مرافقة لاختيار ملابس العمل" },
  { icon: "bag-handle-outline", label: "تسوق عام", title: "مرافقة في جولة تسوق" },
];

// مواعيد جاهزة (ولو عايز ميعاد تاني بتكتبه بإيدك)
const TIME_SLOTS = [
  { h: "10", m: "00", p: "AM", label: "10:00", part: "ص" },
  { h: "12", m: "00", p: "PM", label: "12:00", part: "م" },
  { h: "2", m: "00", p: "PM", label: "2:00", part: "م" },
  { h: "4", m: "00", p: "PM", label: "4:00", part: "م" },
  { h: "6", m: "00", p: "PM", label: "6:00", part: "م" },
  { h: "8", m: "00", p: "PM", label: "8:00", part: "م" },
];

const BUDGET_PRESETS = [300, 500, 800, 1000];

// كلمة "ساعة" حسب العدد
const hoursWord = (n) => (n === 1 ? "ساعة" : n === 2 ? "ساعتان" : "ساعات");

/**
 * قسم من الفورم: رقم الخطوة + العنوان + (اختياري) ملاحظة صغيرة على الشمال.
 * children = محتوى القسم.
 */
function Section({ step, title, note, children }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.stepBadge}>
          <Text style={styles.stepText}>{step}</Text>
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
        {note ? <Text style={styles.sectionNote}>{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export default function PostRequestScreen({ navigation, route }) {
  const { showAlert } = useAppAlert();
  const { requireVerified, handleVerificationError } = useVerificationGate();

  const editRequest = route?.params?.editRequest || null;
  const editRequestId =
    route?.params?.editRequestId || editRequest?._id || editRequest?.id || null;
  const targetStylistId =
    route?.params?.stylistId ||
    route?.params?.targetStylistId ||
    editRequest?.targetStylistId?._id ||
    editRequest?.targetStylistId?.id ||
    (typeof editRequest?.targetStylistId === "string" ? editRequest.targetStylistId : null) ||
    editRequest?.stylistId?._id ||
    editRequest?.stylistId?.id ||
    (typeof editRequest?.stylistId === "string" ? editRequest.stylistId : null) ||
    editRequest?.stylist?._id ||
    editRequest?.stylist?.id;
  const targetStylistName = route?.params?.stylistName;
  const isDirectRequest = Boolean(targetStylistId || editRequest?.visibility === "direct");

  const [title, setTitle] = useState(
    isDirectRequest ? `طلب مرافقة خاص مع ${targetStylistName || "المنسق"}` : ""
  );
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");

  // مكان اللقاء من الخريطة: { lat, lng, name, address }
  const [place, setPlace] = useState(null);
  const [manualLocation, setManualLocation] = useState("");
  const [showMap, setShowMap] = useState(false);

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [hour, setHour] = useState("4");
  const [minute, setMinute] = useState("00");
  const [period, setPeriod] = useState("PM");
  const [durationHours, setDurationHours] = useState(2);
  // لما يدوس «وقت تاني» بتظهر خانات الساعة والدقيقة
  const [customTime, setCustomTime] = useState(false);

  const [preferredGender, setPreferredGender] = useState("any");
  const [loading, setLoading] = useState(false);
  const isEditing = Boolean(editRequestId);

  // نشر طلب جديد محتاج حساب موثّق (التعديل لأ: الطلب اتنشر خلاص)
  useEffect(() => {
    if (!isEditing) requireVerified();
  }, []);

  useEffect(() => {
    if (!editRequest) return;

    setTitle(editRequest.title || "");
    setDescription(editRequest.description || "");
    const storedDuration = Number(editRequest.duration ?? editRequest.durationMinutes);
    const descriptionDuration = toEnglishDigits(editRequest.description || "").match(
      /(?:مدة الجلسة|لمدة)\D{0,10}(\d{1,2})\s*(?:ساعات|ساعة)/
    );
    const parsedDurationHours =
      Number.isFinite(storedDuration) && storedDuration > 0
        ? Math.round(storedDuration / 60)
        : Number(descriptionDuration?.[1]);
    if (parsedDurationHours >= 1 && parsedDurationHours <= 5) {
      setDurationHours(parsedDurationHours);
    }
    const minBudget =
      editRequest.budgetRange?.min ??
      editRequest.budget ??
      editRequest.price ??
      "";
    setBudget(minBudget === "" ? "" : String(minBudget));
    setPreferredGender(editRequest.preferredStylistGender || "any");

    const location = editRequest.meetingLocation || {};
    const coordinates = location.location?.coordinates || location.coordinates;
    if (Array.isArray(coordinates) && coordinates.length >= 2) {
      setPlace({
        address: location.address || "",
        name: location.name || "",
        lng: Number(coordinates[0]),
        lat: Number(coordinates[1]),
      });
      setManualLocation("");
    } else {
      setPlace(null);
      setManualLocation(location.address || "");
    }

    const dateValue = editRequest.date || editRequest.meetingDate || editRequest.scheduledDate;
    const parsedDate = dateValue ? new Date(dateValue) : null;
    if (parsedDate && !Number.isNaN(parsedDate.getTime())) setSelectedDate(parsedDate);

    const timeMatch = String(editRequest.time || editRequest.preferredTime || "").match(
      /^(\d{1,2}):(\d{2})/
    );
    if (timeMatch) {
      const hours = Number(timeMatch[1]);
      setHour(String(hours % 12 || 12));
      setMinute(timeMatch[2]);
      setPeriod(hours >= 12 ? "PM" : "AM");
    }
  }, [editRequest]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setBudget("");
    setPlace(null);
    setManualLocation("");
    setSelectedDate(new Date());
    setHour("4");
    setMinute("00");
    setPeriod("PM");
    setDurationHours(2);
    setPreferredGender("any");
  };

  const navigateBackHome = () => {
    resetForm();
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("Home");
  };

  /* ------------------------------ مكان اللقاء ------------------------------ */
  const placeLabel = place
    ? place.name && place.address && !place.address.includes(place.name)
      ? `${place.name} - ${place.address}`
      : place.name || place.address || "موقع محدد على الخريطة"
    : "";

  const handlePlaceConfirmed = (picked) => {
    setPlace(picked);
    setManualLocation("");
    setShowMap(false);
  };

  const openInMaps = () => {
    if (!place) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
    Linking.openURL(url).catch(() =>
      showAlert("تنبيه", "تعذر فتح الخرائط.", { type: "warning" })
    );
  };

  /* --------------------------------- الإرسال --------------------------------- */
  const handlePost = async () => {
    if (!title.trim()) {
      showAlert("تنبيه", "يرجى كتابة عنوان مختصر لطلبك", { type: "warning" });
      return;
    }

    const hourValue = Number(hour);
    const minuteValue = Number(minute);
    if (!hour || !minute || hourValue < 1 || hourValue > 12 || minuteValue < 0 || minuteValue > 59) {
      showAlert("تنبيه", "يرجى إدخال ساعة من 1 إلى 12 ودقائق من 00 إلى 59", {
        type: "warning",
      });
      return;
    }

    const hour24 = (hourValue % 12) + (period === "PM" ? 12 : 0);
    const chosenTime = `${String(hour24).padStart(2, "0")}:${String(minuteValue).padStart(2, "0")}`;

    // ميعاد الجلسة لازم يكون بعد ساعة على الأقل من دلوقتي.
    // السبب: عرض المرافق بينتهي أول ما ميعاد الجلسة ييجي. فلو الميعاد فات أو قريب أوي،
    // العرض بيوصل منتهي، والعميلة متلحقش تقبله، والطلب يفضل مفتوح وواخد مكانها.
    const sessionStart = new Date(selectedDate);
    sessionStart.setHours(hour24, minuteValue, 0, 0);
    if (sessionStart.getTime() < Date.now() + MIN_LEAD_MINUTES * 60 * 1000) {
      showAlert(
        "اختر موعداً أبعد",
        sessionStart.getTime() < Date.now()
          ? "هذا الموعد قد مضى بالفعل. اختر يوماً ووقتاً قادمين."
          : `الموعد قريب جداً. اختر موعداً بعد ${MIN_LEAD_MINUTES} دقيقة على الأقل، ليتمكن المرافقون من إرسال عروضهم وتتمكن من الاختيار بينها.`,
        { type: "warning" }
      );
      return;
    }

    const payload = {
      visibility: isDirectRequest ? "direct" : "broadcast",
      title: title.trim(),
      preferredStylistGender: preferredGender,
      date: selectedDate.toISOString(),
      time: chosenTime,
    };

    if (isDirectRequest) payload.targetStylistId = targetStylistId;

    // المدة تُحفظ داخل الوصف
    const durationPrefix = `مدة الجلسة: ${durationHours} ساعات`;
    const cleanDesc = description.replace(/^\s*مدة الجلسة\s*:.*$/gm, "").trim();
    payload.description = cleanDesc ? `${durationPrefix}\n${cleanDesc}` : durationPrefix;

    if (place) {
      payload.meetingLocation = {
        address: placeLabel.slice(0, 200),
        location: { type: "Point", coordinates: [place.lng, place.lat] },
      };
    } else if (manualLocation.trim()) {
      payload.meetingLocation = { address: manualLocation.trim() };
    }

    if (budget.trim()) {
      const numBudget = Number(budget);
      if (isNaN(numBudget) || numBudget < 100) {
        showAlert("تنبيه", "أقل ميزانية مقبولة للطلب هي 100 جنيه مصري", {
          type: "warning",
        });
        return;
      }
      payload.budgetRange = { min: numBudget, max: numBudget };
    }

    try {
      setLoading(true);

      if (isEditing) {
        const editPayload = {
          title: payload.title,
          description: payload.description || "",
          date: payload.date,
          time: payload.time,
        };

        if (place) {
          editPayload.meetingLocation = {
            address: placeLabel.slice(0, 200),
            ...(Number.isFinite(Number(place.lat)) ? { lat: Number(place.lat) } : {}),
            ...(Number.isFinite(Number(place.lng)) ? { lng: Number(place.lng) } : {}),
          };
        } else if (manualLocation.trim()) {
          editPayload.meetingLocation = { address: manualLocation.trim() };
        }

        if (payload.budgetRange) {
          editPayload.budgetRange = payload.budgetRange;
        }

        await updateServiceRequest(editRequestId, editPayload);
      } else {
        try {
          await createServiceRequest(payload);
        } catch (firstError) {
          const hasCoords = Boolean(payload.meetingLocation?.location);
          if (firstError?.response?.status === 400 && hasCoords) {
            if (__DEV__) console.log("Retrying without coordinates:", firstError?.response?.data?.message);
            await createServiceRequest({
              ...payload,
              meetingLocation: { address: payload.meetingLocation.address },
            });
          } else {
            throw firstError;
          }
        }
      }

      const successTitle = isEditing ? "تم تحديث الطلب بنجاح" : "تم إرسال الطلب بنجاح";
      const successMessage = isEditing
        ? "تم حفظ التعديلات على طلبك."
        : isDirectRequest
        ? `تم إرسال طلبك مباشرة إلى ${targetStylistName || "المنسق"}، وبانتظار تقديمه للعرض.`
        : "تم نشر طلبك لجميع خبراء المظهر المتاحين في منطقتك.";

      showAlert(successTitle, successMessage, {
        type: "success",
        confirmText: isEditing ? "العودة إلى طلباتي" : "العودة للرئيسية",
        onOk: isEditing ? () => navigation.goBack() : navigateBackHome,
      });
    } catch (error) {
      console.log("Error posting request:", error?.response?.data || error.message);
      if (handleVerificationError(error)) return;
      const serverMessage = error?.response?.data?.message || "";

      if (serverMessage.includes("capacity reached")) {
        showAlert(
          "وصلت للحد الأقصى",
          "لديك طلبات مفتوحة بالفعل وصلت للحد المسموح به في باقتك الحالية.\n\nيرجى إنهاء أحد طلباتك السابقة أولاً.",
          {
            type: "warning",
            buttons: [
              { text: "إلغاء", style: "cancel" },
              {
                text: "عرض طلباتي",
                onPress: () => navigation.navigate("ClientRequests"),
              },
            ],
          }
        );
        return;
      }

      showAlert(
        "خطأ في النشر",
        getArabicErrorMessage(error, "تعذر نشر الطلب، يرجى المحاولة لاحقاً."),
        { type: "error" }
      );
    } finally {
      setLoading(false);
    }
  };

  // الأيام السبعة الجاية، بتظهر ككبسولات تختار منها بلمسة
  const upcomingDays = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + i);
    return day;
  });
  const pickedFromChips = upcomingDays.some((d) => d.toDateString() === selectedDate.toDateString());

  // الميعاد المختار من المواعيد الجاهزة (لو فيه)
  const matchedSlot = TIME_SLOTS.find((t) => t.h === hour && t.m === minute && t.p === period);
  const showCustomTime = customTime || !matchedSlot;

  // كلام الملخص اللي تحت
  const summaryDay = selectedDate.toLocaleDateString(DATE_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const summaryTime = `${hour || "--"}:${String(minute || "00").padStart(2, "0")} ${period === "AM" ? "ص" : "م"}`;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* العنوان ثابت فوق، وسايب مكان لزرار الرجوع اللي في الركن */}
      <View style={[styles.topBar, { paddingRight: CORNER_BLOB_WIDTH }]}>
        <Text style={styles.pageTitle} numberOfLines={1} adjustsFontSizeToFit>
          {isEditing ? "تعديل الطلب" : isDirectRequest ? "طلب مرافقة خاص" : "طلب مرافقة جديد"}
        </Text>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        >
          {/* الكارت المتدرّج: بيشرح الطلب بيمشي إزاي في 3 خطوات */}
          <View style={styles.hero}>
            <SoftGradient id="postHero" from="#EFEBFF" to="#F8FCE9" />
            <Text style={styles.heroTitle}>
              {isEditing ? "عدّل طلبك" : isDirectRequest ? "طلب خاص" : "أخبرنا بما تحتاجه"}
            </Text>
            <Text style={styles.heroSub}>
              {isEditing
                ? "حدّث التفاصيل، وسيرى المرافقون النسخة الجديدة"
                : isDirectRequest
                ? `سيصل طلبك مباشرة إلى ${targetStylistName || "المرافق"}`
                : "انشر طلبك واستقبل عروضاً من المرافقين القريبين منك"}
            </Text>
            {!isEditing ? (
              <View style={styles.flowRow}>
                {[
                  { icon: "create-outline", label: "اكتب طلبك" },
                  { icon: "pricetags-outline", label: isDirectRequest ? "استقبل العرض" : "استقبل العروض" },
                  { icon: "checkmark-circle-outline", label: "اختر واحجز" },
                ].map((stepItem, i) => (
                  <React.Fragment key={stepItem.label}>
                    {i > 0 ? <View style={styles.flowLine} /> : null}
                    <View style={styles.flowStep}>
                      <View style={[styles.flowIcon, i === 0 && styles.flowIconActive]}>
                        <Ionicons name={stepItem.icon} size={18} color={i === 0 ? T.onLime : T.lavenderText} />
                      </View>
                      <Text style={styles.flowLabel}>{stepItem.label}</Text>
                    </View>
                  </React.Fragment>
                ))}
              </View>
            ) : null}
          </View>

          {/* 1) محتاج إيه */}
          <Section step="1" title="بماذا تحتاج المساعدة؟">
            {!isDirectRequest ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {QUICK_TITLES.map((q) => {
                  const active = title === q.title;
                  return (
                    <TouchableOpacity
                      key={q.label}
                      style={[styles.quickChip, active && styles.quickChipActive]}
                      onPress={() => setTitle(q.title)}
                      activeOpacity={0.85}
                    >
                      <Ionicons name={q.icon} size={16} color={active ? T.onLime : T.lavenderText} />
                      <Text style={[styles.quickChipText, active && styles.onLimeText]}>{q.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}
            <TextInput
              placeholder="أو اكتب عنوان طلبك بنفسك"
              placeholderTextColor={T.textMuted}
              value={title}
              onChangeText={setTitle}
              style={styles.input}
              returnKeyType="next"
            />
            <TextInput
              multiline
              textAlignVertical="top"
              placeholder="تفاصيل تساعد المرافق: المناسبة، الألوان، الأسلوب الذي تفضّله... (اختياري)"
              placeholderTextColor={T.textMuted}
              value={description}
              onChangeText={setDescription}
              style={[styles.input, styles.textArea]}
            />
          </Section>

          {/* 2) إمتى */}
          <Section step="2" title="متى؟" note={summaryDay}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}
            >
              {upcomingDays.map((day, i) => {
                const active = day.toDateString() === selectedDate.toDateString();
                return (
                  <TouchableOpacity
                    key={day.toDateString()}
                    style={[styles.dayChip, active && styles.dayChipActive]}
                    onPress={() => setSelectedDate(day)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.dayName, active && styles.onLimeText]}>
                      {i === 0 ? "اليوم" : i === 1 ? "غداً" : day.toLocaleDateString(DATE_LOCALE, { weekday: "short" })}
                    </Text>
                    <Text style={[styles.dayNum, active && styles.onLimeText]}>{day.getDate()}</Text>
                    <Text style={[styles.dayMonth, active && styles.onLimeText]}>
                      {day.toLocaleDateString(DATE_LOCALE, { month: "short" })}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={[styles.dayChip, styles.dayChipOther, !pickedFromChips && styles.dayChipActive]}
                onPress={() => setShowDatePicker(true)}
                activeOpacity={0.85}
              >
                <Ionicons name="calendar" size={20} color={!pickedFromChips ? T.onLime : T.lavenderText} />
                <Text style={[styles.dayName, !pickedFromChips && styles.onLimeText]}>يوم آخر</Text>
              </TouchableOpacity>
            </ScrollView>

            <Text style={styles.subLabel}>في أي ساعة؟</Text>
            <View style={styles.slotsGrid}>
              {TIME_SLOTS.map((t) => {
                const active = !customTime && matchedSlot === t;
                return (
                  <TouchableOpacity
                    key={t.label + t.p}
                    style={[styles.slot, active && styles.slotActive]}
                    onPress={() => {
                      setHour(t.h);
                      setMinute(t.m);
                      setPeriod(t.p);
                      setCustomTime(false);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.slotText, active && styles.onLimeText]}>{t.label}</Text>
                    <Text style={[styles.slotPart, active && styles.onLimeText]}>{t.part}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity
              style={[styles.customTimeBtn, showCustomTime && styles.customTimeBtnActive]}
              onPress={() => setCustomTime(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="time-outline" size={16} color={T.lavenderText} />
              <Text style={styles.customTimeText}>وقت آخر</Text>
            </TouchableOpacity>

            {showCustomTime ? (
              <View style={styles.timeRow}>
                <View style={styles.timeField}>
                  <Text style={styles.timeLabel}>الساعة</Text>
                  <TextInput
                    value={hour}
                    onChangeText={(v) => setHour(normalizeTimeDigits(v))}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="4"
                    placeholderTextColor={T.textMuted}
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
                    placeholderTextColor={T.textMuted}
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
                        <Text style={[styles.periodText, active && styles.onLimeText]}>{o.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <LuxuryDatePickerModal
              visible={showDatePicker}
              onClose={() => setShowDatePicker(false)}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />
          </Section>

          {/* 3) المدة */}
          <Section step="3" title="كم ستستغرق الجلسة؟">
            <View style={styles.durationRow}>
              {DURATION_OPTIONS.map((option) => {
                const active = durationHours === option.hours;
                return (
                  <TouchableOpacity
                    key={option.hours}
                    style={[styles.durationTile, active && styles.durationTileActive]}
                    onPress={() => setDurationHours(option.hours)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.durationNum, active && styles.onLimeText]}>{option.hours}</Text>
                    <Text style={[styles.durationWord, active && styles.onLimeText]}>
                      {hoursWord(option.hours)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Section>

          {/* 4) فين */}
          <Section step="4" title="أين ستلتقيان؟">
            {place ? (
              <View style={styles.placeCard}>
                <View style={styles.placeIcon}>
                  <Ionicons name="location" size={22} color={T.lavender} />
                </View>
                <View style={styles.placeTextWrap}>
                  <Text style={styles.placeName} numberOfLines={2}>
                    {place.name || place.address || "موقع محدد على الخريطة"}
                  </Text>
                  {place.name && place.address ? (
                    <Text style={styles.placeAddress} numberOfLines={2}>{place.address}</Text>
                  ) : null}
                  <View style={styles.placeActions}>
                    <TouchableOpacity style={styles.placePill} onPress={() => setShowMap(true)} activeOpacity={0.8}>
                      <Text style={styles.placePillText}>تغيير</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.placePill} onPress={openInMaps} activeOpacity={0.8}>
                      <Text style={styles.placePillText}>على الخرائط</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.placePill} onPress={() => setPlace(null)} activeOpacity={0.8}>
                      <Text style={[styles.placePillText, { color: AppColors.dangerDark }]}>إزالة</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : (
              <>
                <TouchableOpacity style={styles.mapTile} onPress={() => setShowMap(true)} activeOpacity={0.88}>
                  <SoftGradient id="mapTile" from="#F3F0FF" to="#DCD5FF" />
                  <View style={styles.mapTileText}>
                    <Text style={styles.mapTileTitle}>اختر المكان من الخريطة</Text>
                    <Text style={styles.mapTileSub}>مركز تسوق، متجر، أو أي مكان يناسبك</Text>
                  </View>
                  <View style={styles.mapArt}>
                    <View style={styles.mapHalo} />
                    <View style={styles.mapIconCircle}>
                      <Ionicons name="map" size={24} color={T.lavender} />
                    </View>
                  </View>
                </TouchableOpacity>
                <TextInput
                  placeholder="أو اكتب العنوان: مول العرب، جنينة مول..."
                  placeholderTextColor={T.textMuted}
                  value={manualLocation}
                  onChangeText={setManualLocation}
                  style={styles.input}
                />
              </>
            )}
          </Section>

          {/* 5) الميزانية */}
          <Section step="5" title="ميزانيتك" note="اختياري">
            <View style={styles.budgetBox}>
              <TextInput
                placeholder="0"
                placeholderTextColor={T.textMuted}
                keyboardType="numeric"
                value={budget}
                onChangeText={(v) => setBudget(toEnglishDigits(v).replace(/[^0-9]/g, ""))}
                style={styles.budgetInput}
                textAlign="center"
              />
              <Text style={styles.budgetSuffix}>ج.م</Text>
            </View>
            <View style={styles.budgetPresets}>
              {BUDGET_PRESETS.map((v) => {
                const active = budget === String(v);
                return (
                  <TouchableOpacity
                    key={v}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                    onPress={() => setBudget(String(v))}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.presetText, active && styles.onLimeText]}>{v}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {/* توضيح: الميزانية للطلب كله، والمرافق ممكن يبعت عرض بسعر أعلى */}
            <View style={styles.hintRow}>
              <Ionicons name="information-circle-outline" size={16} color={T.lavenderText} />
              <Text style={styles.hintText}>
                الميزانية للطلب كاملاً وليست للساعة، وأقل ميزانية 100 ج.م. إذا كانت أقل من سعر المرافق فقد تصلك عروض أقل.
              </Text>
            </View>
          </Section>

          {/* 6) تفضيل الجنس */}
          {!isDirectRequest && (
            <Section step="6" title="من تفضّل أن يرافقك؟">
              <View style={styles.genderRow}>
                {[
                  { id: "any", label: "لا يهم", icon: "people" },
                  { id: "female", label: "امرأة", icon: "woman" },
                  { id: "male", label: "رجل", icon: "man" },
                ].map((item) => {
                  const active = preferredGender === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.genderTile, active && styles.genderTileActive]}
                      onPress={() => setPreferredGender(item.id)}
                      activeOpacity={0.85}
                    >
                      <View style={[styles.genderIcon, active && styles.genderIconActive]}>
                        <Ionicons name={item.icon} size={22} color={active ? T.onLime : T.lavenderText} />
                      </View>
                      <Text style={[styles.genderText, active && styles.genderTextActive]}>{item.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Section>
          )}

          {/* الملخص + زرار النشر */}
          <View style={styles.summaryCard}>
            <SoftGradient id="postSummary" from="#E7E2FF" to="#C9C0FF" />
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {title.trim() || "طلبك"}
            </Text>
            <View style={styles.summaryChips}>
              <View style={styles.summaryChip}>
                <Ionicons name="calendar-outline" size={13} color={T.lavenderText} />
                <Text style={styles.summaryChipText}>{summaryDay}</Text>
              </View>
              <View style={styles.summaryChip}>
                <Ionicons name="time-outline" size={13} color={T.lavenderText} />
                <Text style={styles.summaryChipText}>{summaryTime}</Text>
              </View>
              <View style={styles.summaryChip}>
                <Ionicons name="hourglass-outline" size={13} color={T.lavenderText} />
                <Text style={styles.summaryChipText}>
                  {durationHours} {hoursWord(durationHours)}
                </Text>
              </View>
              {budget ? (
                <View style={styles.summaryChip}>
                  <Ionicons name="wallet-outline" size={13} color={T.lavenderText} />
                  <Text style={styles.summaryChipText}>{budget} ج.م</Text>
                </View>
              ) : null}
            </View>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handlePost}
              disabled={loading}
              activeOpacity={0.88}
            >
              {loading ? (
                <ActivityIndicator color={T.onLime} />
              ) : (
                <>
                  <Text style={styles.buttonText}>
                    {isEditing ? "احفظ التعديلات" : isDirectRequest ? "أرسل الطلب" : "انشر الطلب"}
                  </Text>
                  <View style={styles.buttonArrow}>
                    <Ionicons name="arrow-back" size={18} color={T.onLime} />
                  </View>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <MeetingPlacePicker
        visible={showMap}
        onClose={() => setShowMap(false)}
        onConfirm={handlePlaceConfirmed}
        initial={place}
      />

      <CornerBackButton
        height={HEADER_HEIGHT}
        onPress={() => (navigation.canGoBack() ? navigation.goBack() : null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: T.card },
  topBar: { height: HEADER_HEIGHT, justifyContent: "center", paddingHorizontal: Spacing.lg },
  // مسافة كبيرة تحت علشان شريط التنقل العائم ما يغطيش الزرار
  content: { paddingHorizontal: Spacing.lg, paddingBottom: 140 },
  pageTitle: { ...Type.display, color: T.text, textAlign: "right" },
  onLimeText: { color: T.onLime },

  // الكارت المتدرّج اللي فوق
  hero: {
    borderRadius: Radius.xl,
    overflow: "hidden",
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    alignItems: "flex-end",
  },
  heroTitle: { ...Type.title, fontSize: 20, color: T.text, textAlign: "right" },
  heroSub: { ...Type.caption, color: T.textMuted, textAlign: "right", marginTop: 2 },
  flowRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    alignSelf: "stretch",
    marginTop: Spacing.lg,
  },
  flowStep: { alignItems: "center", width: 76 },
  flowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: T.card,
    justifyContent: "center",
    alignItems: "center",
  },
  flowIconActive: { backgroundColor: T.lime },
  flowLabel: { ...Type.caption, fontSize: 11, color: T.text, marginTop: Spacing.xs, textAlign: "center" },
  flowLine: { flex: 1, height: 2, borderRadius: 1, backgroundColor: "rgba(139,124,246,0.25)", marginTop: 19 },

  // القسم: رقم الخطوة + العنوان
  section: { marginBottom: Spacing.xl },
  sectionHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: T.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  stepText: { ...Type.label, color: T.lavenderText },
  sectionTitle: { flex: 1, ...Type.title, fontSize: 17, color: T.text, textAlign: "right" },
  sectionNote: { ...Type.caption, fontSize: 11.5, color: T.lavenderText },
  subLabel: { ...Type.label, color: T.text, textAlign: "right", marginTop: Spacing.lg, marginBottom: Spacing.sm },

  // الخانات: رمادي فاتح على الأبيض
  input: {
    backgroundColor: T.background,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    ...Type.body,
    textAlign: "right",
    color: T.text,
    marginTop: Spacing.sm,
  },
  textArea: { minHeight: 96 },

  // كبسولات العنوان السريعة
  chipsScroll: { flexDirection: "row-reverse", gap: Spacing.sm, paddingVertical: 2 },
  quickChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    backgroundColor: T.lavenderSoft,
  },
  quickChipActive: { backgroundColor: T.lime },
  quickChipText: { ...Type.label, fontSize: 13, color: T.lavenderText },

  // الأيام
  dayChip: {
    width: 66,
    paddingVertical: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: T.background,
    alignItems: "center",
  },
  dayChipOther: { justifyContent: "center", gap: 4 },
  dayChipActive: { backgroundColor: T.lime },
  dayName: { ...Type.caption, fontSize: 11, color: T.textMuted },
  dayNum: { ...Type.title, fontSize: 22, lineHeight: 30, color: T.text },
  dayMonth: { ...Type.caption, fontSize: 10.5, color: T.textMuted },

  // المواعيد الجاهزة: 3 في كل صف
  slotsGrid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: Spacing.sm },
  slot: {
    width: "31.5%",
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "baseline",
    gap: 4,
    paddingVertical: 12,
    borderRadius: Radius.pill,
    backgroundColor: T.background,
  },
  slotActive: { backgroundColor: T.lime },
  slotText: { ...Type.subtitle, color: T.text },
  slotPart: { ...Type.caption, fontSize: 11, color: T.textMuted },
  customTimeBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    alignSelf: "flex-end",
    gap: 6,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  customTimeBtnActive: { backgroundColor: T.lavenderSoft },
  customTimeText: { ...Type.label, fontSize: 12.5, color: T.lavenderText },

  // الوقت اللي بيتكتب باليد
  timeRow: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, marginTop: Spacing.sm },
  timeField: {
    flex: 1,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: T.background,
    borderRadius: Radius.md,
  },
  timeLabel: { ...Type.caption, fontSize: 10.5, color: T.textMuted },
  timeInput: {
    width: "100%",
    paddingVertical: 2,
    color: T.text,
    fontSize: 24,
    fontFamily: Type.display.fontFamily,
    writingDirection: "ltr",
  },
  timeSeparator: { color: T.lavender, fontSize: 24, fontFamily: Type.display.fontFamily },
  periodGroup: {
    flex: 1.15,
    height: 72,
    padding: 4,
    gap: 4,
    backgroundColor: T.background,
    borderRadius: Radius.md,
  },
  periodBtn: { flex: 1, borderRadius: Radius.pill, justifyContent: "center", alignItems: "center" },
  periodBtnActive: { backgroundColor: T.lime },
  periodText: { ...Type.label, fontSize: 12.5, color: T.textMuted },

  // المدة: 5 مربعات جنب بعض
  durationRow: { flexDirection: "row-reverse", gap: Spacing.sm },
  durationTile: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: T.background,
    alignItems: "center",
  },
  durationTileActive: { backgroundColor: T.lime },
  durationNum: { ...Type.title, fontSize: 24, lineHeight: 32, color: T.text },
  durationWord: { ...Type.caption, fontSize: 10.5, color: T.textMuted },

  // المكان: كارت متدرّج فيه رسمة خريطة
  mapTile: {
    flexDirection: "row-reverse",
    alignItems: "center",
    borderRadius: Radius.lg,
    overflow: "hidden",
    padding: Spacing.lg,
    minHeight: 104,
  },
  mapTileText: { flex: 1, alignItems: "flex-end" },
  mapTileTitle: { ...Type.subtitle, color: T.text, textAlign: "right" },
  mapTileSub: { ...Type.caption, color: T.textMuted, textAlign: "right", marginTop: 2 },
  mapArt: { width: 76, height: 76, justifyContent: "center", alignItems: "center" },
  mapHalo: {
    position: "absolute",
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  mapIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: T.card,
    justifyContent: "center",
    alignItems: "center",
  },
  placeCard: {
    flexDirection: "row-reverse",
    gap: Spacing.md,
    backgroundColor: T.lavenderSoft,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  placeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: T.card,
    justifyContent: "center",
    alignItems: "center",
  },
  placeTextWrap: { flex: 1, alignItems: "flex-end" },
  placeName: { ...Type.subtitle, color: T.text, textAlign: "right" },
  placeAddress: { ...Type.caption, color: T.textMuted, marginTop: 2, textAlign: "right" },
  placeActions: { flexDirection: "row-reverse", flexWrap: "wrap", gap: Spacing.xs, marginTop: Spacing.sm },
  placePill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: T.card,
  },
  placePillText: { ...Type.label, fontSize: 12, color: T.lavenderText },

  // الميزانية: رقم كبير في النص + مبالغ جاهزة
  budgetBox: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: T.limeSoft,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.sm,
  },
  budgetInput: {
    minWidth: 90,
    paddingVertical: Spacing.sm,
    fontSize: 34,
    fontFamily: Type.display.fontFamily,
    color: T.text,
  },
  budgetSuffix: { ...Type.subtitle, color: T.textMuted },
  budgetPresets: { flexDirection: "row-reverse", gap: Spacing.sm, marginTop: Spacing.sm },
  presetChip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: Radius.pill,
    backgroundColor: T.background,
  },
  presetChipActive: { backgroundColor: T.lime },
  presetText: { ...Type.label, color: T.text },
  hintRow: { flexDirection: "row-reverse", gap: 6, marginTop: Spacing.md },
  hintText: { flex: 1, ...Type.caption, fontSize: 11.5, lineHeight: 19, color: T.textMuted, textAlign: "right" },

  // تفضيل الجنس: 3 مربعات بأيقونة
  genderRow: { flexDirection: "row-reverse", gap: Spacing.sm },
  genderTile: {
    flex: 1,
    alignItems: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: T.background,
  },
  genderTileActive: { backgroundColor: T.lavenderSoft, borderWidth: 1.5, borderColor: T.lavender },
  genderIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: T.card,
    justifyContent: "center",
    alignItems: "center",
  },
  genderIconActive: { backgroundColor: T.lime },
  genderText: { ...Type.label, color: T.textMuted },
  genderTextActive: { color: T.lavenderText },

  // كارت الملخص: متدرّج بنفسجي وفيه زرار النشر
  summaryCard: {
    borderRadius: Radius.xl,
    overflow: "hidden",
    padding: Spacing.lg,
    alignItems: "flex-end",
  },
  summaryTitle: { ...Type.title, color: T.text, textAlign: "right" },
  summaryChips: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  summaryChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: "rgba(255,255,255,0.7)",
  },
  summaryChipText: { ...Type.caption, fontSize: 11.5, lineHeight: 17, color: T.lavenderText },

  // زرار النشر: ليموني وفيه سهم
  button: {
    alignSelf: "stretch",
    flexDirection: "row-reverse",
    height: 56,
    backgroundColor: T.lime,
    borderRadius: Radius.pill,
    justifyContent: "center",
    alignItems: "center",
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { ...Type.subtitle, color: T.onLime },
  buttonArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
});
