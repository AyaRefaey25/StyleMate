import React, { useState, useEffect } from "react";
import {

  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import axiosInstance from "../../../liv/axios";
import { DATE_LOCALE } from "../../../utils/locale";
import BackButton from "../../../components/shared/BackButton";
import { AppColors } from "../../../styles/colors";

export default function PaymentHistoryScreen({ navigation }) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPaymentHistory = async () => {
    try {
      const res = await axiosInstance.get("/payments/history");
      const data = res?.data?.data || [];
      setPayments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.log("Error loading payments:", err?.response?.data || err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPaymentHistory();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPaymentHistory();
  };

  const getStatusBadge = (status) => {
    const s = String(status || "").toLowerCase();
    if (s === "paid" || s === "completed" || s === "success") {
      return { label: "تم السداد", bg: AppColors.successLight, text: "#15803D" };
    }
    if (s === "refunded") {
      return { label: "مسترد", bg: AppColors.backgroundLavender, text: "#475569" };
    }
    if (s === "failed") {
      return { label: "غير مكتمل", bg: AppColors.dangerSoft, text: AppColors.danger };
    }
    return { label: "بانتظار السداد", bg: AppColors.warningLight, text: AppColors.warning };
  };

  const handleCardPress = (item) => {
    const bookingId = item.bookingId || item.booking?._id || item.booking?.id;
    if (bookingId) {
      // فتح شاشة الدفع والتأكيد الخاصة بهذا الحجز
      navigation.navigate("CheckoutScreen", { bookingId });
    }
  };

  const renderItem = ({ item }) => {
    const badge = getStatusBadge(item.status);
    const dateFormatted = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString(DATE_LOCALE, {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "تاريخ حديث";

    return (
      <TouchableOpacity
        style={styles.invoiceCard}
        onPress={() => handleCardPress(item)}
        activeOpacity={0.7}
      >
        <View style={styles.topRow}>
          <View style={[styles.badge, { backgroundColor: badge.bg }]}>
            <Text style={[styles.badgeText, { color: badge.text }]}>{badge.label}</Text>
          </View>
          <Text style={styles.amountText}>{item.amount || item.totalAmount || 0} ج.م</Text>
        </View>

        <View style={styles.middleRow}>
          <Text style={styles.serviceTitle}>حجز جلسة مظهر وتنسيق</Text>
          <Ionicons name="chevron-back" size={16} color="#999" />
        </View>

        <View style={styles.divider} />

        <View style={styles.bottomRow}>
          <Text style={styles.invoiceNumber}>
            فاتورة #{String(item.id || item._id).slice(-6)}
          </Text>
          <Text style={styles.dateText}>{dateFormatted}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>سجل المدفوعات والفواتير</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#222" />
        </View>
      ) : payments.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="receipt-outline" size={48} color="#CCC" />
          <Text style={styles.emptyTitle}>لا توجد فواتير سابقة</Text>
          <Text style={styles.emptySub}>ستظهر هنا جميع المبالغ المسددة لجلساتك.</Text>
        </View>
      ) : (
        <FlatList
          data={payments}
          keyExtractor={(item) => item.id || item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#222" />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center", padding: 30 },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: AppColors.borderMauve,
  },
  headerTitle: { fontSize: 16, fontWeight: "700", color: "#111" },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: "#333", marginTop: 12 },
  emptySub: { fontSize: 13, color: "#888", marginTop: 4 },
  list: { padding: 16 },

  invoiceCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
  },
  topRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  amountText: { fontSize: 18, fontWeight: "800", color: "#111" },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: "700" },

  middleRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  serviceTitle: { fontSize: 14, fontWeight: "600", color: "#333" },

  divider: { height: 1, backgroundColor: AppColors.gray100, marginBottom: 10 },

  bottomRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dateText: { fontSize: 12, color: "#888" },
  invoiceNumber: { fontSize: 12, fontWeight: "600", color: "#555" },
});