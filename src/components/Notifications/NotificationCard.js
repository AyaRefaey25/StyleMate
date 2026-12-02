import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppColors } from "../../styles/colors";

// باليتة ألوان فاخرة وهادئة
const LUXURY_PALETTE = {
  primary: AppColors.primary,       // Burgundy
  primarySoft: AppColors.primaryLight,
  accentGold: AppColors.goldDark,    // ذهبي برونزي
  goldSoft: AppColors.cream,
  neutralDark: AppColors.text,
  neutralSub: AppColors.textMuted,
  border: AppColors.border,
  unreadBorder: "#D48B99",
  unreadDot: AppColors.rose,
};

// خريطة أيقونات بحسب نوع الإشعار
const iconConfig = {
  checkin: { icon: "location-outline", color: LUXURY_PALETTE.primary, bg: LUXURY_PALETTE.primarySoft },
  offer: { icon: "pricetag-outline", color: LUXURY_PALETTE.accentGold, bg: LUXURY_PALETTE.goldSoft },
  payment: { icon: "shield-checkmark-outline", color: LUXURY_PALETTE.accentGold, bg: LUXURY_PALETTE.goldSoft },
  cancelled: { icon: "close-outline", color: "#8C4A50", bg: AppColors.primaryLight },
  refund: { icon: "cash-outline", color: LUXURY_PALETTE.accentGold, bg: LUXURY_PALETTE.goldSoft },
  message: { icon: "chatbubble-outline", color: LUXURY_PALETTE.primary, bg: LUXURY_PALETTE.primarySoft },
  request: { icon: "compass-outline", color: LUXURY_PALETTE.primary, bg: LUXURY_PALETTE.primarySoft },
  default: { icon: "notifications-outline", color: LUXURY_PALETTE.primary, bg: LUXURY_PALETTE.primarySoft },
};

// دالة الترجمة الذكية والديناميكية
function translateNotification(title = "", message = "") {
  let cleanTitle = title.trim();
  let cleanMsg = message.trim();

  const lowerTitle = cleanTitle.toLowerCase();
  const lowerMsg = cleanMsg.toLowerCase();

  let translatedTitle = cleanTitle;
  let translatedMessage = cleanMsg;
  let detectedType = "default";

  // 1. وصول المنسق وبدء الجلسة (Check-in)
  if (lowerTitle.includes("checked in") || lowerTitle.includes("check in")) {
    translatedTitle = "وصل المنسق إلى الموقع";
    translatedMessage = "أكّد المنسق وصوله، وبدأت جلسة التنسيق والمرافقة الآن.";
    detectedType = "checkin";
  }

  // 2. عروض الأسعار الجديدة مع استخراج السعر ديناميكياً (New Offer)
  else if (lowerTitle.includes("offer") || lowerMsg.includes("submitted an offer")) {
    translatedTitle = "عرض سعر جديد";
    detectedType = "offer";
    // استخراج أي رقم موجود في الرسالة (مثلاً 1000 أو 600 أو 500)
    const priceMatch = cleanMsg.match(/\d+/);
    if (priceMatch) {
      translatedMessage = `قدّم لكِ المنسق عرض سعر بقيمة ${priceMatch[0]} ج.م على طلبك.`;
    } else {
      translatedMessage = "وصلك عرض سعر جديد من أحد المنسقين على طلبك.";
    }
  }

  // 3. نجاح الدفع والضمان المالي (Payment Succeeded / Escrow)
  else if (lowerTitle.includes("payment") || lowerTitle.includes("escrow") || lowerMsg.includes("escrow")) {
    translatedTitle = "تم تأكيد الدفع والضمان";
    translatedMessage = "تم تأمين المبلغ بنجاح عبر حساب الضمان. المحادثة مفتوحة الآن لمتابعة تفاصيل موعدك.";
    detectedType = "payment";
  }

  // 4. استرداد المبلغ (Refund)
  else if (lowerTitle.includes("refund")) {
    translatedTitle = "تم استرداد المبلغ";
    translatedMessage = "تمت معالجة استرداد المبلغ لحسابك وفقاً لسياسة الإلغاء المعتمدة.";
    detectedType = "refund";
  }

  // 5. إلغاء الموعد (Cancelled)
  else if (lowerTitle.includes("cancel")) {
    translatedTitle = "تم إلغاء الموعد";
    translatedMessage = "تم إلغاء موعد الحجز المجدول مسبقاً.";
    detectedType = "cancelled";
  }

  // 6. قبول العرض وتأكيد الحجز (Offer Accepted / Booking Confirmed)
  else if (lowerTitle.includes("accepted") || lowerTitle.includes("booking confirmed")) {
    translatedTitle = "تم قبول العرض وتأكيد الحجز";
    translatedMessage = "وافق العميل على عرض السعر، وأصبح الموعد مجدولاً بنجاح.";
    detectedType = "checkin";
  }

  // 7. طلب جديد بالقرب منك (Broadcast Requests)
  else if (lowerTitle.includes("request") || lowerMsg.includes("posted")) {
    translatedTitle = "طلب مرافقة متاح بالقرب منك";
    detectedType = "request";
    const serviceMatch = cleanMsg.match(/"([^"]+)"/);
    if (serviceMatch) {
      translatedMessage = `قام عميل بنشر طلب "${serviceMatch[1]}" في منطقتك.`;
    } else {
      translatedMessage = "تم نشر طلب مرافقة وتنسيق جديد بالقرب من موقعك.";
    }
  }

  // 8. رسالة جديدة (Chat / Messages)
  else if (lowerTitle.includes("message") || lowerTitle.includes("رسالة")) {
    translatedTitle = "رسالة جديدة";
    detectedType = "message";
    // الرسالة تبقى كما هي لأنها نص الدردشة القادم من المستخدم
    translatedMessage = cleanMsg;
  }

  // 9. اكتمال الجلسة (Session Completed)
  else if (lowerTitle.includes("completed")) {
    translatedTitle = "اكتملت الجلسة بنجاح";
    translatedMessage = "اكتملت جلسة المرافقة بنجاح، ومستحقاتك المالية جاهزة للتحويل.";
    detectedType = "payment";
  }
  else if (lowerTitle.includes("identity") || lowerTitle.includes("verification")) {
    translatedTitle = "تم توثيق هويتك بنجاح";
    translatedMessage = "تم التحقق من مستندات هويتك بنجاح، يمكنك الآن استخدام كافة مميزات التطبيق بحرية.";
    detectedType = "payment"; // لأخذ أيقونة الأمان واللون الذهبي الراقي
  }

  return { translatedTitle, translatedMessage, detectedType };
}

