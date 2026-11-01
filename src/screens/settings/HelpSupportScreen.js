import React, { useContext, useState } from "react";
import {
 
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../../context/AuthContext";

export default function HelpSupportScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const isStylist = String(user?.role || "").toLowerCase() === "stylist";

  const [expandedIndex, setExpandedIndex] = useState(null);

  const clientFaqs = [
    {
      q: "كيف تتم عملية حجز واستشارة المرافق؟",
      a: "يمكنك إنشاء طلب مباشر أو عام، واستقبال عروض الأسعار من المرافقين المعتمدين واختيار الأنسب لك.",
    },
    {
      q: "كيف يتم تأمين الدفع والوساطة المالية؟",
      a: "يتم حجز المبلغ بأمان في المحفظة الوسيطة ولا يُحرر للمرافق إلا بعد انتهاء الجلسة وتأكيدك التام.",
    },
    {
      q: "ماذا أفعل في حال عدم حضور المرافق في الموعد؟",
      a: "يمكنك تقديم بلاغ عدم حضور (No-show) أو رفع نزاع لاسترداد كامل المبلغ عبر التطبيق.",
    },
  ];

  const stylistFaqs = [
    {
      q: "متى تصبح مستحقات الجلسات جاهزة للتحويل؟",
      a: "تصبح الأرباح مؤهلة للسحب بعد مرور 48 ساعة من تأكيد إنهاء الجلسة مع العميل.",
    },
    {
      q: "كيف أقوم بتسجيل الوصول (Check-in) في الموعد؟",
      a: "عند الوصول لنقطة الالتقاء المحددة في الموعد، ادخل لتفاصيل الحجز واضغط 'تسجيل الوصول'.",
    },
    {
      q: "كيف أرفع وثائق إثبات الهوية لاعتماد حسابي؟",
      a: "ادخل لإعدادات الحساب ثم 'رفع وثائق التوثيق' ليعتمدها الأدمن فوراً.",
    },
  ];

  const faqs = isStylist ? stylistFaqs : clientFaqs;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={22} color="#2A1820" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>المساعدة والدعم</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionHeader}>الأسئلة الشائعة ({isStylist ? "المرافقين" : "العملاء"})</Text>

        {faqs.map((faq, idx) => {
          const isOpen = expandedIndex === idx;
          return (
            <TouchableOpacity
              key={idx}
              style={styles.faqCard}
              activeOpacity={0.8}
              onPress={() => setExpandedIndex(isOpen ? null : idx)}
            >
              <View style={styles.faqTitleRow}>
                <Ionicons
                  name={isOpen ? "chevron-up" : "chevron-down"}
                  size={18}
                  color="#A82D60"
                />
                <Text style={styles.faqQuestion}>{faq.q}</Text>
              </View>
              {isOpen && <Text style={styles.faqAnswer}>{faq.a}</Text>}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8FC" },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 34 : 14,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE8ED",
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: "#2A1820" },
  backBtn: { padding: 4 },
  content: { padding: 16 },
  sectionHeader: { fontSize: 15, fontWeight: "800", color: "#2A1820", marginBottom: 12, textAlign: "right" },
  faqCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#EFE8ED",
  },
  faqTitleRow: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  faqQuestion: { fontSize: 13, fontWeight: "700", color: "#18181B", flex: 1, textAlign: "right", marginLeft: 8 },
  faqAnswer: { fontSize: 12, color: "#6B5964", marginTop: 10, lineHeight: 18, textAlign: "right" },
});