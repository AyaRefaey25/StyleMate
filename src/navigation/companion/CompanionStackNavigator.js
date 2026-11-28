import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import CompanionHomeScreen from "../../screens/companion/CompanionHomeScreen";

import SendOfferScreen from "../../screens/companion/offers/SendOfferScreen";
import RequestDetailsScreen from "../../screens/companion/Bookings/RequestDetailsScreen";
import NotificationsScreen from '../../screens/common/NotificationsScreen';
import ChatScreen from "../../screens/chat/ChatScreen"; 
import BookingDetailsScreen from "../../screens/BookingDetailsScreen";
import BookingDisputeScreen from "../../screens/BookingDisputeScreen";
import SecuritySettingsScreen from "../../screens/settings/SecuritySettingsScreen";
import ReportProblemScreen from '../../screens/settings/ReportProblemScreen';
import NoShowResponseScreen from '../../screens/common/NoShowResponseScreen';
import BookingReviewsScreen from '../../screens/common/BookingReviewsScreen';
import ForgotPasswordScreen from "../../screens/auth/ForgotPasswordScreen";
import SettingsScreen from "../../screens/customer/profile/SettingsScreen";
import VerificationScreen from "../../screens/auth/VerificationScreen";
import VerificationPendingScreen from "../../screens/auth/companion/VerificationPendingScreen";
const Stack = createNativeStackNavigator();

export default function CompanionStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen
        name="CompanionHome"
        component={CompanionHomeScreen}
      />

      <Stack.Screen 
      name="SendOffer"
      component={SendOfferScreen}
      />

      <Stack.Screen
      name="RequestDetails"
      component={RequestDetailsScreen}/>
       <Stack.Screen name="Notifications" component={NotificationsScreen} />

       <Stack.Screen name="ChatScreen" component={ChatScreen} />
       <Stack.Screen name="BookingDetails" component={BookingDetailsScreen} />
       <Stack.Screen name="BookingDispute" component={BookingDisputeScreen} />
       <Stack.Screen name="SecuritySettings" component={SecuritySettingsScreen} />
       <Stack.Screen name="ReportProblem" component={ReportProblemScreen} />
       <Stack.Screen name="NoShowResponse" component={NoShowResponseScreen} />
       <Stack.Screen name="BookingReviews" component={BookingReviewsScreen} />
       <Stack.Screen name="ClientReviews" component={BookingReviewsScreen} />
       <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
       <Stack.Screen name="Settings" component={SettingsScreen} />
       <Stack.Screen name="Verification" component={VerificationScreen} />
       <Stack.Screen name="VerificationPending" component={VerificationPendingScreen} />
       
    </Stack.Navigator>
  );
}