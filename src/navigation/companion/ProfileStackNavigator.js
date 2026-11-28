import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import HelperProfileScreen from "../../screens/companion/HelperProfileScreen";
import EditProfileScreen from "../../screens/companion/EditProfileScreen";
import BookingRequestsScreen from "../../screens/companion/Bookings/BookingRequestsScreen";
import EarningsScreen from "../../screens/companion/EarningsScreen";
import AchievementsScreen from "../../screens/companion/AchievementsScreen";
import NotificationsScreen from "../../screens/common/NotificationsScreen";
import PlannerScreen from "../../screens/PlannerScreen";
import SettingsScreen from "../../screens/customer/profile/SettingsScreen";
import CompanionHomeScreen from "../../screens/companion/CompanionHomeScreen";

// شاشات التوثيق والأرباح
import VerificationScreen from "../../screens/auth/VerificationScreen";
import VerificationPendingScreen from "../../screens/auth/companion/VerificationPendingScreen";
import CriminalRecordScreen from "../../screens/auth/companion/CriminalRecordScreen";
import RequestDetailsScreen from "../../screens/companion/Bookings/RequestDetailsScreen";
import PayoutSettingsScreen from "../../screens/companion/PayoutSettingsScreen"; // شاشة إعدادات الأرباح المفقودة
import ConversationsListScreen from "../../screens/chat/ConversationsListScreen";
import ChatScreen from "../../screens/chat/ChatScreen";
import SendOfferScreen from "../../screens/companion/offers/SendOfferScreen";

// شاشات الإعدادات والدعم المشتركة
import HelpSupportScreen from "../../screens/settings/HelpSupportScreen";
import ContactUsScreen from "../../screens/settings/ContactUsScreen";
import ReportProblemScreen from "../../screens/settings/ReportProblemScreen";
import AboutMurafiqScreen from "../../screens/settings/AboutMurafiqScreen";
import MeetingMapScreen from "../../screens/common/MeetingMapScreen";
import SecuritySettingsScreen from "../../screens/settings/SecuritySettingsScreen";
import BookingDisputeScreen from "../../screens/BookingDisputeScreen";

import BookingDetailsScreen from "../../screens/BookingDetailsScreen";
import NoShowResponseScreen from "../../screens/common/NoShowResponseScreen";
import BookingReviewsScreen from "../../screens/common/BookingReviewsScreen";

const Stack = createNativeStackNavigator();

export default function ProfileStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="CompanionHome">
      <Stack.Screen name="CompanionHome" component={CompanionHomeScreen} />
      <Stack.Screen name="HelperProfile" component={HelperProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="Bookings" component= {BookingRequestsScreen} />
      <Stack.Screen name="Earnings" component={EarningsScreen} />
      <Stack.Screen name="Achievements" component={AchievementsScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Planner" component={PlannerScreen} />

      {/* شاشات التوثيق وإعدادات سحب الأرباح */}
      <Stack.Screen name="Verification" component={VerificationScreen} />
      <Stack.Screen name="VerificationPending" component={VerificationPendingScreen} />
      <Stack.Screen name="CriminalRecord" component={CriminalRecordScreen} />
      <Stack.Screen name="PayoutSettings" component={PayoutSettingsScreen} />

      <Stack.Screen name="RequestDetails" component={RequestDetailsScreen} />
      <Stack.Screen name="ConversationsList" component={ConversationsListScreen} />
      <Stack.Screen name="ChatScreen" component={ChatScreen} />
      <Stack.Screen name="SendOffer" component={SendOfferScreen} />

      {/* شاشات الإعدادات والدعم */}
      <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
      <Stack.Screen name="ContactUs" component={ContactUsScreen} />
      <Stack.Screen name="ReportProblem" component={ReportProblemScreen} />
      <Stack.Screen name="AboutMurafiq" component={AboutMurafiqScreen} />
      <Stack.Screen name="SecuritySettings" component={SecuritySettingsScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />

      {/* شاشات النزاعات، عدم الحضور، والتقييمات */}
      <Stack.Screen name="BookingDispute" component={BookingDisputeScreen} />
      <Stack.Screen name="NoShowResponse" component={NoShowResponseScreen} />
      <Stack.Screen name="BookingReviews" component={BookingReviewsScreen} />
      <Stack.Screen name="ClientReviews" component={BookingReviewsScreen} />

      <Stack.Screen name="MeetingMap" component={MeetingMapScreen} />
      <Stack.Screen name="BookingDetails" component={BookingDetailsScreen} />
    </Stack.Navigator>
  );
}