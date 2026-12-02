import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Modal, TouchableOpacity, Pressable } from "react-native";
import { AppColors } from "../../styles/colors";

/**
 * اختيار وقت بنفس شكل LuxuryDatePickerModal.
 * اليوزر بيختار من أزرار بس (مفيش كتابة)، فمستحيل يدخل ساعة 15 أو دقيقة 75.
 * ولو اليوم المختار هو النهارده، الأوقات اللي فاتت بتبقى مقفولة.
 *
 * props:
 *  - visible, onClose
 *  - value: { hour: 1..12, minute: 0|15|30|45, period: "AM"|"PM" }
 *  - onConfirm(value)
 *  - date: اليوم المختار للحجز (عشان نعرف نقفل الأوقات اللي فاتت)
 *  - title: عنوان المودال (اختياري، الافتراضي "اختر موعد البدء")
 */

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = [0, 15, 30, 45];
const PERIODS = [
  { value: "AM", label: "صباحاً" },
  { value: "PM", label: "مساءً" },
];

const pad = (n) => String(n).padStart(2, "0");

// تحويل من نظام 12 ساعة لـ 24 ساعة: 12 صباحاً = 0، و12 مساءً = 12
export const to24Hour = (hour, period) => (hour % 12) + (period === "PM" ? 12 : 0);

// هل الوقت ده فات؟ (بس لو اليوم المختار هو النهارده)
export const isPastTime = (date, hour, minute, period) => {
  const candidate = new Date(date);
  candidate.setHours(to24Hour(hour, period), minute, 0, 0);
  return candidate.getTime() <= Date.now();
};

export default function LuxuryTimePickerModal({ visible, onClose, value, onConfirm, date, title = "اختر موعد البدء" }) {
  const [draft, setDraft] = useState(value);

  // كل ما المودال يفتح، يبدأ من الوقت المختار حالياً
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  const update = (changes) => setDraft((current) => ({ ...current, ...changes }));
  const draftIsPast = isPastTime(date, draft.hour, draft.minute, draft.period);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.preview}>
            {draft.hour}:{pad(draft.minute)} {draft.period === "AM" ? "صباحاً" : "مساءً"}
          </Text>

          <View style={styles.periodRow}>
            {PERIODS.map((p) => {
              const active = draft.period === p.value;
              return (
                <TouchableOpacity
                  key={p.value}
                  style={[styles.periodBtn, active && styles.selected]}
                  onPress={() => update({ period: p.value })}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.optionText, active && styles.selectedText]}>{p.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>الساعة</Text>
          <View style={styles.grid}>
            {HOURS.map((h) => {
              const active = draft.hour === h;
              // الساعة مقفولة لو كل دقايقها فاتت
              const disabled = isPastTime(date, h, 45, draft.period);
              return (
                <TouchableOpacity
                  key={h}
                  disabled={disabled}
                  style={[styles.cell, active && styles.selected, disabled && styles.disabled]}
                  onPress={() => update({ hour: h })}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.optionText, active && styles.selectedText]}>{h}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>الدقائق</Text>
          <View style={styles.minutesRow}>
            {MINUTES.map((m) => {
              const active = draft.minute === m;
              const disabled = isPastTime(date, draft.hour, m, draft.period);
              return (
                <TouchableOpacity
                  key={m}
                  disabled={disabled}
                  style={[styles.minuteBtn, active && styles.selected, disabled && styles.disabled]}
                  onPress={() => update({ minute: m })}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.optionText, active && styles.selectedText]}>{pad(m)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {draftIsPast && <Text style={styles.pastHint}>هذا الوقت مرّ بالفعل، اختر وقتاً لاحقاً.</Text>}

          <TouchableOpacity
            style={[styles.confirmBtn, draftIsPast && styles.confirmDisabled]}
            disabled={draftIsPast}
            onPress={() => {
              onConfirm(draft);
              onClose();
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.confirmText}>تأكيد الموعد</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.closeText}>إغلاق</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const BURGUNDY = AppColors.primary;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(31, 26, 27, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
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
  title: { fontSize: 16, fontWeight: "800", color: BURGUNDY, textAlign: "center" },
  preview: { fontSize: 26, fontWeight: "900", color: AppColors.text, textAlign: "center", marginVertical: 10 },
  periodRow: { flexDirection: "row-reverse", gap: 10, marginBottom: 6 },
  periodBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: AppColors.primaryLight,
    alignItems: "center",
  },
  sectionLabel: { fontSize: 12, fontWeight: "700", color: AppColors.goldDark, textAlign: "right", marginTop: 12, marginBottom: 6 },
  grid: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  cell: {
    width: "15%",
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: AppColors.surfaceSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  minutesRow: { flexDirection: "row-reverse", gap: 8 },
  minuteBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: AppColors.surfaceSoft,
    alignItems: "center",
  },
  selected: { backgroundColor: BURGUNDY },
  disabled: { opacity: 0.25 },
  optionText: { fontSize: 14, fontWeight: "700", color: AppColors.text },
  selectedText: { color: AppColors.white, fontWeight: "900" },
  pastHint: { marginTop: 12, fontSize: 12, color: AppColors.dangerDark, textAlign: "center" },
  confirmBtn: {
    marginTop: 16,
    backgroundColor: BURGUNDY,
    borderRadius: 16,
    paddingVertical: 13,
    alignItems: "center",
  },
  confirmDisabled: { opacity: 0.4 },
  confirmText: { color: AppColors.white, fontSize: 15, fontWeight: "800" },
  closeBtn: { marginTop: 8, alignSelf: "center", paddingVertical: 6, paddingHorizontal: 24 },
  closeText: { color: AppColors.textMuted, fontSize: 13, fontWeight: "700" },
});
