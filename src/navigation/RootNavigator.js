import React, { useContext, useState } from "react";
import { AuthContext } from "../context/AuthContext";

import AuthNavigator from "./AuthNavigator";
import BottomTabNavigator from "./customer/BottomTabNavigator";
import CompanionTabNavigator from "./companion/CompanionTabNavigator";
import SplashScreen from "../screens/common/SplashScreen";

export default function RootNavigator() {

  
  const { user, isGuest, isHydrating } = useContext(AuthContext);
  const [splashFinished, setSplashFinished] = useState(false);

  if (isHydrating || !splashFinished) {
    return <SplashScreen onFinish={() => setSplashFinished(true)} />;
  }

  // 1. العميل المسجل يدخل الهوم مباشرة
  if (user?.role === "customer" || user?.role === "client") {
    return <BottomTabNavigator key="customer-tab" />;
  }

  // 2. المرافق المسجل يدخل الهوم مباشرة
  if (
    user?.role === "companion" ||
    user?.role === "helper" ||
    user?.role === "stylist"
  ) {
    return <CompanionTabNavigator key="companion-tab" />;
  }

  // 3. وضع الزائر
  if (isGuest) {
    return <BottomTabNavigator key="guest-tab" />;
  }

  // 4. غير المسجل يذهب لنافيجيتور المصادقة
  return <AuthNavigator />;
}