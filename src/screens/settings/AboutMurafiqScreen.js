import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import useScreenSafeAreaEdges from "../../hooks/useScreenSafeAreaEdges";
import BackButton from "../../components/shared/BackButton";
import Constants from "expo-constants";
import { IS_DEMO } from "../../config/appMode";
import { AppColors } from "../../styles/colors";

// رقم النسخة من app.json (expo.version)، فبيتغيّر لوحده مع كل نسخة جديدة
const APP_VERSION = Constants.expoConfig?.version || "";

export default function AboutMurafiqScreen({ navigation }) {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const handleRateApp = () => {
    // رابط متجر جوجل بلاي أو أبل ستور الرسمي
    const storeUrl =
      Platform.OS === "android"
        ? "market://details?id=com.murafiq.app"
        : "https://apps.apple.com/app/id6400000000";
    Linking.openURL(storeUrl).catch(() => {
      Linking.openURL("https://play.google.com/store/apps/details?id=com.murafiq.app");
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={safeAreaEdges}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>عن مرافق</Text>
        <View style={{ width: 38 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.logoBadge}>
          <Ionicons name="sparkles" size={36} color={AppColors.primary} />
        </View>

        <Text style={styles.appName}>مُرافق | Murafiq</Text>
        <Text style={styles.appVersion}>
          الإصدار {APP_VERSION}
          {IS_DEMO ? " (النسخة التجريبية)" : ""}
        </Text>

        <Text style={styles.description}>
          منصة "مُرافق" هي الوجهة الرائدة الأولى لربط العملاء بنخبة من خبراء ومرافقي تنسيق المظهر والتسوق الشخصي، مع ضمان تجربة تسوق موثوقة ونظام دفع آمن بالوساطة.
        </Text>

        <TouchableOpacity style={styles.rateBtn} onPress={handleRateApp}>
          <Ionicons name="star" size={18} color="#fff" />
          <Text style={styles.rateBtnText}>تقييم التطبيق على المتجر ⭐</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.backgroundLavender },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 34 : 14,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: AppColors.borderMauve,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: AppColors.textPlum },
  content: { padding: 24, alignItems: "center" },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: AppColors.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  appName: { fontSize: 20, fontWeight: "900", color: AppColors.textPlum, marginBottom: 4 },
  appVersion: { fontSize: 12, color: AppColors.placeholder, fontWeight: "600", marginBottom: 20 },
  description: {
    fontSize: 13,
    color: AppColors.textMuted,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 30,
    paddingHorizontal: 10,
  },
  rateBtn: {
    flexDirection: "row-reverse",
    backgroundColor: AppColors.rose,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    gap: 8,
  },
  rateBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
});