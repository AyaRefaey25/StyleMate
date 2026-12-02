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
import { AppColors } from "../../styles/colors";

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
            <TouchableOpacity onPress={prevMonth} style={styles.navBtn} activeOpacity={0.7}>
              <Ionicons name="chevron-forward" size={18} color={AppColors.primary} />
            </TouchableOpacity>

            <Text style={styles.monthYearTitle}>
              {MONTH_NAMES[viewMonth]} {viewYear}
            </Text>

            <TouchableOpacity onPress={nextMonth} style={styles.navBtn} activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={18} color={AppColors.primary} />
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

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(31, 26, 27, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  calendarCard: {
    width: "100%",
    maxWidth: 350,
    backgroundColor: AppColors.white,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  monthNavRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  monthYearTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: AppColors.primary, // Burgundy الفاخر
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AppColors.primaryLight,
    justifyContent: "center",
    alignItems: "center",
  },
  weekHeader: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: AppColors.surfaceSoft,
    paddingBottom: 8,
    marginBottom: 8,
  },
  weekDayLabel: {
    width: 38,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: AppColors.goldDark, // ذهبي دافئ
  },
  grid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  dayCell: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 3,
  },
  dayCellSelected: {
    backgroundColor: AppColors.primary,
    elevation: 2,
    shadowColor: AppColors.primary,
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  dayCellDisabled: {
    opacity: 0.25,
  },
  dayNumText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: AppColors.text,
  },
  dayNumTextSelected: {
    color: AppColors.white,
    fontWeight: "900",
  },
  dayNumTextDisabled: {
    color: AppColors.placeholder,
  },
  closeBtn: {
    marginTop: 16,
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 24,
  },
  closeBtnText: {
    color: AppColors.textMuted,
    fontSize: 13,
    fontWeight: "700",
  },
});