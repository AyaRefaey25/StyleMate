import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { colors } from "../styles/theme";
import { DATE_LOCALE } from "../utils/locale";
import { AppColors } from "../styles/colors";

// مصفوفة الحالات تدعم الحروف الكبيرة والصغيرة لمنع انهيار الواجهة
const statusMap = {
  pending: {
    label: "بانتظار الموافقة",
    color: AppColors.goldDark,
    bg: AppColors.cream,
  },
  in_progress: {
    label: "قيد التنفيذ",
    color: AppColors.info,
    bg: AppColors.infoSoft,
  },
  accepted: {
    label: "تم القبول",
    color: "#065F46",
    bg: AppColors.successLight,
  },
  completed: {
    label: "مكتملة",
    color: "#065F46",
    bg: AppColors.successLight,
  },
  cancelled: {
    label: "ملغية",
    color: "#991B1B",
    bg: AppColors.dangerSoft,
  },
};

const getStatusMeta = (status) => {
  const normalized = String(status || "pending").toLowerCase();
  return statusMap[normalized] || statusMap.pending;
};

export default function OfferCard({ offer = {}, onPress }) {
  const currentStatus = getStatusMeta(offer.status);
  const primaryColor = colors?.primary || AppColors.primary;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.85}
    >
      {/* الرأس والبيانات العلوية */}
      <View style={styles.topRow}>
        <View style={styles.userInfo}>
          <Text style={styles.clientName}>
            {offer.clientName || offer.client?.name || "عميل مرافق"}
          </Text>
          <Text style={styles.requestTitle} numberOfLines={1}>
            {offer.requestTitle || offer.request?.title || "طلب مرافقة وتنسيق مظهر"}
          </Text>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: currentStatus.bg }]}>
          <Text style={[styles.status, { color: currentStatus.color }]}>
            {currentStatus.label}
          </Text>
        </View>
      </View>

      {/* تفاصيل الموعد والسعر والمدة */}
      <View style={styles.detailsRow}>
        <View style={styles.detailItem}>
          <Text style={styles.label}>المبلغ</Text>
          <Text style={[styles.price, { color: primaryColor }]}>
            {offer.price} ج.م
          </Text>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.label}>المدة</Text>
          <Text style={styles.value}>
            {offer.duration ? `${offer.duration} دقيقة` : "ساعتان"}
          </Text>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.label}>التاريخ</Text>
          <Text style={styles.value}>
            {offer.createdAt
              ? new Date(offer.createdAt).toLocaleDateString(DATE_LOCALE, {
                  day: "numeric",
                  month: "short",
                })
              : "اليوم"}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* زر عرض التفاصيل الممتلئ المتناسق مع الهوية */}
      <TouchableOpacity
        style={[styles.detailsButton, { backgroundColor: primaryColor }]}
        onPress={onPress}
        activeOpacity={0.85}
      >
        <Text style={styles.detailsText}>عرض كامل التفاصيل</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: AppColors.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  topRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  userInfo: {
    flex: 1,
    alignItems: "flex-end",
  },
  clientName: {
    fontSize: 15.5,
    fontWeight: "800",
    color: AppColors.text,
    marginBottom: 4,
  },
  requestTitle: {
    fontSize: 12.5,
    color: AppColors.textMuted,
    fontWeight: "600",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  status: {
    fontWeight: "800",
    fontSize: 11.5,
  },
  detailsRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-around",
    marginTop: 16,
    backgroundColor: AppColors.surfaceSoft,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  detailItem: {
    alignItems: "center",
  },
  label: {
    fontSize: 11,
    color: AppColors.textSubtle,
    fontWeight: "600",
    marginBottom: 3,
  },
  value: {
    fontSize: 13,
    fontWeight: "700",
    color: AppColors.text,
  },
  price: {
    fontSize: 14,
    fontWeight: "900",
  },
  divider: {
    height: 1,
    backgroundColor: AppColors.borderMauve,
    marginVertical: 14,
  },
  detailsButton: {
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    elevation: 2,
  },
  detailsText: {
    color: AppColors.white,
    fontSize: 13.5,
    fontWeight: "800",
  },
});