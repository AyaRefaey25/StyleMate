import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import WelcomeScreen from "../screens/auth/WelcomeScreen";
import LoginScreen from "../screens/auth/customer/LoginScreen";
import RegisterScreen from "../screens/auth/customer/RegisterScreen";
import RegisterHelperScreen from "../screens/auth/companion/RegisterHelperScreen";
import OTPScreen from "../screens/auth/OTPScreen";
import ForgotPasswordScreen from "../screens/auth/ForgotPasswordScreen";

// شاشات الاستكمال
import PhoneNumberScreen from "../screens/auth/PhoneNumberScreen";
import VerificationScreen from "../screens/auth/VerificationScreen";
import VerificationPendingScreen from "../screens/auth/companion/VerificationPendingScreen";
import CriminalRecordScreen from "../screens/auth/companion/CriminalRecordScreen";

const Stack = createNativeStackNavigator();

export default function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="WelcomeScreen" component={WelcomeScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="RegisterHelper" component={RegisterHelperScreen} />

      {/* شاشات استعادة كلمة المرور */}
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />

      {/* شاشة تأكيد الكود */}
      <Stack.Screen name="OTP" component={OTPScreen} />

      {/* شاشات استكمال البيانات والتوثيق */}
      <Stack.Screen name="PhoneNumber" component={PhoneNumberScreen} />
      <Stack.Screen name="Verification" component={VerificationScreen} />
      <Stack.Screen name="VerificationPending" component={VerificationPendingScreen} />
      <Stack.Screen name="CriminalRecord" component={CriminalRecordScreen} />
    </Stack.Navigator>
  );
}