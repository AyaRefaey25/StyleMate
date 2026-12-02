import React, { useState, useMemo, useCallback, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Image,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import useFocusRefresh from "../hooks/useFocusRefresh";

import BookingCard from "../components/Planner/BookingCard";
import { usePlanner } from "../context/PlannerContext";
import { useBooking } from "../context/BookingContext";
import { AuthContext } from "../context/AuthContext";
import { useAppAlert } from "../context/AlertContext";
import { getPlannerEventsLocal } from "../utils/outfitStorage";
import axiosInstance from "../liv/axios";
import BackButton from "../components/shared/BackButton";
import { AppColors } from "../styles/colors";

const { width } = Dimensions.get("window");
const CELL_SIZE = (width - 32) / 7;

const WEEKDAYS = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const MONTH_NAMES = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];

const isSameDay = (dateInput, targetDate) => {
  if (!dateInput || !targetDate) return false;
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === targetDate.getFullYear() &&
    d.getMonth() === targetDate.getMonth() &&
    d.getDate() === targetDate.getDate()
  );
};

const getValidDate = (dateInput) => {
  if (!dateInput) return null;
  const date = new Date(dateInput);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getBookingStatusLabel = (booking) => {
  const raw = booking?.raw || booking || {};
  const statuses = [booking?.status, raw.status]
    .map((value) => String(value || "").toLowerCase().replace(/[_\s]+/g, "-"))
    .filter(Boolean);
  const hasNoShowReport = Boolean(
    booking?.hasNoShowReport ||
      booking?.noShowReported ||
      booking?.noShowReport ||
      booking?.noShow ||
      raw.hasNoShowReport ||
      raw.noShowReported ||
      raw.noShowReport ||
      raw.noShow ||
      booking?.dispute ||
      raw.dispute ||
      statuses.some((status) => status.includes("no-show") || status.includes("dispute"))
  );

  if (statuses.some((status) => ["no-show-client", "no-show-stylist"].includes(status))) {
    return "أُغلقت بسبب عدم الحضور";
  }
  return hasNoShowReport ? "بلاغ/نزاع قيد المراجعة" : "حجز مؤكد";
};

export default function PlannerScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { user } = useContext(AuthContext);
  const { showAlert } = useAppAlert();
  const isStylist = String(user?.role || "").toLowerCase() === "stylist" || String(user?.role || "").toLowerCase() === "companion";

  const { personalEvents = [], events = [] } = usePlanner();
  const { bookings: contextBookings = [], fetchBookings } = useBooking();

  const [stylistBookings, setStylistBookings] = useState([]);
  const [selectedDate, setSelectedDate] = useState(
    () => getValidDate(route?.params?.selectedDate) || new Date()
  );
  const [currentMonth, setCurrentMonth] = useState(() => {
    const initialDate = getValidDate(route?.params?.selectedDate) || new Date();
    return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1);
  });
  const [refreshing, setRefreshing] = useState(false);
  const [plannedOutfits, setPlannedOutfits] = useState([]);

  // دالة مخصصة لجلب حجوزات المرافق من روت Swagger الصحيح
  const loadBookingsForUser = async () => {
    try {
      if (isStylist) {
        const res = await axiosInstance.get("/bookings/stylist");
        const list = res?.data?.bookings || res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
        setStylistBookings(list);
      } else {
        if (typeof fetchBookings === "function") {
          await fetchBookings();
        }
      }
    } catch (err) {
      console.log("Error loading bookings for planner:", err?.response?.data || err.message);
    }
  };

  const loadPlannedOutfits = async () => {
    try {
      const list = await getPlannerEventsLocal();
      setPlannedOutfits(list || []);
    } catch (e) {
      console.log("Error loading planned outfits:", e);
    }
  };

  // الأطقم المخططة محفوظة على الموبايل: بنقراها كل مرة (مش طلب للسيرفر)
  useFocusEffect(
    useCallback(() => {
      loadPlannedOutfits();
    }, [])
  );
  // الحجوزات من السيرفر: بقاعدة الـ 30 ثانية
  useFocusRefresh(() => {
    loadBookingsForUser();
  }, [isStylist]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadBookingsForUser(), loadPlannedOutfits()]);
    setRefreshing(false);
  }, [isStylist]);

  // دمج الحجوزات بحسب دور المستخدم
  const bookings = isStylist ? stylistBookings : contextBookings;

  const allPersonalEvents = useMemo(() => {
    return Array.isArray(personalEvents) && personalEvents.length > 0
      ? personalEvents
      : Array.isArray(events)
      ? events
      : [];
  }, [personalEvents, events]);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];

    for (let i = firstDayIndex - 1; i >= 0; i--) {
      days.push({
        day: daysInPrevMonth - i,
        date: new Date(year, month - 1, daysInPrevMonth - i),
        isCurrentMonth: false,
      });
    }

    for (let i = 1; i <= daysInCurrentMonth; i++) {
      days.push({
        day: i,
        date: new Date(year, month, i),
        isCurrentMonth: true,
      });
    }

    const remaining = 35 - days.length > 0 ? 35 - days.length : 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      days.push({
        day: i,
        date: new Date(year, month + 1, i),
        isCurrentMonth: false,
      });
    }

    return days;
  }, [currentMonth]);

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };
  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const dayBookings = useMemo(() => {
    return bookings.filter((b) => {
      const raw = b.raw || b;
      const target = raw.scheduledDate || raw.date || raw.createdAt || b.date || b.createdAt;
      return isSameDay(target, selectedDate);
    });
  }, [bookings, selectedDate]);

  const dayOutfits = useMemo(() => {
    return plannedOutfits.filter((item) => {
      const d = item.scheduledDate || item.date || item.createdAt;
      return isSameDay(d, selectedDate);
    });
  }, [plannedOutfits, selectedDate]);

  const today = new Date();
  const fabBottomOffset = Math.max(insets.bottom + 76, 92);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: fabBottomOffset + 84 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={AppColors.primary}
          />
        }
      >
        <View style={styles.header}>
          <BackButton />
          <Text style={styles.headerTitle}>المخطط</Text>
          <View style={{ width: 38 }} />
        </View>

        <View style={styles.monthHeader}>
          <TouchableOpacity onPress={handlePrevMonth} style={styles.arrowBtn}>
            <Ionicons name="chevron-forward" size={20} color={AppColors.text} />
          </TouchableOpacity>

          <Text style={styles.monthTitle}>
            {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
          </Text>

          <TouchableOpacity onPress={handleNextMonth} style={styles.arrowBtn}>
            <Ionicons name="chevron-back" size={20} color={AppColors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.calendarCard}>
          <View style={styles.weekRow}>
            {WEEKDAYS.map((w, idx) => (
              <View key={idx} style={styles.weekCell}>
                <Text style={styles.weekText}>{w}</Text>
              </View>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {calendarDays.map((item, index) => {
              const isSelected = isSameDay(item.date, selectedDate);
              const isCurrentDay = isSameDay(item.date, today);

              const hasBooking = bookings.some((b) => {
                const raw = b.raw || b;
                const d = raw.scheduledDate || raw.date || raw.createdAt || b.date;
                return isSameDay(d, item.date);
              });

              const hasEvent = allPersonalEvents.some((e) => {
                const d = e.date || e.startDate || e.createdAt;
                return isSameDay(d, item.date);
              });

              const hasOutfit = plannedOutfits.some((outfitItem) => {
                const d = outfitItem.scheduledDate || outfitItem.date || outfitItem.createdAt;
                return isSameDay(d, item.date);
              });

              return (
                <TouchableOpacity
                  key={index}
                  style={styles.dayCell}
                  activeOpacity={0.7}
                  onPress={() => {
                    setSelectedDate(item.date);
                    navigation.setParams({ selectedDate: item.date.toISOString() });
                  }}
                >
                  <View
                    style={[
                      styles.dayCircle,
                      isSelected && styles.selectedCircle,
                      !isSelected && isCurrentDay && styles.todayCircle,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        !item.isCurrentMonth && styles.dimmedDayText,
                        isSelected && styles.selectedDayText,
                        !isSelected && isCurrentDay && styles.todayText,
                      ]}
                    >
                      {item.day}
                    </Text>
                  </View>

                  <View style={styles.indicatorsRow}>
                    {hasBooking && <View style={styles.bookingDot} />}
                    {hasEvent && <View style={styles.eventDot} />}
                    {hasOutfit && <View style={styles.outfitDot} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* قسم الأجندة */}
        <View style={styles.agendaSection}>
          <View style={styles.agendaHeaderRow}>
            <Ionicons name="calendar-outline" size={18} color={AppColors.primary} />
            <Text style={styles.agendaDateTitle}>
              {`مواعيد ${selectedDate.getDate()} ${MONTH_NAMES[selectedDate.getMonth()]}`}
            </Text>
          </View>

          {/* كروت الإطلالات */}
          {dayOutfits.map((outfit) => {
            const outfitItems = outfit.items || [];
            return (
              <View key={outfit.id} style={styles.outfitPlannerCard}>
                <View style={styles.outfitBadgeRow}>
                  <View style={styles.outfitIconBadge}>
                    <Ionicons name="shirt-outline" size={13} color={AppColors.primary} />
                  </View>
                  <Text style={styles.outfitBadgeText}>إطلالة اليوم المخططة</Text>
                </View>
                <Text style={styles.outfitCardTitle}>{outfit.title || "إطلالة منسقة"}</Text>

                <View style={styles.outfitPiecesRow}>
                  {outfitItems.map((piece, pIdx) => (
                    <View key={pIdx} style={styles.pieceMiniThumb}>
                      <Image
                        source={{ uri: piece.imageUrl }}
                        style={{ width: "100%", height: "100%" }}
                        resizeMode="contain"
                      />
                    </View>
                  ))}
                </View>
              </View>
            );
          })}

          {/* كروت الحجوزات */}
          {dayBookings.map((booking) => {
            const rawBooking = booking.raw || booking;
            const bookingStatusLabel = getBookingStatusLabel(booking);
            const hasNoShowAlert = bookingStatusLabel !== "حجز مؤكد";

            const actualConvId =
              (typeof rawBooking.conversationId === "object"
                ? rawBooking.conversationId?._id
                : rawBooking.conversationId) ||
              (typeof rawBooking.conversation === "object"
                ? rawBooking.conversation?._id
                : rawBooking.conversation) ||
              rawBooking.requestId?.conversationId ||
              rawBooking.request?.conversationId ||
              booking.conversationId ||
              null;

            const clientInfo = rawBooking.clientId || rawBooking.client || {};
            const otherPartyName = isStylist
              ? clientInfo.name || "العميل"
              : booking.companionName || "Murafiq";

            return (
              <BookingCard
                key={booking.id || booking._id}
                booking={booking}
                statusLabel={bookingStatusLabel}
                onOpenChat={() => {
                  navigation.navigate("ChatScreen", {
                    conversationId: actualConvId,
                    bookingId: rawBooking._id || booking.id,
                    requestId: rawBooking.requestId?._id || rawBooking.requestId || rawBooking.request,
                    recipientName: otherPartyName,
                    recipientAvatar: isStylist ? clientInfo.profileImage : booking.companionPhoto,
                    bookingStatus: booking.status,
                  });
                }}
                onOpenLocation={() => {}}
                onOpenDetails={() => {
                  navigation.navigate("BookingDetails", {
                    booking: rawBooking,
                    bookingId: rawBooking._id || booking.id,
                    isNoShowAlert: hasNoShowAlert,
                  });
                }}
              />
            );
          })}

          {dayBookings.length === 0 && dayOutfits.length === 0 && (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="calendar-outline" size={26} color={AppColors.primary} />
              </View>
              <Text style={styles.emptyText}>
                لا توجد مواعيد أو إطلالات مخططة لهذا اليوم
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      <TouchableOpacity
        style={[styles.fab, { bottom: fabBottomOffset }]}
        activeOpacity={0.85}
        onPress={() => navigation.navigate("AddPersonalEvent", { selectedDay: selectedDate.getDate() })}
      >
        <Ionicons name="add" size={26} color={AppColors.white} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  scrollContent: { padding: 16 },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  headerTitle: { fontSize: 20, fontWeight: "800", color: AppColors.text },
  monthHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    paddingHorizontal: 6,
  },
  monthTitle: { fontSize: 18, fontWeight: "800", color: AppColors.text },
  arrowBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: AppColors.white,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  calendarCard: {
    backgroundColor: AppColors.white,
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
    elevation: 2,
  },
  weekRow: {
    flexDirection: "row-reverse",
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.cream,
    paddingBottom: 8,
  },
  weekCell: { width: CELL_SIZE, alignItems: "center" },
  weekText: { fontSize: 12, fontWeight: "700", color: AppColors.textMuted },
  daysGrid: { flexDirection: "row-reverse", flexWrap: "wrap" },
  dayCell: {
    width: CELL_SIZE,
    height: CELL_SIZE + 6,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 2,
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedCircle: { backgroundColor: AppColors.primary, elevation: 3 },
  todayCircle: { borderWidth: 1.5, borderColor: AppColors.primary, backgroundColor: AppColors.primarySoft },
  dayNumber: { fontSize: 14, fontWeight: "700", color: AppColors.text },
  dimmedDayText: { color: "#C9C0B7" },
  selectedDayText: { color: AppColors.white, fontWeight: "800" },
  todayText: { color: AppColors.primary, fontWeight: "800" },
  indicatorsRow: { flexDirection: "row", gap: 3, marginTop: 2, height: 6 },
  bookingDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: AppColors.text },
  eventDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: AppColors.gold },
  outfitDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: AppColors.primary },
  agendaSection: { marginTop: 20 },
  agendaHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  agendaDateTitle: { fontSize: 16, fontWeight: "800", color: AppColors.text },
  fab: {
    position: "absolute",
    right: 20,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: AppColors.primary,
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  outfitPlannerCard: {
    backgroundColor: AppColors.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  outfitBadgeRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  outfitIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: AppColors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  outfitBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: AppColors.primary,
  },
  outfitCardTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: AppColors.text,
    textAlign: "right",
    marginBottom: 12,
  },
  outfitPiecesRow: {
    flexDirection: "row-reverse",
    gap: 8,
    flexWrap: "wrap",
  },
  pieceMiniThumb: {
    width: 60,
    height: 70,
    borderRadius: 12,
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 4,
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 36,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: AppColors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.textMuted,
    textAlign: "center",
  },
});