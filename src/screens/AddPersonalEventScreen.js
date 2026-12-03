import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
 
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { usePlanner } from "../context/PlannerContext";
import { DATE_LOCALE } from "../utils/locale";
import BackButton from "../components/shared/BackButton";
import { useAppAlert } from "../context/AlertContext";
import LuxuryTimePickerModal, { isPastTime, to24Hour } from "../components/shared/LuxuryTimePickerModal";
import { AppColors } from "../styles/colors";

// اللون الأساسي للتطبيق (نفس لون باقي الشاشات)
const PRIMARY = AppColors.primary;
const PRIMARY_SOFT = AppColors.primarySoft;

// البلانر بيحفظ الوقت كنص بنظام 24 ساعة ("14:00")، وشاشة اختيار الوقت بتشتغل بنظام 12 ساعة.
// الدالتين دول بيحوّلوا بين الاتنين.
const fromTimeString = (text) => {
  const [h, m] = String(text || "00:00").split(":").map(Number);
  return { hour: h % 12 || 12, minute: m || 0, period: h >= 12 ? "PM" : "AM" };
};
const toTimeString = ({ hour, minute, period }) =>
  `${String(to24Hour(hour, period)).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

// "14:00" → 840 دقيقة من أول اليوم (عشان نقارن البداية بالنهاية)
const toMinutes = (text) => {
  const [h, m] = String(text).split(":").map(Number);
  return h * 60 + m;
};

// "14:00" → "2:00 مساءً"
const formatTime = (text) => {
  const { hour, minute, period } = fromTimeString(text);
  return `${hour}:${String(minute).padStart(2, "0")} ${period === "AM" ? "صباحاً" : "مساءً"}`;
};

export default function AddPersonalEventScreen({ navigation, route }) {
  const { addEvent } = usePlanner();
  const { showAlert } = useAppAlert();

  const today = new Date();
  const todayDay = today.getDate();
  const daysInMonth = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0
  ).getDate();

  // لو البلانر كان واقف على يوم فات، نبدأ من النهارده (مينفعش نضيف موعد في الماضي)
  const initialDay = Math.max(route?.params?.selectedDay ?? todayDay, todayDay);
  const [selectedDay, setSelectedDay] = useState(initialDay);
  // أنهي وقت بنختاره دلوقتي: "start" أو "end" أو null (المودال مقفول)
  const [pickerFor, setPickerFor] = useState(null);
  const selectedDate = new Date(today.getFullYear(), today.getMonth(), selectedDay);
  const isToday = selectedDay === todayDay;

  const [event, setEvent] = useState({
    title: "",
    location: "",
    startTime: "14:00",
    endTime: "16:00",
    notes: "",
    isStrict: false, // false = مرن، true = حجب كامل
  });

  // الوقت اللي شاشة الاختيار تفتح عليه. useMemo عشان يفضل نفس الـ object طول ما الشاشة مفتوحة
  // (لو اتعمل object جديد كل مرة، شاشة الاختيار هترجع لأول اختيار وتمسح اللي اليوزر اختاره)
  const pickerValue = useMemo(
    () => fromTimeString(pickerFor === "end" ? event.endTime : event.startTime),
    [pickerFor, event.startTime, event.endTime]
  );

  const updateField = (field, value) => {
    setEvent((prev) => ({ ...prev, [field]: value }));
  };

  // خيارات سريعة للاختيار المباشر
  const quickTimeSlots = [
    { label: "12:00 - 02:00 م", start: "12:00", end: "14:00" },
    { label: "02:00 - 04:00 م", start: "14:00", end: "16:00" },
    { label: "04:00 - 06:00 م", start: "16:00", end: "18:00" },
    { label: "06:00 - 08:00 م", start: "18:00", end: "20:00" },
    { label: "08:00 - 10:00 م", start: "20:00", end: "22:00" },
  ];

  const handleSelectQuickSlot = (slot) => {
    setEvent((prev) => ({
      ...prev,
      startTime: slot.start,
      endTime: slot.end,
    }));
  };

  const isValid = event.title.trim().length > 0;

  // هل وقت البداية ده فات؟ (بس لو اليوم المختار هو النهارده)
  const isPastStart = (startTime) => {
    const { hour, minute, period } = fromTimeString(startTime);
    return isPastTime(selectedDate, hour, minute, period);
  };

  const handleSave = () => {
    if (!isValid) return;

    if (toMinutes(event.endTime) <= toMinutes(event.startTime)) {
      showAlert("تنبيه", "وقت الانتهاء لازم يكون بعد وقت البداية.", { type: "warning" });
      return;
    }
    if (isPastStart(event.startTime)) {
      showAlert("تنبيه", "وقت البداية قد مضى بالفعل. اختر وقتاً لاحقاً.", { type: "warning" });
      return;
    }

    addEvent({
      ...event,
      day: selectedDay,
      type: "personal",
    });

    navigation.goBack();
  };

  const selectedDateLabel = new Date(
    today.getFullYear(),
    today.getMonth(),
    selectedDay
  ).toLocaleDateString(DATE_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>إضافة موعد شخصي</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* التاريخ المختار */}
        <Text style={styles.label}>التاريخ</Text>
        <View style={styles.dateBox}>
          <Ionicons name="calendar-outline" size={18} color={PRIMARY} />
          <Text style={styles.dateText}>{selectedDateLabel}</Text>
        </View>

        {/* شريط الأيام */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.daysScroll}
          contentContainerStyle={styles.daysScrollContent}
        >
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
            // الأيام اللي فاتت باهتة ومينفعش تتختار
            const isPastDay = day < todayDay;
            return (
              <TouchableOpacity
                key={day}
                style={[
                  styles.dayCircle,
                  selectedDay === day && styles.dayCircleSelected,
                  isPastDay && styles.dayCirclePast,
                ]}
                onPress={() => setSelectedDay(day)}
                disabled={isPastDay}
              >
                <Text
                  style={[
                    styles.dayText,
                    selectedDay === day && styles.dayTextSelected,
                    isPastDay && styles.dayTextPast,
                  ]}
                >
                  {day}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.card}>
          {/* طبيعة الموعد: مرن أم حجب كامل */}
          <Text style={styles.label}>حالة التفرغ واستقبال الشغل</Text>
          <View style={styles.flexibilityContainer}>
            <TouchableOpacity
              style={[
                styles.flexOption,
                !event.isStrict && styles.flexOptionActive,
              ]}
              onPress={() => updateField("isStrict", false)}
            >
              <Ionicons
                name={!event.isStrict ? "checkmark-circle" : "ellipse-outline"}
                size={18}
                color={!event.isStrict ? PRIMARY : "#999"}
              />
              <View style={styles.flexOptionTexts}>
                <Text
                  style={[
                    styles.flexOptionTitle,
                    !event.isStrict && styles.flexOptionTitleActive,
                  ]}
                >
                  موعد مرن (أقبل الشغل)
                </Text>
                <Text style={styles.flexOptionSub}>
                  يظل الوقت متاحاً للعملاء، ويتم تنبيهك عند تعارض حجز لإلغائه أو قبوله.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.flexOption,
                event.isStrict && styles.flexOptionActiveStrict,
              ]}
              onPress={() => updateField("isStrict", true)}
            >
              <Ionicons
                name={event.isStrict ? "lock-closed" : "ellipse-outline"}
                size={18}
                color={event.isStrict ? AppColors.danger : "#999"}
              />
              <View style={styles.flexOptionTexts}>
                <Text
                  style={[
                    styles.flexOptionTitle,
                    event.isStrict && styles.flexOptionTitleStrict,
                  ]}
                >
                  حجب الوقت بالكامل (غير متاح)
                </Text>
                <Text style={styles.flexOptionSub}>
                  سيظهر هذا الوقت باهتاً ومقفولاً للعملاء تماماً (مثل مواعيد الأطباء والسفر).
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* عنوان الموعد */}
          <Text style={styles.label}>عنوان الموعد</Text>
          <View style={styles.roundedInputRow}>
            <MaterialCommunityIcons
              name="calendar-text-outline"
              size={20}
              color={PRIMARY}
            />
            <TextInput
              style={styles.roundedTextInput}
              placeholder="مثال: قراءة كتاب، موعد دكتور، مشوار عائلي"
              placeholderTextColor="#aaa"
              value={event.title}
              onChangeText={(text) => updateField("title", text)}
              textAlign="right"
            />
          </View>

          {/* المكان */}
          <Text style={styles.label}>المكان</Text>
          <View style={styles.roundedInputRow}>
            <Ionicons name="location-outline" size={20} color={PRIMARY} />
            <TextInput
              style={styles.roundedTextInput}
              placeholder="أدخل المكان (اختياري)"
              placeholderTextColor="#aaa"
              value={event.location}
              onChangeText={(text) => updateField("location", text)}
              textAlign="right"
            />
          </View>

          {/* ⏰ التوقيت: تحت بعض وبشكل مدور وانسيابي ⏰ */}
          <Text style={styles.label}>التوقيت</Text>

          {/* فترات سريعة للاختيار */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.quickSlotsScroll}
            contentContainerStyle={styles.quickSlotsContainer}
          >
            {quickTimeSlots.map((slot, index) => {
              const isSelected =
                event.startTime === slot.start && event.endTime === slot.end;
              // لو النهارده، الفترات اللي بدايتها فاتت مقفولة
              const slotIsPast = isPastStart(slot.start);
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.quickSlotChip,
                    isSelected && styles.quickSlotChipSelected,
                    slotIsPast && styles.quickSlotChipPast,
                  ]}
                  onPress={() => handleSelectQuickSlot(slot)}
                  disabled={slotIsPast}
                >
                  <Text
                    style={[
                      styles.quickSlotText,
                      isSelected && styles.quickSlotTextSelected,
                      slotIsPast && styles.dayTextPast,
                    ]}
                  >
                    {slot.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* 1. وقت البدء (من الساعة) - حقل مدور مستقل */}
          <View style={styles.verticalTimeBox}>
            <View style={styles.timeLabelHeader}>
              <Ionicons name="time-outline" size={16} color={PRIMARY} />
              <Text style={styles.timeSubLabel}>من الساعة (البداية):</Text>
            </View>
            {/* الوقت بيتختار من شاشة الاختيار بس (مفيش كتابة)، فمستحيل يبقى غلط */}
            <TouchableOpacity
              style={styles.pillInputContainer}
              onPress={() => setPickerFor("start")}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="اختيار وقت البداية"
            >
              <Text style={styles.pillTimeInput}>{formatTime(event.startTime)}</Text>
            </TouchableOpacity>
          </View>

          {/* 2. وقت الانتهاء (إلى الساعة) - حقل مدور تحته مباشرة */}
          <View style={styles.verticalTimeBox}>
            <View style={styles.timeLabelHeader}>
              <Ionicons name="time" size={16} color={PRIMARY} />
              <Text style={styles.timeSubLabel}>إلى الساعة (الانتهاء):</Text>
            </View>
            <TouchableOpacity
              style={[
                styles.pillInputContainer,
                toMinutes(event.endTime) <= toMinutes(event.startTime) && styles.pillInputError,
              ]}
              onPress={() => setPickerFor("end")}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="اختيار وقت الانتهاء"
            >
              <Text style={styles.pillTimeInput}>{formatTime(event.endTime)}</Text>
            </TouchableOpacity>
            {toMinutes(event.endTime) <= toMinutes(event.startTime) ? (
              <Text style={styles.timeErrorText}>وقت الانتهاء لازم يكون بعد وقت البداية</Text>
            ) : null}
          </View>

          <LuxuryTimePickerModal
            visible={pickerFor !== null}
            onClose={() => setPickerFor(null)}
            title={pickerFor === "end" ? "اختر وقت الانتهاء" : "اختر وقت البداية"}
            value={pickerValue}
            date={selectedDate}
            onConfirm={(value) =>
              updateField(pickerFor === "end" ? "endTime" : "startTime", toTimeString(value))
            }
          />

          {/* ملاحظات */}
          <Text style={styles.label}>ملاحظات</Text>
          <View style={[styles.roundedInputRow, styles.notesRow]}>
            <TextInput
              style={[styles.roundedTextInput, styles.notesInput]}
              placeholder="أي تفاصيل إضافية..."
              placeholderTextColor="#aaa"
              value={event.notes}
              onChangeText={(text) => updateField("notes", text)}
              multiline
              numberOfLines={3}
              textAlign="right"
              textAlignVertical="top"
            />
          </View>
        </View>
      </ScrollView>

      {/* زر الحفظ السفلي */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveButton, !isValid && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={!isValid}
        >
          <Text style={styles.saveButtonText}>حفظ الموعد في البلانر</Text>
        </TouchableOpacity>
      </View>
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
    paddingVertical: 15,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: AppColors.borderMauve,
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#222" },
  content: { padding: 20, paddingBottom: 40 },
  label: {
    fontSize: 13,
    color: "#444",
    marginBottom: 8,
    textAlign: "right",
    fontWeight: "700",
  },
  dateBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 15,
  },
  dateText: {
    fontSize: 14,
    color: "#222",
    marginRight: 8,
    fontWeight: "700",
  },
  daysScroll: { marginBottom: 20 },
  daysScrollContent: { flexDirection: "row-reverse", paddingHorizontal: 2 },
  dayCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
    borderWidth: 1,
    borderColor: "#eee",
  },
  dayCircleSelected: {
    backgroundColor: PRIMARY,
    borderColor: PRIMARY,
  },
  dayText: { fontSize: 14, color: "#555", fontWeight: "600" },
  dayTextSelected: { color: "#fff", fontWeight: "800" },
  // الأيام والفترات اللي فاتت: باهتة ومش بتتضغط
  dayCirclePast: { opacity: 0.35 },
  dayTextPast: { color: "#AAA" },
  quickSlotChipPast: { opacity: 0.4 },

  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
  },

  flexibilityContainer: {
    marginBottom: 16,
    gap: 10,
  },
  flexOption: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    backgroundColor: AppColors.backgroundLavender,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  flexOptionActive: {
    backgroundColor: PRIMARY_SOFT,
    borderColor: AppColors.primaryBorder,
  },
  flexOptionActiveStrict: {
    backgroundColor: AppColors.dangerSoft,
    borderColor: AppColors.dangerBorder,
  },
  flexOptionTexts: { flex: 1, alignItems: "flex-end" },
  flexOptionTitle: { fontSize: 13, fontWeight: "700", color: "#444" },
  flexOptionTitleActive: { color: PRIMARY },
  flexOptionTitleStrict: { color: AppColors.danger },
  flexOptionSub: {
    fontSize: 11,
    color: "#777",
    marginTop: 2,
    textAlign: "right",
    lineHeight: 16,
  },

  /* الحقول العامة بتصميم مدور ناعم */
  roundedInputRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
    backgroundColor: AppColors.white,
    borderRadius: 20,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  roundedTextInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 14,
    color: "#222",
  },

  /* شرائح الاختيار السريع */
  quickSlotsScroll: { marginBottom: 12 },
  quickSlotsContainer: { flexDirection: "row-reverse", gap: 8, paddingVertical: 4 },
  quickSlotChip: {
    backgroundColor: AppColors.backgroundLavender,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
  },
  quickSlotChipSelected: {
    backgroundColor: PRIMARY_SOFT,
    borderColor: PRIMARY,
  },
  quickSlotText: { fontSize: 12, color: "#666", fontWeight: "600" },
  quickSlotTextSelected: { color: PRIMARY, fontWeight: "800" },

  /* ⏰ تنسيقات التوقيت الرأسي والمدور ⏰ */
  verticalTimeBox: {
    marginBottom: 14,
  },
  timeLabelHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  timeSubLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#666",
  },
  pillInputContainer: {
    backgroundColor: AppColors.backgroundLavender,
    borderRadius: 25, // تصميم بيضاوي/مدور بالكامل
    borderWidth: 1.5,
    borderColor: AppColors.borderMauve,
    paddingHorizontal: 16,
    height: 48,
    justifyContent: "center",
  },
  pillInputError: { borderColor: AppColors.danger },
  timeErrorText: { fontSize: 11.5, color: AppColors.danger, marginTop: 6, textAlign: "right", fontWeight: "600" },
  pillTimeInput: {
    fontSize: 16,
    fontWeight: "800",
    color: PRIMARY,
    textAlign: "center", // توسط الرقم بدقة لمنع خروجه خارج الإطار
    writingDirection: "ltr",
  },

  notesRow: { alignItems: "flex-start", paddingVertical: 4, borderRadius: 16 },
  notesInput: { minHeight: 70, paddingTop: 10 },

  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 10,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: AppColors.borderMauve,
  },
  saveButton: {
    backgroundColor: PRIMARY,
    borderRadius: 25, // زر مدور متناسق مع الحقول
    paddingVertical: 15,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  saveButtonDisabled: { backgroundColor: "#D9B8BE" },
  saveButtonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});