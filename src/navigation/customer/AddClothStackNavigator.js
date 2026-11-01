import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';


import AddClothModal from '../../screens/customer/wardrobe/AddClothModal';
import ProcessClothScreen from '../../screens/customer/wardrobe/ProcessClothScreen';

const Stack = createNativeStackNavigator();

export default function AddClothStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {/* الشاشة الأولى: خيارات الرفع والتصوير */}
      <Stack.Screen name="AddClothHome" component={AddClothModal} />
      {/* الشاشة الثانية: تنقية وعزل الخلفية */}
      <Stack.Screen name="ProcessClothScreen" component={ProcessClothScreen} />
    </Stack.Navigator>
  );
}