
import React from "react";
import {
  ScrollView,
  TouchableOpacity,
  Text,
  StyleSheet,
} from "react-native";
import { AppColors } from "../../styles/colors";

export default function DayTimeline( {
  selectedDay,
  onSelectDay,
}) {



  const days = [];

  for (let i = 1; i <= 31; i++) {
    days.push(i);
  }

  return (

    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.daysContainer}
    >

      {days.map((day) => {

        const active = day === selectedDay;

        return (

          <TouchableOpacity
            key={day}
          onPress={() => onSelectDay(day)}
            style={[
              styles.dayCard,
              active && styles.activeDay,
            ]}
          >

            <Text
              style={[
                styles.dayText,
                active && styles.activeText,
              ]}
            >
              {day}
            </Text>

          </TouchableOpacity>

        );

      })}

    </ScrollView>

  );
}

const styles = StyleSheet.create({

  daysContainer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 15,
  },

  dayCard: {
    width: 48,
    height: 58,
    borderRadius: 15,
    marginRight: 12,
    backgroundColor: AppColors.gray100,
    justifyContent: "center",
    alignItems: "center",
  },

  activeDay: {
    backgroundColor: "#eea5bd",
  },

  dayText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#374151",
  },

  activeText: {
    color: "#fff",
  },

});