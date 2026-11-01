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
    <Ionicons name="person-outline" size={19} color="#7C313D" />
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
            <Ionicons name="notifications-outline" size={18} color="#1F1A1B" />
            {unreadCount > 0 && <View style={styles.badgeDot} />}
          </TouchableOpacity>

          {/* زر البلانر */}
          <TouchableOpacity
            style={styles.iconCircle}
            activeOpacity={0.7}
            onPress={() => navigation.navigate("PlannerStack")}
          >
            <Ionicons name="calendar-outline" size={18} color="#1F1A1B" />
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
    paddingBottom: 14,
  },
  topCard: {
    backgroundColor: "#7C313D", // طبقة شبه شفافة راقية تندمج مع خلفية البورجندي
    borderRadius: 22,
    paddingVertical: 10,
    paddingHorizontal: 14,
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
    fontSize: 14,
    color: "#E8DCC4", // بيج كريمي دافئ (Accent)
    fontWeight: "600",
  },
  userNameText: {
    fontSize: 16.5,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  leftIconsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FBF9F7", // أوف وايت عاجي
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    position: "relative",
  },
 avatarImg: {
  width: "100%",
  height: "100%",
  borderRadius: 20,
},
  badgeDot: {
    position: "absolute",
    top: 2,
    left: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#7C313D", // بورجندي صريح للإشعار
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
});