export default function NotificationCard({ notification, onPress }) {
  const { translatedTitle, translatedMessage, detectedType } = translateNotification(
    notification.title,
    notification.message
  );

  const config = iconConfig[detectedType] || iconConfig.default;
  const isUnread = !notification.isRead && !notification.read;

  return (
    <TouchableOpacity
      style={[styles.card, isUnread && styles.unreadCard]}
      onPress={() => onPress(notification)}
      activeOpacity={0.82}
    >
      <View style={[styles.iconWrapper, { backgroundColor: config.bg }]}>
        <Ionicons name={config.icon} size={20} color={config.color} />
      </View>

      <View style={styles.textWrapper}>
        <Text style={[styles.title, isUnread && styles.unreadTitle]}>
          {translatedTitle}
        </Text>
        <Text style={styles.message} numberOfLines={2}>
          {translatedMessage}
        </Text>
      </View>

      {isUnread && <View style={styles.unreadDot} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: AppColors.white,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: LUXURY_PALETTE.border,
    shadowColor: AppColors.text,
    shadowOpacity: 0.03,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  unreadCard: {
    backgroundColor: AppColors.white,
    borderColor: LUXURY_PALETTE.unreadBorder,
    borderRightWidth: 3.5,
    borderRightColor: LUXURY_PALETTE.primary,
  },
  iconWrapper: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 14,
  },
  textWrapper: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
    color: LUXURY_PALETTE.neutralDark,
    textAlign: "right",
    marginBottom: 4,
  },
  unreadTitle: {
    color: LUXURY_PALETTE.primary,
    fontWeight: "800",
  },
  message: {
    fontSize: 12.5,
    color: LUXURY_PALETTE.neutralSub,
    textAlign: "right",
    lineHeight: 18,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: LUXURY_PALETTE.unreadDot,
    marginLeft: 8,
  },
});