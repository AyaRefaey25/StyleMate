
import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import BackButton from "../shared/BackButton";

export default function NotificationHeader({ navigation }) {
  return (
    <View style={styles.header}>
      <BackButton />
      <Text style={styles.title}>الإشعارات</Text>
      <View style={{ width: 38 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#222",
  },
});