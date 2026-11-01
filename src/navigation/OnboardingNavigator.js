import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import PhoneNumberScreen from "../screens/auth/PhoneNumberScreen";
import AddressScreen from "../screens/auth/AddressScreen";
import VerificationScreen from "../screens/auth/VerificationScreen";
import CriminalRecordScreen from "../screens/auth/companion/CriminalRecordScreen";
import VerificationPendingScreen from "../screens/auth/companion/VerificationPendingScreen";

const Stack = createNativeStackNavigator();

export default function OnboardingNavigator({ initialRouteName = "PhoneNumber" }) {
  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="PhoneNumber" component={PhoneNumberScreen} />
      <Stack.Screen name="Address" component={AddressScreen} />
      <Stack.Screen name="Verification" component={VerificationScreen} />
      <Stack.Screen name="CriminalRecord" component={CriminalRecordScreen} />
      <Stack.Screen
        name="VerificationPending"
        component={VerificationPendingScreen}
      />
    </Stack.Navigator>
  );
}