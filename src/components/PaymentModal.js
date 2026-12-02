import React from "react";
import { Modal, View, TouchableOpacity, Text, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { AppColors } from "../styles/colors";

export default function PaymentModal({ visible, paymentUrl, onClose, onSuccess, onFail }) {
  if (!paymentUrl) return null;

  // فحص تغير الروابط داخل صفحة الدفع لمعرفة هل نجحت العملية
  const handleNavigationStateChange = (navState) => {
    const url = navState.url || "";

    // Paymob أو الباك إند يوجه العميل إلى رابط يحتوي على success=true عند الدفع
    if (url.includes("success=true") || url.includes("/payments/callback")) {
      onSuccess();
    } else if (url.includes("success=false") || url.includes("fail")) {
      onFail();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.container}>
        {/* شريط الإغلاق العلوي */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color="#222" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>بوابة الدفع الآمنة</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* عرض صفحة Paymob الرسمية */}
        <WebView
          source={{ uri: paymentUrl }}
          onNavigationStateChange={handleNavigationStateChange}
          startInLoadingState={true}
          renderLoading={() => (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={AppColors.rose} />
            </View>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.borderMauve,
  },
  closeBtn: { padding: 4 },
  headerTitle: { fontSize: 16, fontWeight: "700", color: "#111" },
  loadingBox: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
});