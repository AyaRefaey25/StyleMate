import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import ExploreScreen from "../../screens/customer/helper/ExploreScreen";
import HelperProfileScreen from "../../screens/customer/helper/HelperPublicProfileScreen";
import BookingRequestScreen from "../../screens/customer/helper/BookingRequestScreen";
import VerificationScreen from "../../screens/auth/VerificationScreen";
import VerificationPendingScreen from "../../screens/auth/companion/VerificationPendingScreen";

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
      {/* تنبيه التوثيق في الحجز المباشر بيودّي هنا */}
      <Stack.Screen name="Verification" component={VerificationScreen} />
      <Stack.Screen name="VerificationPending" component={VerificationPendingScreen} />
    </Stack.Navigator>
  );
}