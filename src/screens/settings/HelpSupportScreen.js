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
import BackButton from "../../components/shared/BackButton";
import { AppColors } from "../../styles/colors";

export default function HelpSupportScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const isStylist = String(user?.role || "").toLowerCase() === "stylist";

  const [expandedIndex, setExpandedIndex] = useState(null);

  // الأسئلة الشائعة: كل إجابة هنا مطابقة لقواعد السيرفر الحالية.
  // لو قاعدة في السيرفر اتغيرت (مدة، رقم، خطوة)، لازم نعدّل الإجابة هنا كمان.
  const clientFaqs = [
    {
      q: "كيف أحجز مرافقاً؟",
      a: "بطريقتين: انشر طلباً عاماً وستصلك عروض من المرافقين لتختار الأنسب، أو افتح ملف مرافق معيّن واضغط \"طلب حجز موعد مباشر\" واختر اليوم والوقت والمدة.",
    },
    {
      q: "لماذا يجب أن أوثّق هويتي؟",
      a: "لحماية الطرفين، لا يمكن نشر طلب أو حجز موعد إلا بعد التوثيق. ارفع صورة البطاقة وصورة سيلفي من صفحة حسابك، وسيراجعها فريق مُرافق ويصلك إشعار بالنتيجة.",
    },
    {
      q: "كيف أدفع للمرافق؟",
      a: "الدفع نقداً في مكان المقابلة. بعد أن تسلّم المبلغ، يعطيك المرافق رمزاً من 4 أرقام، أدخله في صفحة الحجز لتأكيد الدفع.",
    },
    {
      q: "كيف تبدأ الجلسة؟",
      a: "يسجّل كل طرف حضوره من صفحة الحجز. التسجيل يُفتح قبل الموعد بـ 30 دقيقة ويُغلق مع نهاية موعد الجلسة، والجلسة تبدأ عندما يسجّل الطرفان حضورهما.",
    },
    {
      q: "كيف تنتهي الجلسة؟",
      a: "بعد تأكيد الدفع، يضغط كل طرف \"تأكيد انتهاء الخدمة\". الحجز يكتمل عندما يؤكد الطرفان. لو حدث خلاف، يمكنك فتح نزاع وستحسمه الإدارة.",
    },
    {
      q: "ماذا أفعل إذا لم يحضر المرافق؟",
      a: "بعد مرور 30 دقيقة من بداية الموعد يمكنك الإبلاغ عن عدم الحضور من صفحة الحجز. للمرافق ساعتان للرد على البلاغ، وإن لم يرد يُحسم البلاغ لصالحك.",
    },
    {
      q: "هل يمكنني إلغاء الحجز؟",
      a: "نعم قبل بدء الجلسة، وبدون أي رسوم لأن الدفع يكون نقداً عند المقابلة. لا يمكن الإلغاء بعد تسجيل أي طرف لحضوره، أو بعد بدء الجلسة، أو إذا كان على الحجز نزاع.",
    },
    {
      q: "متى يمكنني تقييم المرافق؟",
      a: "بعد اكتمال الحجز، خلال 14 يوماً. يمكنك تقييم كل حجز مرة واحدة فقط.",
    },
    {
      q: "لماذا لا أستطيع إرسال رسائل للمنسق الذكي؟",
      a: "لكل باقة حد للرسائل: الباقة المجانية 10 رسائل إجمالاً، والباقة الأساسية 5 رسائل يومياً. يمكنك معرفة رصيدك أو الترقية من صفحة الباقات.",
    },
  ];

  const stylistFaqs = [
    {
      q: "كيف أحصل على حجوزات؟",
      a: "تصفّح الطلبات المنشورة وأرسل عرضك بالسعر المناسب. إذا قبل العميل عرضك يتأكد الحجز وتُغلق باقي العروض على نفس الطلب. وقد يحجز العميل معك مباشرة من ملفك.",
    },
    {
      q: "لماذا يجب أن أوثّق هويتي؟",
      a: "لا يمكن إرسال عروض إلا بعد التوثيق. ارفع صورة البطاقة وصورة سيلفي من صفحة حسابك، وسيراجعها فريق مُرافق ويصلك إشعار بالنتيجة.",
    },
    {
      q: "كيف أسجّل حضوري؟",
      a: "من صفحة الحجز اضغط \"تسجيل الوصول لبدء الجلسة\". التسجيل يُفتح قبل الموعد بـ 30 دقيقة ويُغلق مع نهاية موعد الجلسة، والجلسة تبدأ عندما يسجّل الطرفان حضورهما.",
    },
    {
      q: "كيف أستلم المبلغ؟",
      a: "يدفع العميل نقداً في مكان المقابلة. بعد بدء الجلسة يظهر لك في صفحة الحجز رمز من 4 أرقام، أعطِه للعميل بعد استلام المبلغ ليُدخله ويتأكد الدفع.",
    },
    {
      q: "كيف تنتهي الجلسة؟",
      a: "بعد تأكيد الدفع، يضغط كل طرف \"تأكيد انتهاء الخدمة\". الحجز يكتمل عندما يؤكد الطرفان، ولا يمكن تأكيد الانتهاء قبل تأكيد الدفع.",
    },
    {
      q: "ماذا لو لم يحضر العميل؟",
      a: "بعد مرور 30 دقيقة من بداية الموعد يمكنك الإبلاغ عن عدم الحضور من صفحة الحجز. للعميل ساعتان للرد، وإن لم يرد يُحسم البلاغ لصالحك.",
    },
    {
      q: "كم عرضاً يمكنني إرساله يومياً؟",
      a: "حسب باقتك: من 3 عروض يومياً في الباقة المجانية حتى 20 عرضاً في أعلى باقة. تجد حد باقتك وخيارات الترقية في صفحة الباقات.",
    },
  ];

  const faqs = isStylist ? stylistFaqs : clientFaqs;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>المساعدة والدعم</Text>
        <View style={{ width: 38 }} />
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
                  color={AppColors.rose}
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
  content: { padding: 16 },
  sectionHeader: { fontSize: 15, fontWeight: "800", color: AppColors.textPlum, marginBottom: 12, textAlign: "right" },
  faqCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
  },
  faqTitleRow: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" },
  faqQuestion: { fontSize: 13, fontWeight: "700", color: AppColors.text, flex: 1, textAlign: "right", marginLeft: 8 },
  faqAnswer: { fontSize: 12, color: AppColors.textMuted, marginTop: 10, lineHeight: 18, textAlign: "right" },
});