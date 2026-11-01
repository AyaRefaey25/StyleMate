
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import NotificationCard from "./NotificationCard";

export default function NotificationSection({ title, notifications, onPressNotification }) {
  if (notifications.length === 0) return null;
  // ↑ لو القسم فاضي (زي "إمبارح" لو مفيش فيه إشعارات)
  //   منعرضش عنوان بدون محتوى تحته

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {notifications.map((notification) => (
        <NotificationCard
          key={notification.id}
          notification={notification}
          onPress={onPressNotification}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#999",
    textAlign: "right",
    marginBottom: 10,
  },
});