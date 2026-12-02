import React, { useContext } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../../context/AuthContext";
import { formatAverageRating, getRatingSummary } from "../../utils/reviewUtils";
import { AppColors } from "../../styles/colors";

export default function BookingCard({
  booking,
  onOpenChat,
  onOpenDetails,
  statusLabel = "حجز مؤكد",
}) {
  const { user } = useContext(AuthContext);

  const raw = booking?.raw || booking || {};
  const currentUserId = String(user?._id || user?.id || "");

  // استخراج كائنات العميل والمرافق بمرونة
  const clientObj = raw.clientId || raw.client || {};
  const stylistObj = raw.stylistId || raw.stylist || {};
  const stylistRating = getRatingSummary(stylistObj);

  // هل المستخدم الحالي هو المرافق؟
  const isStylist =
    String(user?.role || "").toLowerCase() === "stylist" ||
    String(user?.role || "").toLowerCase() === "companion" ||
    String(stylistObj._id || stylistObj.id || "") === currentUserId ||
    String(stylistObj.user?._id || stylistObj.user || "") === currentUserId;

  // استخراج الأسماء بكل الاحتمالات الممكنة في الباك إند
  const clientName =
    clientObj.name ||
    clientObj.fullName ||
    clientObj.userName ||
    raw.clientName ||
    booking.clientName ||
    "العميل";

  const stylistName =
    stylistObj.name ||
    stylistObj.fullName ||
    stylistObj.nameAr ||
    stylistObj.user?.name ||
    raw.companionName ||
    booking.companionName ||
    "مرافق مظهر";

  // استخراج الصور بكل الاحتمالات الممكنة
  const clientPhoto =
    clientObj.profileImage ||
    clientObj.avatar ||
    clientObj.photo ||
    raw.clientPhoto ||
    booking.clientPhoto ||
    null;

  const stylistPhoto =
    stylistObj.profileImage ||
    stylistObj.avatar ||
    stylistObj.photo ||
    stylistObj.user?.profileImage ||
    raw.companionPhoto ||
    booking.companionPhoto ||
    null;

  const displayName = isStylist ? clientName : stylistName;
  const displayPhoto = isStylist ? clientPhoto : stylistPhoto;
  const displayRole = isStylist ? "العميل" : "مرافق مظهر";

  const handleChatPress = () => {
    if (onOpenChat) {
      onOpenChat();
    } else {
      console.log("⚠️ BookingCard: onOpenChat prop مفقود");
    }
  };

  return (
    <View style={styles.card}>
      {/* رأس الكارت: الصورة والاسم وشارة الجلسة */}
      <View style={styles.header}>
        <View style={styles.leftSection}>
          {displayPhoto ? (
            <Image source={{ uri: displayPhoto }} style={styles.image} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitial}>{displayName.charAt(0).toUpperCase()}</Text>
            </View>
          )}

          <View style={styles.nameBlock}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{displayName}</Text>
              <Text style={styles.roleSub}>({displayRole})</Text>
            </View>

            {!isStylist ? (
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={13} color={AppColors.gold} />
                <Text style={styles.rating}>
                  {formatAverageRating(stylistRating.averageRating)} ({stylistRating.totalReviews})
                </Text>
                <Text style={styles.verifiedBadge}>• موثق</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.sessionBadge}>
          <Ionicons name="bag-handle-outline" size={12} color={AppColors.text} />
          <Text style={styles.sessionBadgeText}>جلسة تسوق</Text>
        </View>
      </View>

      {/* تفاصيل الموعد والمكان */}
      <View style={styles.infoContainer}>
        <View style={styles.infoRow}>
          <View style={styles.infoIconWrapper}>
            <Ionicons name="time-outline" size={15} color={AppColors.primary} />
          </View>
          <Text style={styles.infoText}>
            {booking.startTime || raw.time || "18:00"} (ساعتان)
          </Text>
        </View>

        <View style={styles.infoRow}>
          <View style={styles.infoIconWrapper}>
            <Ionicons name="location-outline" size={15} color={AppColors.primary} />
          </View>
          <Text style={styles.infoText} numberOfLines={1}>
            {raw.meetingLocation?.address || raw.location || booking.location || "القاهرة"}
          </Text>
        </View>
      </View>

      {/* السعر والحالة */}
      <View style={styles.priceRow}>
        <View style={styles.priceContainer}>
          <Ionicons name="cash-outline" size={15} color={AppColors.primary} />
          <Text style={styles.price}>{raw.totalPrice || booking.price || 300} جنيه</Text>
        </View>

        <View style={[styles.statusConfirmed, statusLabel !== "حجز مؤكد" && styles.statusDisputed]}>
          <Text style={styles.statusText}>{statusLabel}</Text>
        </View>
      </View>

      {/* أزرار الإجراءات (محادثة + تفاصيل) بتوزيع أنيق ومتوازن */}
      <View style={styles.buttons}>
        <TouchableOpacity
          style={styles.chatButton}
          activeOpacity={0.85}
          onPress={handleChatPress}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={AppColors.white} />
          <Text style={styles.chatButtonText}>محادثة</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.detailsButton}
          activeOpacity={0.85}
          onPress={onOpenDetails}
        >
          <Ionicons name="document-text-outline" size={16} color={AppColors.text} />
          <Text style={styles.detailsButtonText}>التفاصيل</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 22,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: AppColors.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  header: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  leftSection: {
    flexDirection: "row-reverse",
    alignItems: "center",
    flex: 1,
  },
  image: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginLeft: 12,
    backgroundColor: AppColors.background,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginLeft: 12,
    backgroundColor: AppColors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  avatarInitial: {
    fontSize: 17,
    fontWeight: "800",
    color: AppColors.primary,
  },
  nameBlock: {
    alignItems: "flex-end",
  },
  nameRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  name: {
    fontSize: 15,
    fontWeight: "800",
    color: AppColors.text,
  },
  roleSub: {
    fontSize: 11,
    color: AppColors.textMuted,
  },
  ratingRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginTop: 3,
    gap: 4,
  },
  rating: {
    color: AppColors.text,
    fontSize: 11.5,
    fontWeight: "700",
  },
  verifiedBadge: {
    color: AppColors.primary,
    fontSize: 11,
    fontWeight: "600",
  },
  sessionBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: AppColors.gold,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    gap: 4,
  },
  sessionBadgeText: {
    color: AppColors.text,
    fontWeight: "700",
    fontSize: 11,
  },
  infoContainer: {
    backgroundColor: AppColors.background,
    borderRadius: 14,
    padding: 10,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: AppColors.border,
    gap: 6,
  },
  infoRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  infoIconWrapper: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: AppColors.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  infoText: {
    fontSize: 12.5,
    color: AppColors.text,
    fontWeight: "600",
  },
  priceRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    marginBottom: 12,
  },
  priceContainer: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: AppColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
  },
  price: {
    color: AppColors.primary,
    fontWeight: "800",
    fontSize: 13.5,
  },
  statusConfirmed: {
    backgroundColor: AppColors.gold,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusDisputed: {
    backgroundColor: AppColors.primaryLight,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
  },
  statusText: {
    color: AppColors.text,
    fontSize: 11,
    fontWeight: "700",
  },
  buttons: {
    flexDirection: "row-reverse",
    gap: 10,
  },
  chatButton: {
    flex: 1.2,
    height: 42,
    backgroundColor: AppColors.primary,
    borderRadius: 14,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  chatButtonText: {
    color: AppColors.white,
    fontWeight: "700",
    fontSize: 12.5,
  },
  detailsButton: {
    flex: 1,
    height: 42,
    backgroundColor: AppColors.background,
    borderRadius: 14,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: AppColors.border,
    gap: 6,
  },
  detailsButtonText: {
    color: AppColors.text,
    fontWeight: "700",
    fontSize: 12.5,
  },
});