import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import EarningsScreen from "../../screens/companion/EarningsScreen";
import PayoutSettingsScreen from "../../screens/companion/PayoutSettingsScreen";

const Stack = createNativeStackNavigator();

export default function EarningsStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="Earnings">
      <Stack.Screen name="Earnings" component={EarningsScreen} />
      <Stack.Screen name="PayoutSettings" component={PayoutSettingsScreen} />
    </Stack.Navigator>
  );
}