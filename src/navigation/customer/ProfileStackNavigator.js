import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import ProfileScreen from "../../screens/customer/profile/ProfileScreen";
import EditProfileScreen from "../../screens/customer/profile/EditProfileScreen";
import SettingsScreen from "../../screens/customer/profile/SettingsScreen";
import VerificationScreen from "../../screens/auth/VerificationScreen";
import VerificationPendingScreen from "../../screens/auth/companion/VerificationPendingScreen";
import ClientRequestsScreen from "../../screens/customer/Requests/ClientRequestsScreen";
import PostRequestScreen from "../../screens/customer/Requests/PostRequestScreen";
import OffersScreen from "../../screens/customer/Requests/OffersScreen";
import CheckoutScreen from "../../screens/customer/profile/CheckoutScreen";
import PaymentHistoryScreen from "../../screens/customer/profile/PaymentHistoryScreen";
import ConversationsListScreen from "../../screens/chat/ConversationsListScreen";
import ChatScreen from "../../screens/chat/ChatScreen";
import AIChatScreen from "../../screens/chat/AIChatScreen"; // الدردشة مع الذكاء الاصطناعي
import PlannerScreen from "../../screens/PlannerScreen";
import MeetingMapScreen from "../../screens/common/MeetingMapScreen";
import NoShowResponseScreen from "../../screens/common/NoShowResponseScreen";
import BookingDisputeScreen from "../../screens/BookingDisputeScreen";

// شاشات الإعدادات والدعم المشتركة
import HelpSupportScreen from "../../screens/settings/HelpSupportScreen";
import ContactUsScreen from "../../screens/settings/ContactUsScreen";
import ReportProblemScreen from "../../screens/settings/ReportProblemScreen";
import AboutMurafiqScreen from "../../screens/settings/AboutMurafiqScreen";
import SecuritySettingsScreen from "../../screens/settings/SecuritySettingsScreen";
import { withGuestGuard } from "../../components/GuestPrompt";

const Stack = createNativeStackNavigator();

function ProfileStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="Verification" component={VerificationScreen} />
      <Stack.Screen name="VerificationPending" component={VerificationPendingScreen} />
      <Stack.Screen name="ClientRequests" component={ClientRequestsScreen} />
      <Stack.Screen name="PostRequest" component={PostRequestScreen} />
      <Stack.Screen name="OffersScreen" component={OffersScreen} />
      <Stack.Screen name="Planner" component={PlannerScreen} />
      <Stack.Screen name="CheckoutScreen" component={CheckoutScreen} />
      <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} />
      <Stack.Screen name="ConversationsList" component={ConversationsListScreen} />
      <Stack.Screen name="ChatScreen" component={ChatScreen} />
      <Stack.Screen name="AIChatScreen" component={AIChatScreen} />

      {/* شاشات الإعدادات والدعم */}
      <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
      <Stack.Screen name="ContactUs" component={ContactUsScreen} />
      <Stack.Screen name="ReportProblem" component={ReportProblemScreen} />
      <Stack.Screen name="NoShowResponse" component={NoShowResponseScreen} />
      <Stack.Screen name="AboutMurafiq" component={AboutMurafiqScreen} />
      <Stack.Screen name="MeetingMap" component={MeetingMapScreen} />
      <Stack.Screen name="BookingDispute" component={BookingDisputeScreen} />
      <Stack.Screen name="SecuritySettings" component={SecuritySettingsScreen} />
    </Stack.Navigator>
  );
}

// ✅ الضيف مش بيدخل أي شاشة جوه البروفايل (طلبات، عروض، دفع، إعدادات...)
export default withGuestGuard(ProfileStackNavigator, {
  title: "ملفك الشخصي",
  message: "سجّل دخولك لعرض ملفك الشخصي وإدارة طلباتك وحجوزاتك.",
  icon: "person-outline",
});