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

// طول العنوان اللي فوق، وزرار الرجوع اللي في الركن بياخد نفس الطول
const HEADER_HEIGHT = 70;

// ألوان الشاشة من التصميم الجديد (T = ألوان التصميم الجديد، C = الأسامي القديمة اللي الكود بيستخدمها)
const C = {
  primary: T.ink,
  primaryDark: T.ink,
  bg: T.card,
  card: T.background,
  field: T.card,
  text: T.text,
  muted: T.textMuted,
  border: T.card,
};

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

function FormCard({ icon, title, tone = "white", children, style }) {
  // ألوان الكارت: رمادي فاتح (العادي)، بنفسجي فاتح (المكان)، أسود (الوقت)
  const tones = {
    white: { bg: T.background, bubble: T.card, icon: T.ink, title: T.text },
    beige: { bg: T.background, bubble: T.card, icon: T.ink, title: T.text },
    mauve: { bg: T.lavenderSoft, bubble: T.card, icon: T.lavenderText, title: T.text },
    dark: { bg: T.ink, bubble: "rgba(255,255,255,0.12)", icon: T.lime, title: T.card },
  }[tone];

  return (
    <View style={[styles.card, { backgroundColor: tones.bg }, tone === "dark" && styles.cardDark, style]}>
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
        "اختار ميعاد أبعد",
        sessionStart.getTime() < Date.now()
          ? "الميعاد ده فات بالفعل. اختار يوم وساعة جايين."
          : `الميعاد قريب أوي. اختار ميعاد بعد ${MIN_LEAD_MINUTES} دقيقة على الأقل، عشان المرافقين يلحقوا يبعتوا عروضهم وإنت تلحق تختار.`,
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

  const formattedDate = selectedDate.toLocaleDateString(DATE_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* العنوان ثابت فوق، وسايب مكان لزرار الرجوع اللي في الركن */}
      <View style={[styles.topBar, { paddingRight: CORNER_BLOB_WIDTH }]}>
        <Text style={styles.pageTitle} numberOfLines={1} adjustsFontSizeToFit>
          {isEditing
            ? "تعديل الطلب"
            : isDirectRequest
            ? "طلب مرافقة خاص"
            : "طلب مرافقة جديد"}
        </Text>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        >
          <Text style={styles.pageSubtitle}>
            {isEditing
              ? "حدّث تفاصيل طلبك قبل استلام العروض"
              : isDirectRequest
              ? `طلب مخصص سيصل مباشرة إلى ${targetStylistName || "المنسق"}`
              : "انشر طلبك من هنا"}
          </Text>

          {/* العنوان */}
          <FormCard icon="create-outline" title="عنوان الطلب *">
            <TextInput
              placeholder="مثال: مرافقة لاختيار فستان حفل تخرج"
              placeholderTextColor={C.muted}
              value={title}
              onChangeText={setTitle}
              style={styles.input}
              returnKeyType="next"
            />
          </FormCard>

          {/* التفاصيل */}
          <FormCard icon="document-text-outline" title="تفاصيل إضافية عن المناسبة">
            <TextInput
              multiline
              textAlignVertical="top"
              placeholder="اكتب أي تفاصيل تساعد المنسق (المناسبة، الألوان، الستايل المطلوب)..."
              placeholderTextColor={C.muted}
              value={description}
              onChangeText={setDescription}
              style={[styles.input, styles.textArea]}
            />
          </FormCard>

          {/* مكان اللقاء */}
          <FormCard icon="location-outline" title="مكان اللقاء" tone="mauve">
            {place ? (
              <View style={styles.placeCard}>
                <View style={styles.placeIcon}>
                  <Ionicons name="location" size={20} color={T.lavenderText} />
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
                      <Text style={[styles.placeActionText, { color: AppColors.dangerDark }]}>إزالة</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : (
              <>
                <TouchableOpacity style={styles.mapBtn} onPress={() => setShowMap(true)} activeOpacity={0.88}>
                  <Ionicons name="map-outline" size={20} color={AppColors.white} />
                  <Text style={styles.mapBtnText}>اختار مكان اللقاء من الخريطة</Text>
                </TouchableOpacity>
                <Text style={styles.orText}>أو اكتب العنوان</Text>
                <TextInput
                  placeholder="مثال: مول العرب ، جنينة مول ، شارع التسعين"
                  placeholderTextColor={C.muted}
                  value={manualLocation}
                  onChangeText={setManualLocation}
                  style={[styles.input, styles.inputOnTint]}
                />
              </>
            )}
          </FormCard>

          {/* اليوم */}
          <FormCard icon="calendar-outline" title="يوم الجلسة" tone="beige">
            <TouchableOpacity style={styles.dateSelector} onPress={() => setShowDatePicker(true)} activeOpacity={0.85}>
              <Ionicons name="chevron-back" size={18} color={C.muted} />
              <View style={styles.dateTextGroup}>
                <Text style={styles.dateValue}>{formattedDate}</Text>
                <Text style={styles.dateHint}>اختار اليوم</Text>
              </View>
            </TouchableOpacity>
            <LuxuryDatePickerModal
              visible={showDatePicker}
              onClose={() => setShowDatePicker(false)}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />
          </FormCard>

          {/* الوقت (كارت داكن) */}
          <FormCard icon="time-outline" title="وقت بدء الجلسة" tone="dark">
            <View style={styles.timeRow}>
              <View style={styles.timeField}>
                <Text style={styles.timeLabel}>الساعة</Text>
                <TextInput
                  value={hour}
                  onChangeText={(v) => setHour(normalizeTimeDigits(v))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="4"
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

          <FormCard icon="hourglass-outline" title="مدة الجلسة المتوقعة" tone="beige">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.durationChipsRow}
            >
              {DURATION_OPTIONS.map((option) => {
                const active = durationHours === option.hours;
                return (
                  <TouchableOpacity
                    key={option.hours}
                    style={[styles.durationChip, active && styles.durationChipActive]}
                    onPress={() => setDurationHours(option.hours)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </FormCard>

          {/* الميزانية */}
          <FormCard icon="pricetag-outline" title="الميزانية المقترحة" tone="beige">
            <View style={styles.budgetWrap}>
              <Text style={styles.budgetSuffix}>ج.م</Text>
              <TextInput
                placeholder="الحد الأدنى 100"
                placeholderTextColor={C.muted}
                keyboardType="numeric"
                value={budget}
                onChangeText={(v) => setBudget(toEnglishDigits(v).replace(/[^0-9]/g, ""))}
                style={styles.budgetInput}
              />
            </View>
            {/* توضيح: الميزانية للطلب كله، والمرافق ممكن يبعت عرض بسعر أعلى */}
            <Text style={styles.budgetHint}>
              الميزانية للطلب كله وليست سعر الساعة. لكل مرافق سعر ساعة خاص به، ولو ميزانيتك أقل منه قد تصلك عروض أقل أو بسعر أعلى من ميزانيتك.
            </Text>
          </FormCard>

          {/* تفضيل الجنس */}
          {!isDirectRequest && (
            <FormCard icon="people-outline" title="تفضيل جنس خبير المظهر">
              <View style={styles.chipsRow}>
                {[
                  { id: "any", label: "الكل متاح" },
                  { id: "female", label: "امرأة" },
                  { id: "male", label: "رجل" },
                ].map((item) => {
                  const active = preferredGender === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.chipBtn, active && styles.chipBtnActive]}
                      onPress={() => setPreferredGender(item.id)}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </FormCard>
          )}

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handlePost}
            disabled={loading}
            activeOpacity={0.88}
          >
            {loading ? (
              <ActivityIndicator color={T.onLime} />
            ) : (
              <Text style={styles.buttonText}>
                {isEditing
                  ? "حفظ تعديلات الطلب"
                  : isDirectRequest
                  ? "إرسال الطلب للمنسق الآن"
                  : "نشر الطلب الآن"}
              </Text>
            )}
          </TouchableOpacity>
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
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl },

  pageTitle: { ...Type.display, color: T.text, textAlign: "right" },
  pageSubtitle: {
    ...Type.caption,
    color: T.textMuted,
    textAlign: "right",
    marginBottom: Spacing.lg,
  },

  // الكارت: رمادي فاتح، مدور، من غير حدود ولا ظل (اللون بييجي من tone)
  card: {
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  cardDark: {},
  cardHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  iconBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  cardTitle: { flex: 1, ...Type.subtitle, textAlign: "right" },

  // الخانات: بيضا جوه الكارت الرمادي
  input: {
    backgroundColor: T.card,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 13,
    ...Type.body,
    textAlign: "right",
    color: T.text,
  },
  inputOnTint: { backgroundColor: T.card },
  textArea: { minHeight: 92 },

  mapBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    height: 52,
    borderRadius: Radius.pill,
    backgroundColor: T.ink,
  },
  mapBtnText: { ...Type.label, color: T.card },
  orText: {
    ...Type.caption,
    textAlign: "center",
    color: T.textMuted,
    marginVertical: Spacing.sm,
  },
  placeCard: {
    flexDirection: "row-reverse",
    gap: Spacing.md,
    backgroundColor: T.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  placeIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: T.lavenderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  placeTextWrap: { flex: 1, alignItems: "flex-end" },
  placeName: { ...Type.subtitle, color: T.text, textAlign: "right" },
  placeAddress: { ...Type.caption, color: T.textMuted, marginTop: 2, textAlign: "right" },
  placeActions: { flexDirection: "row-reverse", alignItems: "center", gap: Spacing.sm, marginTop: Spacing.sm },
  placeActionText: { ...Type.label, fontSize: 12, color: T.lavenderText },
  placeDot: { color: T.textMuted, fontSize: 10 },

  dateSelector: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: T.card,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  dateTextGroup: { flex: 1, alignItems: "flex-end" },
  dateValue: { ...Type.subtitle, color: T.text, textAlign: "right" },
  dateHint: { ...Type.caption, color: T.textMuted, textAlign: "right" },

  // كارت الوقت الأسود: الخانات شفافة، والصباحاً/مساءً المختار ليموني
  timeRow: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
  timeField: {
    flex: 1,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.10)",
    borderRadius: Radius.md,
  },
  timeLabel: { ...Type.caption, fontSize: 10.5, color: T.textOnInkMuted },
  timeInput: {
    width: "100%",
    paddingVertical: 2,
    color: T.card,
    fontSize: 24,
    fontFamily: Type.display.fontFamily,
    writingDirection: "ltr",
  },
  timeSeparator: { color: T.lime, fontSize: 24, fontFamily: Type.display.fontFamily },
  periodGroup: {
    flex: 1.15,
    height: 72,
    padding: 4,
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.10)",
    borderRadius: Radius.md,
  },
  periodBtn: { flex: 1, borderRadius: Radius.pill, justifyContent: "center", alignItems: "center" },
  periodBtnActive: { backgroundColor: T.lime },
  periodText: { ...Type.label, fontSize: 12.5, color: T.textOnInkMuted },
  periodTextActive: { color: T.onLime },

  budgetWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.card,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
  },
  budgetInput: {
    flex: 1,
    paddingVertical: Spacing.md,
    fontSize: 20,
    fontFamily: Type.title.fontFamily,
    color: T.text,
    textAlign: "right",
  },
  budgetSuffix: { ...Type.label, color: T.textMuted, marginRight: Spacing.sm },
  budgetHint: { ...Type.caption, fontSize: 11.5, lineHeight: 19, color: T.textMuted, marginTop: Spacing.sm, textAlign: "right" },

  // الاختيارات (المدة والجنس): بيضا، والمختار ليموني
  chipsRow: { flexDirection: "row-reverse", gap: Spacing.sm },
  durationChipsRow: { flexDirection: "row-reverse", gap: Spacing.sm, paddingVertical: 2 },
  durationChip: {
    minWidth: 86,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: T.card,
    borderRadius: Radius.pill,
    alignItems: "center",
  },
  durationChipActive: { backgroundColor: T.lime },
  chipBtn: {
    flex: 1,
    paddingVertical: Spacing.md,
    backgroundColor: T.card,
    borderRadius: Radius.pill,
    alignItems: "center",
  },
  chipBtnActive: { backgroundColor: T.lime },
  chipText: { ...Type.label, fontSize: 12.5, color: T.textMuted },
  chipTextActive: { color: T.onLime },

  // زرار النشر: ليموني
  button: {
    height: 56,
    backgroundColor: T.lime,
    borderRadius: Radius.pill,
    justifyContent: "center",
    alignItems: "center",
    marginTop: Spacing.sm,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { ...Type.subtitle, color: T.onLime },
});
