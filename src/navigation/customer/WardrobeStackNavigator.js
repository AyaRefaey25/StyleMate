import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import GallaryScreen from '../../screens/customer/wardrobe/GallaryScreen';
import CategoryDetailScreen from '../../screens/customer/wardrobe/CategoryDetailScreen';
import ProcessClothScreen from '../../screens/customer/wardrobe/ProcessClothScreen';
import OutfitsScreen from '../../screens/customer/wardrobe/OutfitsScreen';
import { withGuestGuard } from '../../components/GuestPrompt';

const Stack = createNativeStackNavigator();

function WardrobeStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}
      initialRouteName="GallaryMain"
    >
      <Stack.Screen name="GallaryMain" component={GallaryScreen} />
      <Stack.Screen name="ProcessClothScreen" component={ProcessClothScreen} />
      <Stack.Screen name="CategoryDetail" component={CategoryDetailScreen} />
      <Stack.Screen name="Outfits" component={OutfitsScreen} />
    </Stack.Navigator>
  );
}

//  الخزانة للمستخدمين المسجلين فقط
export default withGuestGuard(WardrobeStackNavigator, {
  title: "خزانتك الذكية",
  message: "سجّل دخولك لحفظ قطعك وتنسيق إطلالاتك.",
  icon: "shirt-outline",
});
