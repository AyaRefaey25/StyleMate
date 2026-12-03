import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TrialColors as C } from "../../styles/colors";
import { Spacing, Radius, Type } from "../../styles/design";
import SoftGradient from "../ui/SoftGradient";

const MONTH_NAMES = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];

const WEEKDAYS = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];

export default function LuxuryDatePickerModal({
  visible,
  onClose,
  selectedDate,
  onSelectDate,
}) {
  const baseDate = selectedDate ? new Date(selectedDate) : new Date();
  const [viewYear, setViewYear] = useState(baseDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(baseDate.getMonth());

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 = الأحد

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayPress = (dayNum) => {
    const newDate = new Date(viewYear, viewMonth, dayNum);
    onSelectDate(newDate);
    onClose();
  };

  // توليد مربعات التقويم
  const calendarCells = [];
  for (let i = 0; i < firstDayIndex; i++) {
    calendarCells.push(<View key={`empty-${i}`} style={styles.dayCell} />);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const currentCellDate = new Date(viewYear, viewMonth, day);
    currentCellDate.setHours(0, 0, 0, 0);

    const isPast = currentCellDate < today;
    const isToday = currentCellDate.getTime() === today.getTime();
    const isSelected =
      selectedDate &&
      new Date(selectedDate).getFullYear() === viewYear &&
      new Date(selectedDate).getMonth() === viewMonth &&
      new Date(selectedDate).getDate() === day;

    calendarCells.push(
      <TouchableOpacity
        key={`day-${day}`}
        disabled={isPast}
        onPress={() => handleDayPress(day)}
        style={[
          styles.dayCell,
          isToday && !isSelected && styles.dayCellToday,
          isSelected && styles.dayCellSelected,
          isPast && styles.dayCellDisabled,
        ]}
        activeOpacity={0.7}
      >
        <Text
          style={[
            styles.dayNumText,
            isSelected && styles.dayNumTextSelected,
            isPast && styles.dayNumTextDisabled,
          ]}
        >
          {day}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.calendarCard} onPress={(e) => e.stopPropagation()}>
          {/* رأس التقويم والتنقل بين الشهور */}
          <View style={styles.monthNavRow}>
            <SoftGradient id="calHead" from="#EFEBFF" to="#F8FCE9" />
            <TouchableOpacity onPress={prevMonth} style={styles.navBtn} activeOpacity={0.7}>
              <Ionicons name="chevron-forward" size={18} color={C.text} />
            </TouchableOpacity>

            <Text style={styles.monthYearTitle}>
              {MONTH_NAMES[viewMonth]} {viewYear}
            </Text>

            <TouchableOpacity onPress={nextMonth} style={styles.navBtn} activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={18} color={C.text} />
            </TouchableOpacity>
          </View>

          {/* أسماء الأيام */}
          <View style={styles.weekHeader}>
            {WEEKDAYS.map((w, idx) => (
              <Text key={idx} style={styles.weekDayLabel}>{w}</Text>
            ))}
          </View>

          {/* شبكة الأيام */}
          <View style={styles.grid}>{calendarCells}</View>

          {/* زر إغلاق ناعم */}
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.closeBtnText}>إغلاق</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// كل خانة = سُبع العرض بالظبط، علشان الصف الأخير ما يتفرشخش
const CELL = "14.2857%";

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(20, 20, 22, 0.35)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  calendarCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: C.card,
    borderRadius: Radius.xl,
    padding: Spacing.md,
  },
  // رأس الشهر: كارت متدرّج فيه السهمين واسم الشهر
  monthNavRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: Radius.lg,
    overflow: "hidden",
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  monthYearTitle: { ...Type.title, color: C.text },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
  },
  weekHeader: { flexDirection: "row-reverse", marginBottom: Spacing.xs },
  weekDayLabel: {
    width: CELL,
    textAlign: "center",
    ...Type.caption,
    color: C.lavenderText,
  },
  grid: { flexDirection: "row-reverse", flexWrap: "wrap" },
  dayCell: {
    width: CELL,
    aspectRatio: 1,
    borderRadius: Radius.pill,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 2,
  },
  dayCellToday: { borderWidth: 1.5, borderColor: C.lavender },
  dayCellSelected: { backgroundColor: C.lime },
  dayCellDisabled: { opacity: 0.3 },
  dayNumText: { ...Type.label, fontSize: 15, color: C.text },
  dayNumTextSelected: { color: C.onLime },
  dayNumTextDisabled: { color: C.textMuted },
  closeBtn: {
    marginTop: Spacing.md,
    alignSelf: "stretch",
    alignItems: "center",
    paddingVertical: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: C.background,
  },
  closeBtnText: { ...Type.label, color: C.text },
});
