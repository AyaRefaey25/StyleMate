import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

import { acceptOffer, getOffersForRequest } from "../../../api/offers";
import { formatAverageRating, getRatingSummary } from "../../../utils/reviewUtils";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import BackButton from "../../../components/shared/BackButton";
import { AppColors } from "../../../styles/colors";
const getSafeId = (value) => {
  if (!value) return null;
  if (typeof value === "object") {
    const id = value.id || value._id;
    return id ? String(id) : null;
  }
  return String(value);
};

export default function OfferDetailsScreen({ navigation, route }) {
  const routeParams = route?.params || {};
  const routeOfferId = getSafeId(routeParams.offerId || routeParams.id || routeParams.offer?._id || routeParams.offer?.id);
  const { offerId, requestId, notification, offer: initialOffer } = routeParams;

  const [offer, setOffer] = useState(initialOffer || null);
  const [loading, setLoading] = useState(!initialOffer);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (initialOffer) {
      setOffer(initialOffer);
      setLoading(false);
      return;
    }

    const loadOfferData = async () => {
      try {
        setLoading(true);

        if (requestId) {
          const res = await getOffersForRequest(requestId);
          const list =
            res?.data?.offers ||
            (Array.isArray(res?.data) ? res.data : []) ||
            res?.offers ||
            [];

          const matched = offerId
            ? list.find((o) => String(o._id || o.id) === String(offerId))
            : list[0];

          if (matched) {
            setOffer(matched);
            setLoading(false);
            return;
          }
        }

        if (notification) {
          const msg = notification.message || "";
          const priceMatch = msg.match(/\d+/);
          const extractedPrice = priceMatch ? Number(priceMatch[0]) : 350;

          setOffer({
            _id: offerId || notification._id || "temp-offer-id",
            price: extractedPrice,
            duration: 120,
            message: "عرض رسمي مقدم لمرافقتك وتنسيق إطلالتك في الموعد المحدد.",
            stylist: {
              name: "Murafiq",
            },
          });
        }
      } catch (err) {
        console.log("Error loading offer:", err?.response?.data || err.message);
      } finally {
        setLoading(false);
      }
    };

    loadOfferData();
  }, [offerId, requestId, notification, initialOffer]);

  const handleAccept = async () => {
    if (!offer) return;
    const currentOfferId = getSafeId(offer._id || offer.id || offerId || routeOfferId);
    if (!currentOfferId) {
      Alert.alert("تعذر قبول العرض", "لا تتوفر بيانات كافية لتأكيد هذا العرض.");
      return;
    }

    Alert.alert(
      "تأكيد قبول العرض",
      `هل ترغب في اعتماد هذا العرض بقيمة ${offer.price} ج.م وتأمين الطلب لبدء الموعد؟`,
      [
        { text: "تراجع", style: "cancel" },
        {
          text: "تأكيد وقبول",
          onPress: async () => {
            try {
              setActionLoading(true);
              const res = await acceptOffer(currentOfferId);
              const bookingData = res?.data?.booking || res?.data?.data || res?.data;

              Alert.alert(
                "تم تأمين الطلب بنجاح! 🎉",
                "تم اعتماد الموعد، جاري نقلك لصفحة تفاصيل الجلسة.",
                [
                  {
                    text: "متابعة الموعد",
                    onPress: () =>
                      navigation.navigate("BookingDetails", {
                        booking: bookingData,
                        bookingId: bookingData?._id || bookingData?.id,
                      }),
                  },
                ]
              );
            } catch (err) {
              Alert.alert(
                "تعذر قبول العرض",
                getArabicErrorMessage(err, "حدث خطأ أثناء معالجة قبول العرض.")
              );
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={AppColors.primary} />
          <Text style={styles.loadingText}>جاري فتح تفاصيل العرض...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!offer) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={54} color="#D1D5DB" />
          <Text style={styles.errorTitle}>لم يتم العثور على هذا العرض</Text>
          <Text style={styles.errorSub}>
            ربما تم سحب هذا العرض أو انتهت صلاحيته مسبقاً.
          </Text>
          <TouchableOpacity
            style={styles.backBtnAlt}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backBtnAltText}>العودة للخلف</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const stylist = offer.stylist || offer.stylistId || {};
  const stylistName = stylist.name || stylist.user?.name || "مرافق معتمد";
  const stylistImage = stylist.profileImage || stylist.user?.profileImage;
  const rating = getRatingSummary(stylist);
  const completedSessions = stylist.completedOrdersCount || stylist.sessionsCount || 0;
  const durationText = offer.duration ? `${offer.duration} دقيقة` : "ساعتان";

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>تفاصيل العرض المقدم</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.stylistHeader}>
            <View style={styles.stylistDetails}>
              <Text style={styles.stylistName}>{stylistName}</Text>
              <View style={styles.ratingRow}>
                {completedSessions > 0 ? (
                  <Text style={styles.sessionsText}>({completedSessions} جلسة سابقة)</Text>
                ) : null}
                <Text style={styles.ratingNum}>
                  ⭐ {formatAverageRating(rating.averageRating)} ({rating.totalReviews})
                </Text>
              </View>
            </View>

            {stylistImage ? (
              <Image source={{ uri: stylistImage }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarFallbackText}>
                  {stylistName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>العرض المالي والمدة</Text>
          <View style={styles.specsGrid}>
            <View style={styles.specBox}>
              <Text style={styles.specLabel}>المبلغ المطلوب</Text>
              <Text style={styles.priceNum}>{offer.price} ج.م</Text>
            </View>

            <View style={styles.specBox}>
              <Text style={styles.specLabel}>مدة الجلسة</Text>
              <Text style={styles.specValue}>{durationText}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>رسالة وخطة المرافق</Text>
          <View style={styles.messageBox}>
            <Text style={styles.messageText}>
              {offer.message && offer.message.trim() !== ""
                ? offer.message
                : "أهلاً بك! يسعدني مرافقتك ومساعدتك في اختيار وتنسيق أفضل القطع المناسبة لك."}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* شريط الإجراء السفلي المعلق فوق شريط التنقل العائم */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.chatBtn}
          onPress={() =>
            navigation.navigate("Chat", {
              recipient: stylist,
              conversationId: offer.conversationId,
            })
          }
        >
          <Ionicons name="chatbubble-ellipses-outline" size={20} color={AppColors.primary} />
        </TouchableOpacity>
          
        <TouchableOpacity
          style={styles.acceptBtn}
          activeOpacity={0.85}
          disabled={actionLoading}
          onPress={handleAccept}
        >
          {actionLoading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Ionicons name="shield-checkmark" size={18} color="#fff" />
              <Text style={styles.acceptBtnText}>تأمين الطلب</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 34 : 14,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: AppColors.text },
  scrollContent: { padding: 16, paddingBottom: 110 }, // مساحة سفلية إضافية لعدم تغطية المحتوى
  card: { backgroundColor: "#fff", borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1.2, borderColor: AppColors.border },
  stylistHeader: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  avatar: { width: 60, height: 60, borderRadius: 30 },
  avatarFallback: { width: 60, height: 60, borderRadius: 30, backgroundColor: AppColors.surfaceSoft, justifyContent: "center", alignItems: "center", borderWidth: 1.5, borderColor: AppColors.border },
  avatarFallbackText: { fontSize: 22, fontWeight: "800", color: AppColors.primary },
  stylistDetails: { flex: 1, alignItems: "flex-end" },
  stylistName: { fontSize: 17, fontWeight: "800", color: AppColors.text },
  ratingRow: { flexDirection: "row-reverse", alignItems: "center", gap: 4, marginTop: 4 },
  ratingNum: { fontSize: 13, fontWeight: "700", color: "#3F3F46" },
  sessionsText: { fontSize: 11, color: AppColors.textSubtle },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: AppColors.primary, textAlign: "right", marginBottom: 12 },
  specsGrid: { flexDirection: "row-reverse", gap: 10 },
  specBox: { flex: 1, backgroundColor: AppColors.surfaceSoft, borderRadius: 14, padding: 12, alignItems: "center", borderWidth: 1, borderColor: AppColors.border },
  specLabel: { fontSize: 11, color: AppColors.textSubtle, marginBottom: 4, fontWeight: "600" },
  priceNum: { fontSize: 17, fontWeight: "900", color: AppColors.primary },
  specValue: { fontSize: 14, fontWeight: "800", color: AppColors.text },
  messageBox: { backgroundColor: AppColors.surfaceSoft, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: AppColors.border },
  messageText: { fontSize: 13, color: "#4A3E45", lineHeight: 22, textAlign: "right" },
  bottomBar: {
    position: "absolute",
    bottom: 75, // تعويم الشريط السفلي للأعلى ليكون فوق شريط التنقل تماماً
    left: 16,
    right: 16,
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    flexDirection: "row-reverse",
    gap: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  acceptBtn: {
    flex: 1,
    backgroundColor: AppColors.primary,
    height: 48,
    borderRadius: 14,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  acceptBtnText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  chatBtn: { width: 48, height: 48, borderRadius: 14, backgroundColor: AppColors.surfaceSoft, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: AppColors.border },
  centerLoading: { flex: 1, justifyContent: "center", alignItems: "center", gap: 8 },
  loadingText: { fontSize: 13, color: AppColors.gray500 },
  errorContainer: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 30, gap: 8 },
  errorTitle: { fontSize: 16, fontWeight: "800", color: AppColors.text },
  errorSub: { fontSize: 12, color: AppColors.textSubtle, textAlign: "center" },
  backBtnAlt: { backgroundColor: AppColors.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginTop: 10 },
  backBtnAltText: { color: "#fff", fontWeight: "700" },
});