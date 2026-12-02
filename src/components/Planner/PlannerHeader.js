import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DayTimeline from "./DayTimeline";
import { AppColors } from "../../styles/colors";

export default function PlannerHeader({
  selectedDay,
  onSelectDay,
}) {

  const today = new Date();

  const monthName = today.toLocaleString("en-US", {
    month: "long",
  });

  const year = today.getFullYear();

  return (
    <View style={styles.container}>

      <View style={styles.topRow}>

        <View>

          <Text style={styles.title}>
            Planner
          </Text>

          <Text style={styles.date}>
            {monthName} {year}
          </Text>

        </View>

    
      </View>

<DayTimeline
  selectedDay={selectedDay}
  onSelectDay={onSelectDay}
/>
    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    backgroundColor: "#fff",
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
  },

  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1F2937",
  },

  date: {
    marginTop: 4,
    color: AppColors.gray500,
    fontSize: 15,
  },


});