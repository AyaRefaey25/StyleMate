import React, { useMemo, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { AppColors } from "../../styles/colors";

const WEEKDAYS = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

const MONTH_NAMES = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];

export default function DaySelector({ daysInMonth, selectedDay, onSelectDay }) {
  const scrollRef = useRef(null);
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  // بناء قائمة الأيام بدءاً من اليوم الحالي وحتى نهاية الشهر
  const daysList = useMemo(() => {
    const list = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(currentYear, currentMonth, day);
      const isPast = day < today.getDate();
      list.push({
        dayNumber: day,
        weekday: WEEKDAYS[dateObj.getDay()],
        isPast,
      });
    }
    return list;
  }, [daysInMonth, currentYear, currentMonth, today]);

  // تمرير تلقائي للأمام إلى اليوم الحالي عند فتح الشاشة
  useEffect(() => {
    const activeIndex = daysList.findIndex((d) => d.dayNumber === selectedDay);
    if (activeIndex > 2 && scrollRef.current) {
      setTimeout(() => {
        scrollRef.current?.scrollTo({
          x: (activeIndex - 2) * 62,
          animated: true,
        });
      }, 200);
    }
  }, []);

  return (
    <View style={styles.container}>
      {/* اسم الشهر والسنة الحالية */}
      <View style={styles.monthHeader}>
        <Text style={styles.monthText}>
          {MONTH_NAMES[currentMonth]} {currentYear}
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollList}
      >
        {daysList.map((item) => {
          const isSelected = selectedDay === item.dayNumber;
          const disabled = item.isPast;

          return (
            <TouchableOpacity
              key={item.dayNumber}
              activeOpacity={0.8}
              disabled={disabled}
              onPress={() => onSelectDay(item.dayNumber)}
              style={[
                styles.dayCard,
                isSelected && styles.dayCardSelected,
                disabled && styles.dayCardDisabled,
              ]}
            >
              <Text
                style={[
                  styles.weekdayText,
                  isSelected && styles.weekdayTextSelected,
                  disabled && styles.disabledText,
                ]}
              >
                {item.weekday}
              </Text>

              <Text
                style={[
                  styles.dayNum,
                  isSelected && styles.dayNumSelected,
                  disabled && styles.disabledText,
                ]}
              >
                {item.dayNumber}
              </Text>

              {isSelected && <View style={styles.activeDot} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 4,
  },
  monthHeader: {
    paddingHorizontal: 8,
    paddingBottom: 10,
    alignItems: "flex-end",
  },
  monthText: {
    fontSize: 13,
    fontWeight: "800",
    color: AppColors.primary, // Burgundy الفاخر
  },
  scrollList: {
    flexDirection: "row-reverse",
    gap: 8,
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  dayCard: {
    width: 54,
    height: 74,
    borderRadius: 16,
    backgroundColor: AppColors.white,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    justifyContent: "center",
    alignItems: "center",
    gap: 3,
  },
  dayCardSelected: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  dayCardDisabled: {
    backgroundColor: AppColors.surfaceSoft,
    borderColor: AppColors.border,
    opacity: 0.45,
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: "700",
    color: AppColors.textMuted,
  },
  weekdayTextSelected: {
    color: AppColors.primarySoft,
  },
  dayNum: {
    fontSize: 16.5,
    fontWeight: "900",
    color: AppColors.text,
  },
  dayNumSelected: {
    color: AppColors.white,
  },
  disabledText: {
    color: AppColors.placeholder,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: AppColors.gold,
    marginTop: 1,
  },
});