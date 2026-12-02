import React, { useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { AuthContext } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { AppColors } from "../styles/colors";

export default function Header({ onNotificationPress }) {
  const navigation = useNavigation();
  const { user, isGuest } = useContext(AuthContext);

  const { notifications = [] } = useNotification();
  const unreadCount = notifications.filter(
    (n) => n.isRead === false || n.read === false || n.status === "unread"
  ).length;

  const displayName =
    user?.name ||
    user?.fullName ||
    user?.email?.split("@")[0] ||
    (isGuest ? "ضيفنا" : "مستخدم");

  return (
    <View style={styles.headerBanner}>
      <View style={styles.topCard}>
        {/* صف أيقونات الحساب والإشعارات والبلانر */}
        <View style={styles.leftIconsRow}>
          <TouchableOpacity
            style={styles.iconCircle}
            onPress={() => navigation.navigate("ProfileStack")}
            activeOpacity={0.7}
          >
            {user?.profileImage ? (
              <Image source={{ uri: user.profileImage }} style={styles.avatarImg} />
            ) : (
              <Ionicons name="person-outline" size={18} color={AppColors.primary} />
            )}
          </TouchableOpacity>

          {/* زر الإشعارات مع شارة التنبيه */}
          <TouchableOpacity
            style={styles.iconCircle}
            activeOpacity={0.7}
            onPress={() => {
              if (onNotificationPress) onNotificationPress();
              else alert("لا توجد إشعارات جديدة حالياً");
            }}
          >
            <Ionicons name="notifications-outline" size={17} color={AppColors.text} />
            {unreadCount > 0 && <View style={styles.badgeDot} />}
          </TouchableOpacity>

          {/* زر البلانر */}
          <TouchableOpacity
            style={styles.iconCircle}
            activeOpacity={0.7}
            onPress={() => navigation.navigate("PlannerStack")}
          >
            <Ionicons name="calendar-outline" size={17} color={AppColors.text} />
          </TouchableOpacity>
        </View>

        {/* عبارة الترحيب واسم المستخدم */}
        <View style={styles.greetingWrapper}>
          <Text style={styles.greetingText}>
            مرحباً، <Text style={styles.userNameText}>{displayName}</Text>
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerBanner: {
    width: "100%",
  },
  topCard: {
    backgroundColor: AppColors.primary, // بورجندي متناسق مع الهوية
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
  },
  greetingWrapper: {
    alignItems: "flex-end",
  },
  greetingText: {
    fontSize: 13,
    color: AppColors.gold,
    fontWeight: "600",
  },
  userNameText: {
    fontSize: 15,
    fontWeight: "800",
    color: AppColors.white,
  },
  leftIconsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AppColors.background,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: AppColors.border,
    position: "relative",
  },
  avatarImg: {
    width: "100%",
    height: "100%",
    borderRadius: 17,
  },
  badgeDot: {
    position: "absolute",
    top: 2,
    left: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: AppColors.primary,
    borderWidth: 1,
    borderColor: AppColors.white,
  },
});