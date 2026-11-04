
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import PlannerScreen from "../../screens/PlannerScreen";
import AddPersonalEventScreen from "../../screens/AddPersonalEventScreen";
import BookingDetails from "../../screens/BookingDetailsScreen";
import CheckoutScreen from "../../screens/customer/profile/CheckoutScreen";
import ChatScreen from "../../screens/chat/ChatScreen";
import MeetingMapScreen from "../../screens/common/MeetingMapScreen";
import BookingReviewsScreen from "../../screens/common/BookingReviewsScreen";

const Stack = createNativeStackNavigator();

export default function PlannerStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen
        name="PlannerHome"
        component={PlannerScreen}
      />
 <Stack.Screen
        name="AddPersonalEvent"
        component={AddPersonalEventScreen}
      />
<Stack.Screen 
  name="BookingDetails" 
  component={BookingDetails} 
  options={{ headerShown: false }} 
/>
<Stack.Screen name="BookingReviews" component={BookingReviewsScreen} />
<Stack.Screen 
  name="CheckoutScreen" 
  component={CheckoutScreen} 
  options={{ headerShown: false }} 
/>
<Stack.Screen 
  name="ChatScreen" 
  component={ChatScreen} 
  options={{ headerShown: false }} 
/>
<Stack.Screen
        name="MeetingMap"
        component={MeetingMapScreen}
      />
    </Stack.Navigator>
  );
}
 
  