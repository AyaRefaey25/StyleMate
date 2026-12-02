import React from "react";
import {
  
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import BackButton from "../../components/shared/BackButton";
import { AppColors } from "../../styles/colors";

export default function ContactUsScreen({ navigation }) {
  const handleOpenEmail = () => {
    Linking.openURL("mailto:support@murafiq.app?subject=استفسار بخصوص منصة مرافق");
  };

  const handleOpenWhatsapp = () => {
    Linking.openURL("https://wa.me/201097594282");
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>تواصل معنا</Text>
        <View style={{ width: 38 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Ionicons name="headset-outline" size={40} color={AppColors.rose} />
        </View>

        <Text style={styles.title}>فريق مرافق في خدمتك دائماً</Text>
        <Text style={styles.subtitle}>
          يسعدنا الرد على كل استفساراتكم واقتراحاتكم لتطوير التجربة.
        </Text>

        <TouchableOpacity style={styles.card} onPress={handleOpenEmail}>
          <Ionicons name="mail-outline" size={22} color={AppColors.rose} />
          <View style={styles.cardMeta}>
            <Text style={styles.cardTitle}>البريد الإلكتروني الرسمي</Text>
            <Text style={styles.cardSub}>support@murafiq.app</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.card} onPress={handleOpenWhatsapp}>
          <Ionicons name="logo-whatsapp" size={22} color="#16A34A" />
          <View style={styles.cardMeta}>
            <Text style={styles.cardTitle}>المحادثة عبر واتساب</Text>
            <Text style={styles.cardSub}>متاح يومياً من 9 ص إلى 11 م</Text>
          </View>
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
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: AppColors.primaryLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: "800", color: AppColors.textPlum, marginBottom: 6 },
  subtitle: { fontSize: 13, color: AppColors.gray500, textAlign: "center", lineHeight: 20, marginBottom: 24 },
  card: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#fff",
    width: "100%",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
    marginBottom: 12,
    gap: 12,
  },
  cardMeta: { flex: 1, alignItems: "flex-end" },
  cardTitle: { fontSize: 14, fontWeight: "800", color: AppColors.text },
  cardSub: { fontSize: 12, color: AppColors.gray500, marginTop: 2 },
});