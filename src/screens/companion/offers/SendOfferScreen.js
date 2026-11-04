import React, { useState, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { sendOfferForRequest } from "../../../api/offers";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AuthContext } from "../../../context/AuthContext";

// خيارات المدة بالدقائق
const durations = [
  { label: "ساعة واحدة", minutes: 60 },
  { label: "ساعتان", minutes: 120 },
  { label: "3 ساعات", minutes: 180 },
  { label: "نصف يوم (4 س)", minutes: 240 },
  { label: "يوم كامل (8 س)", minutes: 480 },
];

const formatRequestDate = (value) => {
  if (!value) return "لم يحدد العميل التاريخ";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
};

const formatRequestTime = (value) => {
  if (!value) return "لم يحدد العميل الوقت";
  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})(?:\s*(صباحاً|مساءً|ص|م))?$/);
  if (!match) return String(value);

  const hour = Number(match[1]);
  const minute = match[2];
  if (hour > 23) return String(value);
  if (match[3]) {
    const period = match[3] === "صباحاً" || match[3] === "ص" ? "ص" : "م";
    return `${String(hour).padStart(2, "0")}:${minute} ${period}`;
  }

  const hour12 = hour % 12 || 12;
  return `${String(hour12).padStart(2, "0")}:${minute} ${hour < 12 ? "ص" : "م"}`;
};

