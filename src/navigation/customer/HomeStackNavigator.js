import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from '../../screens/customer/HomeScreen';
import PostRequestScreen from '../../screens/customer/Requests/PostRequestScreen';
import OffersReceivedScreen from '../../screens/customer/Requests/OffersScreen';
import PlannerStackNavigator from './PlannerStackNavigator';
import ProfileStackNavigator from './ProfileStackNavigator';
import ProcessClothScreen from '../../screens/customer/wardrobe/ProcessClothScreen';
import OffersScreen from "../../screens/customer/Requests/OffersScreen";
import ClientRequestsScreen from "../../screens/customer/Requests/ClientRequestsScreen";
import NotificationsScreen from '../../screens/common/NotificationsScreen';
import OfferDetailsScreen from '../../screens/customer/Requests/OfferDetailsScreen';
import RequestDetailsScreen from '../../screens/customer/Requests/RequestDetailsScreen';
import ChatScreen from '../../screens/chat/ChatScreen';
import BookingDetailsScreen from '../../screens/BookingDetailsScreen'; 
import AIChatScreen from '../../screens/chat/AIChatScreen'; // استيراد شاشة الدردشة مع الذكاء الاصطناعي
import BookingDisputeScreen from "../../screens/BookingDisputeScreen";
import SecuritySettingsScreen from "../../screens/settings/SecuritySettingsScreen";
import ReportProblemScreen from '../../screens/settings/ReportProblemScreen';
import NoShowResponseScreen from '../../screens/common/NoShowResponseScreen';
import BookingReviewsScreen from '../../screens/common/BookingReviewsScreen';
import ForgotPasswordScreen from "../../screens/auth/ForgotPasswordScreen";
import VerificationScreen from "../../screens/auth/VerificationScreen";
import VerificationPendingScreen from "../../screens/auth/companion/VerificationPendingScreen";
import ExploreScreen from "../../screens/customer/helper/ExploreScreen";
import HelperProfileScreen from "../../screens/customer/helper/HelperPublicProfileScreen";
import BookingRequestScreen from "../../screens/customer/helper/BookingRequestScreen";



const Stack = createNativeStackNavigator();

export default function HomeStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HomeMain" component={HomeScreen} />
      <Stack.Screen name="PostRequest" component={PostRequestScreen} />
      <Stack.Screen name="Offers" component={OffersReceivedScreen} />
      <Stack.Screen name="PlannerStack" component={PlannerStackNavigator} />
      <Stack.Screen name="ProfileStack" component={ProfileStackNavigator} />
      <Stack.Screen name="ProcessClothScreen" component={ProcessClothScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="OffersScreen" component={OffersScreen} />
<Stack.Screen name="ClientRequests" component={ClientRequestsScreen} />

<Stack.Screen name="OfferDetailsScreen" component={OfferDetailsScreen} />
<Stack.Screen name="RequestDetails" component={RequestDetailsScreen} />
<Stack.Screen name="ChatScreen" component={ChatScreen} />
<Stack.Screen name="AIChatScreen" component={AIChatScreen} />
<Stack.Screen name="ExploreMain" component={ExploreScreen} />
 <Stack.Screen name="CreateBooking" component={BookingRequestScreen} />
<Stack.Screen 
  name="BookingDetails" 
  component={BookingDetailsScreen} 
  options={{ headerShown: false }} 
/>
<Stack.Screen name="BookingDispute" component={BookingDisputeScreen} />
<Stack.Screen name="SecuritySettings" component={SecuritySettingsScreen} />
<Stack.Screen name="ReportProblem" component={ReportProblemScreen} />
<Stack.Screen name="NoShowResponse" component={NoShowResponseScreen} />
<Stack.Screen name="BookingReviews" component={BookingReviewsScreen} />
<Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
<Stack.Screen name="Verification" component={VerificationScreen} />
<Stack.Screen name="VerificationPending" component={VerificationPendingScreen} />
<Stack.Screen name="HelperProfile" component={HelperProfileScreen} />

    </Stack.Navigator>
  );
}