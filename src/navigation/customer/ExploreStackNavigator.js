import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import ExploreScreen from "../../screens/customer/helper/ExploreScreen";
import HelperProfileScreen from "../../screens/customer/helper/HelperPublicProfileScreen";
import BookingRequestScreen from "../../screens/customer/helper/BookingRequestScreen";

const Stack = createNativeStackNavigator();

export default function ExploreStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {/* 1. الشاشة الرئيسية للاستكشاف */}
      <Stack.Screen name="ExploreMain" component={ExploreScreen} />

      {/* 2. شاشة بروفايل المرافق العام */}
      <Stack.Screen name="HelperProfile" component={HelperProfileScreen} />

      {/* 3. شاشة طلب حجز الموعد المباشر */}
      <Stack.Screen name="CreateBooking" component={BookingRequestScreen} />
    </Stack.Navigator>
  );
}