export default function SendOfferScreen({ navigation, route }) {
  const request = route?.params?.request;
  const requestId = request?._id || request?.id || route?.params?.requestId;

  const { user } = useContext(AuthContext);

  const initialPrice = String(
    request?.budgetRange?.min || request?.budget || request?.price || ""
  );

  const [price, setPrice] = useState(initialPrice);
  const [selectedDuration, setSelectedDuration] = useState(durations[1]); // افتراضياً ساعتان
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const requestDate = formatRequestDate(request?.scheduledDate || request?.date);
  const requestTime = formatRequestTime(request?.time);
  const requestLocation =
    request?.meetingLocation?.address ||
    request?.location?.address ||
    (typeof request?.location === "string" ? request.location : null) ||
    "لم يحدد العميل مكان اللقاء";

  const showAlert = (title, msg, onOk) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${msg}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, msg, [{ text: "حسناً", onPress: onOk }]);
    }
  };

  const handleSubmit = async () => {
    if (loading) return;

    const numPrice = Number(price);
    if (!price || isNaN(numPrice) || numPrice < 100) {
      showAlert("تنبيه", "يجب إدخال سعر صالح لا يقل عن 100 جنيه مصري.");
      return;
    }

    if (!requestId) {
      showAlert("خطأ", "بيانات الطلب غير مكتملة، يرجى إعادة المحاولة.");
      return;
    }

    try {
      setLoading(true);

      const finalMessage = message.trim();

      const res = await sendOfferForRequest(requestId, {
        price: numPrice,
        duration: selectedDuration.minutes,
        message: finalMessage,
      });

      const createdOffer = res?.offer || res?.data?.offer || res?.data || {};
      const newOfferData = {
        _id: createdOffer._id || createdOffer.id || String(Date.now()),
        price: numPrice,
        duration: selectedDuration.minutes,
        message: finalMessage,
        time: request?.time || "",
        stylist: {
          _id: String(user?._id || user?.id || "me"),
          name: user?.name || "أنت (عرضك المقدم)",
          profileImage: user?.profileImage || null,
        },
        ...createdOffer,
      };

      try {
        await AsyncStorage.setItem(
          `my_offer_${requestId}`,
          JSON.stringify(newOfferData)
        );
      } catch (storageErr) {
        console.log("Failed to cache offer locally:", storageErr.message);
      }

      showAlert(
        "تم إرسال العرض بنجاح",
        "تم إرسال عرضك المالي ومدة الخدمة للعميل بنجاح.",
       () => {
    // العودة لقائمة الطلبات بدلاً من شاشة قبول الحجز
    navigation.goBack();
  }
      );
    } catch (error) {
      console.log("Send Offer Error:", error?.response?.data || error.message);

      const status = error?.response?.status;
      const serverMsg =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        (typeof error?.response?.data === "string" ? error.response.data : null);

      if (status === 400 && /maximum/i.test(serverMsg || "")) {
        showAlert(
          "العرض مرسل مسبقاً",
          "أنتِ أرسلتِ عرضاً على هذا الطلب بالفعل.",
          () => navigation.goBack()
        );
      } else {
        showAlert("تنبيه", serverMsg || "تعذر إرسال العرض، يرجى المحاولة لاحقاً.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* الرأس العلوي */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-forward" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>تقديم عرض مرافقة</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* ملخص الطلب المستهدف */}
        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <Ionicons name="sparkles-outline" size={15} color="#7C313D" />
            <Text style={styles.sectionLabel}>تفاصيل طلب العميل</Text>
          </View>
          <Text style={styles.requestTitle}>
            {request?.title || "طلب مرافقة وتنسيق أزياء"}
          </Text>
          <View style={styles.budgetBox}>
            <Ionicons name="cash-outline" size={16} color="#7C313D" />
            <Text style={styles.requestBudget}>
              الميزانية المقترحة:{" "}
              {request?.budgetRange
                ? `${request.budgetRange.min} - ${request.budgetRange.max} ج.م`
                : `${request?.budget || initialPrice || "مفتوحة"} ج.م`}
            </Text>
          </View>
          <View style={styles.scheduleBox}>
            <View style={styles.scheduleRow}>
              <Ionicons name="lock-closed" size={15} color="#7C313D" />
              <Text style={styles.scheduleText}>{requestDate} - {requestTime}</Text>
            </View>
            <View style={styles.scheduleRow}>
              <Ionicons name="location-outline" size={16} color="#9E7844" />
              <Text style={styles.scheduleText}>{requestLocation}</Text>
            </View>
            <Text style={styles.scheduleHint}>موعد ومكان العميل ثابتان ولا يمكن تعديلهما</Text>
          </View>
        </View>

        {/* السعر المقترح */}
        <View style={styles.card}>
          <Text style={styles.label}>سعرك المقترح للجلسة (جنيه مصري) *</Text>
          <View
            style={[
              styles.inputWrapper,
              focusedField === "price" && styles.inputWrapperFocused,
            ]}
          >
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={price}
              onChangeText={setPrice}
              onFocus={() => setFocusedField("price")}
              onBlur={() => setFocusedField(null)}
              placeholder="مثال: 350"
              placeholderTextColor="#A89F97"
              textAlign="right"
            />
          </View>
          {price && Number(price) < 100 ? (
            <Text style={styles.warning}>⚠️ الحد الأدنى المسموح به هو 100 جنيه مصري</Text>
          ) : null}
        </View>

        {/* مدة الجلسة التقديرية */}
        <View style={styles.card}>
          <Text style={styles.label}>مدة الجلسة التقديرية *</Text>
          <View style={styles.durationContainer}>
            {durations.map((item) => {
              const isSelected = selectedDuration.minutes === item.minutes;
              return (
                <TouchableOpacity
                  key={item.minutes}
                  style={[
                    styles.durationBtn,
                    isSelected && styles.activeDuration,
                  ]}
                  onPress={() => setSelectedDuration(item)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.durationText,
                      isSelected && styles.activeDurationText,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>رسالتك أو خطتك للعميل (اختياري)</Text>
          <View style={[styles.inputWrapper, styles.messageInputWrapper]}>
            <TextInput
              style={[styles.input, styles.messageInput]}
              value={message}
              onChangeText={setMessage}
              placeholder="اكتب نبذة عن خطتك لمساعدة العميل في هذا الموعد..."
              placeholderTextColor="#A89F97"
              multiline
              numberOfLines={3}
              textAlign="right"
              textAlignVertical="top"
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>خطوات تقديم العرض</Text>
          <View style={styles.timeline}>
            <View style={styles.timelineLine} />
            {[
              {
                number: "1",
                title: "العرض المالي",
                description: "تحديد السعر المناسب لك",
                color: "#B8860B",
                background: "#FFF7DF",
              },
              {
                number: "2",
                title: "تأكيد الموعد",
                description: "الالتزام بموعد العميل دون تغيير",
                color: "#7651A8",
                background: "#F3ECFC",
              },
              {
                number: "3",
                title: "بدء الخدمة",
                description: "عند قبول العميل لعرضك",
                color: "#31845B",
                background: "#EAF6EE",
              },
            ].map((step) => (
              <View key={step.number} style={styles.timelineStep}>
                <View style={[styles.timelineBadge, { backgroundColor: step.background }]}>
                  <Text style={[styles.timelineBadgeText, { color: step.color }]}>{step.number}</Text>
                </View>
                <View style={styles.timelineCopy}>
                  <Text style={styles.timelineTitle}>{step.title}</Text>
                  <Text style={styles.timelineDescription}>{step.description}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

      </ScrollView>
      <View style={styles.bottomAction}>
        <TouchableOpacity
          style={[
            styles.submitButton,
            (!price || Number(price) < 100 || loading) && styles.disabledButton,
          ]}
          disabled={!price || Number(price) < 100 || loading}
          onPress={handleSubmit}
          activeOpacity={0.88}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <View style={styles.buttonContent}>
              <Ionicons name="paper-plane-outline" size={18} color="#FFFFFF" />
              <Text style={styles.submitText}>إرسال العرض</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF9F7",
  },
  scrollContent: { paddingBottom: 18 },
  header: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 16,
    backgroundColor: "#7C313D",
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    elevation: 4,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  card: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginTop: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  badgeRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  sectionLabel: {
    color: "#7C313D",
    fontWeight: "800",
    fontSize: 12,
  },
  requestTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#1F1A1B",
    textAlign: "right",
  },
  budgetBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#FAF7F4",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 10,
    gap: 6,
    alignSelf: "flex-end",
  },
  requestBudget: {
    color: "#1F1A1B",
    fontWeight: "700",
    fontSize: 12.5,
  },
  scheduleBox: {
    marginTop: 12,
    padding: 11,
    backgroundColor: "#FAF7F4",
    borderRadius: 13,
    gap: 8,
  },
  scheduleRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 7,
  },
  scheduleText: {
    flex: 1,
    color: "#1F1A1B",
    fontSize: 12.5,
    fontWeight: "700",
    textAlign: "right",
    lineHeight: 19,
  },
  scheduleHint: {
    color: "#7C313D",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "right",
    marginTop: 1,
  },
  label: {
    fontWeight: "800",
    marginBottom: 10,
    color: "#1F1A1B",
    fontSize: 13.5,
    textAlign: "right",
  },
  inputWrapper: {
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  messageInputWrapper: {
    height: 96,
    justifyContent: "flex-start",
    paddingVertical: 10,
  },
  inputWrapperFocused: {
    borderColor: "#7C313D",
    backgroundColor: "#FAF7F4",
  },
  input: {
    fontSize: 15,
    color: "#1F1A1B",
    height: "100%",
  },
  messageInput: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  warning: {
    marginTop: 8,
    color: "#b75b5b",
    fontSize: 12,
    fontWeight: "600",
    textAlign: "right",
  },
  durationContainer: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
  },
  durationBtn: {
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
  },
  activeDuration: {
    backgroundColor: "#FAF7F4",
    borderColor: "#7C313D",
  },
  durationText: {
    color: "#6B6264",
    fontSize: 13,
    fontWeight: "600",
  },
  activeDurationText: {
    color: "#7C313D",
    fontWeight: "800",
  },
  timeline: {
    position: "relative",
    gap: 18,
    paddingVertical: 4,
  },
  timelineLine: {
    position: "absolute",
    right: 16,
    top: 18,
    bottom: 18,
    borderRightWidth: 2,
    borderStyle: "dotted",
    borderColor: "#D8D0CB",
  },
  timelineStep: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  timelineBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  timelineBadgeText: {
    fontSize: 14,
    fontWeight: "900",
  },
  timelineCopy: {
    flex: 1,
    alignItems: "flex-end",
  },
  timelineTitle: {
    color: "#1F1A1B",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "right",
  },
  timelineDescription: {
    color: "#6B6264",
    fontSize: 11.5,
    marginTop: 3,
    textAlign: "right",
  },
  bottomAction: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: Platform.OS === "android" ? 12 : 8,
    backgroundColor: "#FBF9F7",
    borderTopWidth: 1,
    borderTopColor: "#ECE5DE",
  },
  submitButton: {
    backgroundColor: "#7C313D",
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  disabledButton: {
    opacity: 0.55,
  },
  buttonContent: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  submitText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },
});