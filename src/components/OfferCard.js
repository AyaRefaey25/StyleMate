import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { colors } from "../styles/theme";
import { DATE_LOCALE } from "../utils/locale";

// مصفوفة الحالات تدعم الحروف الكبيرة والصغيرة لمنع انهيار الواجهة
const statusMap = {
  pending: {
    label: "بانتظار الموافقة",
    color: "#9E7844",
    bg: "#FAF6F0",
  },
  in_progress: {
    label: "قيد التنفيذ",
    color: "#2563EB",
    bg: "#EFF6FF",
  },
  accepted: {
    label: "تم القبول",
    color: "#065F46",
    bg: "#ECFDF5",
  },
  completed: {
    label: "مكتملة",
    color: "#065F46",
    bg: "#ECFDF5",
  },
  cancelled: {
    label: "ملغية",
    color: "#991B1B",
    bg: "#FEF2F2",
  },
};

const getStatusMeta = (status) => {
  const normalized = String(status || "pending").toLowerCase();
  return statusMap[normalized] || statusMap.pending;
};

export default function OfferCard({ offer = {}, onPress }) {
  const currentStatus = getStatusMeta(offer.status);
  const primaryColor = colors?.primary || "#7C313D";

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
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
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
    color: "#1F1A1B",
    marginBottom: 4,
  },
  requestTitle: {
    fontSize: 12.5,
    color: "#6B6264",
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
    backgroundColor: "#FAF7F4",
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  detailItem: {
    alignItems: "center",
  },
  label: {
    fontSize: 11,
    color: "#8A8183",
    fontWeight: "600",
    marginBottom: 3,
  },
  value: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1F1A1B",
  },
  price: {
    fontSize: 14,
    fontWeight: "900",
  },
  divider: {
    height: 1,
    backgroundColor: "#F0EEF4",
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
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "800",
  },
});