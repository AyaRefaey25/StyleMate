import React, { useState } from "react";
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

export default function AddPersonalEventScreen({ navigation, route }) {
  const { addEvent } = usePlanner();

  const today = new Date();
  const daysInMonth = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0
  ).getDate();

  const initialDay = route?.params?.selectedDay ?? today.getDate();
  const [selectedDay, setSelectedDay] = useState(initialDay);

  const [event, setEvent] = useState({
    title: "",
    location: "",
    startTime: "14:00",
    endTime: "16:00",
    notes: "",
    isStrict: false, // false = مرن، true = حجب كامل
  });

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

  const handleSave = () => {
    if (!isValid) return;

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
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-forward" size={24} color="#222" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>إضافة موعد شخصي</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* التاريخ المختار */}
        <Text style={styles.label}>التاريخ</Text>
        <View style={styles.dateBox}>
          <Ionicons name="calendar-outline" size={18} color="#A82D60" />
          <Text style={styles.dateText}>{selectedDateLabel}</Text>
        </View>

        {/* شريط الأيام */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.daysScroll}
          contentContainerStyle={styles.daysScrollContent}
        >
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => (
            <TouchableOpacity
              key={day}
              style={[
                styles.dayCircle,
                selectedDay === day && styles.dayCircleSelected,
              ]}
              onPress={() => setSelectedDay(day)}
            >
              <Text
                style={[
                  styles.dayText,
                  selectedDay === day && styles.dayTextSelected,
                ]}
              >
                {day}
              </Text>
            </TouchableOpacity>
          ))}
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
                color={!event.isStrict ? "#A82D60" : "#999"}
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
                color={event.isStrict ? "#DC2626" : "#999"}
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
              color="#A82D60"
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
            <Ionicons name="location-outline" size={20} color="#A82D60" />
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
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.quickSlotChip,
                    isSelected && styles.quickSlotChipSelected,
                  ]}
                  onPress={() => handleSelectQuickSlot(slot)}
                >
                  <Text
                    style={[
                      styles.quickSlotText,
                      isSelected && styles.quickSlotTextSelected,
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
              <Ionicons name="time-outline" size={16} color="#A82D60" />
              <Text style={styles.timeSubLabel}>من الساعة (البداية):</Text>
            </View>
            <View style={styles.pillInputContainer}>
              <TextInput
                style={styles.pillTimeInput}
                placeholder="مثال: 14:00"
                placeholderTextColor="#bbb"
                value={event.startTime}
                onChangeText={(text) => updateField("startTime", text)}
                maxLength={5}
                keyboardType="numbers-and-punctuation"
              />
            </View>
          </View>

          {/* 2. وقت الانتهاء (إلى الساعة) - حقل مدور تحته مباشرة */}
          <View style={styles.verticalTimeBox}>
            <View style={styles.timeLabelHeader}>
              <Ionicons name="time" size={16} color="#A82D60" />
              <Text style={styles.timeSubLabel}>إلى الساعة (الانتهاء):</Text>
            </View>
            <View style={styles.pillInputContainer}>
              <TextInput
                style={styles.pillTimeInput}
                placeholder="مثال: 16:00"
                placeholderTextColor="#bbb"
                value={event.endTime}
                onChangeText={(text) => updateField("endTime", text)}
                maxLength={5}
                keyboardType="numbers-and-punctuation"
              />
            </View>
          </View>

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
  container: { flex: 1, backgroundColor: "#FAF8FC" },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0EEF4",
  },
  backButton: { padding: 5 },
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
    borderColor: "#F0EAF1",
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
    backgroundColor: "#A82D60",
    borderColor: "#A82D60",
  },
  dayText: { fontSize: 14, color: "#555", fontWeight: "600" },
  dayTextSelected: { color: "#fff", fontWeight: "800" },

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
    borderColor: "#F3EFF5",
  },

  flexibilityContainer: {
    marginBottom: 16,
    gap: 10,
  },
  flexOption: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    backgroundColor: "#FAF9FC",
    borderWidth: 1,
    borderColor: "#EAE7EE",
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  flexOptionActive: {
    backgroundColor: "#FDF0F5",
    borderColor: "#F5BCD5",
  },
  flexOptionActiveStrict: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
  },
  flexOptionTexts: { flex: 1, alignItems: "flex-end" },
  flexOptionTitle: { fontSize: 13, fontWeight: "700", color: "#444" },
  flexOptionTitleActive: { color: "#A82D60" },
  flexOptionTitleStrict: { color: "#DC2626" },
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
    borderColor: "#ECE8EF",
    backgroundColor: "#FCFBFC",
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
    backgroundColor: "#FAF9FC",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ECE8EF",
  },
  quickSlotChipSelected: {
    backgroundColor: "#FDF0F5",
    borderColor: "#A82D60",
  },
  quickSlotText: { fontSize: 12, color: "#666", fontWeight: "600" },
  quickSlotTextSelected: { color: "#A82D60", fontWeight: "800" },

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
    backgroundColor: "#FAF9FC",
    borderRadius: 25, // تصميم بيضاوي/مدور بالكامل
    borderWidth: 1.5,
    borderColor: "#ECE8EF",
    paddingHorizontal: 16,
    height: 48,
    justifyContent: "center",
  },
  pillTimeInput: {
    fontSize: 16,
    fontWeight: "800",
    color: "#A82D60",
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
    borderTopColor: "#F0EEF4",
  },
  saveButton: {
    backgroundColor: "#A82D60",
    borderRadius: 25, // زر مدور متناسق مع الحقول
    paddingVertical: 15,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  saveButtonDisabled: { backgroundColor: "#ECC9D7" },
  saveButtonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});