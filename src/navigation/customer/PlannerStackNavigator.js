import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import PlannerScreen from "../../screens/PlannerScreen";
import AddPersonalEventScreen from "../../screens/AddPersonalEventScreen";
import BookingDetails from "../../screens/BookingDetailsScreen";
import CheckoutScreen from "../../screens/customer/profile/CheckoutScreen";
import ChatScreen from "../../screens/chat/ChatScreen";
import MeetingMapScreen from "../../screens/common/MeetingMapScreen";
import BookingReviewsScreen from "../../screens/common/BookingReviewsScreen";
import { withGuestGuard } from "../../components/GuestPrompt";

const Stack = createNativeStackNavigator();

function PlannerStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="PlannerHome" component={PlannerScreen} />
      <Stack.Screen name="AddPersonalEvent" component={AddPersonalEventScreen} />
      <Stack.Screen name="BookingDetails" component={BookingDetails} />
      <Stack.Screen name="BookingReviews" component={BookingReviewsScreen} />
      <Stack.Screen name="CheckoutScreen" component={CheckoutScreen} />
      <Stack.Screen name="ChatScreen" component={ChatScreen} />
      <Stack.Screen name="MeetingMap" component={MeetingMapScreen} />
    </Stack.Navigator>
  );
}

// ✅ المخطط والحجوزات للمستخدمين المسجلين فقط
export default withGuestGuard(PlannerStackNavigator, {
  title: "مخططك الخاص",
  message: "سجّل دخولك لمتابعة حجوزاتك ومواعيدك.",
  icon: "calendar-outline",
});