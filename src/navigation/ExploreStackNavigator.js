import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import ExploreScreen from '../screens/ExploreScreen';
import HelperProfileScreen from '../screens/HelperProfileScreen';

const Stack = createStackNavigator();

export default function ExploreStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ExploreMain" component={ExploreScreen} />
      <Stack.Screen name="HelperProfile" component={HelperProfileScreen} />
    </Stack.Navigator>
  );
}
