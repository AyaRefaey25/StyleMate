import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import CompanionStackNavigator from "./CompanionStackNavigator";
import EarningsStackNavigator from "./EarningsStackNavigator"; 
import PlannerStackNavigator from "./PlannerStackNavigator";
import ProfileStackNavigator from "./ProfileStackNavigator";
import MessagesStackNavigator from "../MessagesStackNavigator";
import { useNotification } from "../../context/NotificationContext";
import { AppColors } from "../../styles/colors";

const Tab = createBottomTabNavigator();

// الألوان حسب طلبك (أبيض نقي وهدايا البورجندي الفاخر)
const PRIMARY_BURGUNDY = AppColors.primary;
const TAB_BG_WHITE = AppColors.white;      // خلفية بيضاء نقية تماماً
const ICON_INACTIVE = AppColors.textSubtle;      // رمادي دافئ للأيقونات غير النشطة
const ACTIVE_BUBBLE = AppColors.primary;      // خلفية الدائرة البارزة للزر النشط

// شريط تبويب عائم أبيض وراقي (Floating Pill Tab Bar)
function CustomCompanionTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === "ios" ? 14 : 10);

  return (
    <View style={[styles.floatingWrapper, { bottom: bottomPad }]}>
      <View style={styles.floatingBar}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              // لو التاب مش نشط، بنوجهه للتبويب مع تحديد الشاشة المستهدفة بداخل الـ Stack مباشرة
              if (route.name === "ProfileTab") {
                navigation.navigate("ProfileTab", { screen: "HelperProfile" });
              } else {
                navigation.navigate(route.name);
              }
            } else if (isFocused) {
              if (route.name === "HomeTab") {
                navigation.navigate("HomeTab", { screen: "CompanionHome" });
              } else if (route.name === "ProfileTab") {
                // لو هو أصلاً واقف عليه وادوس تاني، نرجعه لبداية بروفايل المرافق
                navigation.navigate("ProfileTab", { screen: "HelperProfile" });
              } else {
                navigation.navigate(route.name);
              }
            }
          };

          // الأيقونات المتوافقة مع أزرار الشريط العائم
          let iconName;
          if (route.name === "HomeTab") {
            iconName = "home";
          } else if (route.name === "EarningsTab") {
            iconName = "wallet-outline";
          } else if (route.name === "Messages") {
            iconName = "chatbubble-outline";
          } else if (route.name === "Planner") {
            iconName = "calendar-outline";
          } else if (route.name === "ProfileTab") {
            iconName = "person-outline"; // أيقونة الحساب الشخصي
          }

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              style={styles.tabItem}
              activeOpacity={0.8}
            >
              <View style={[styles.iconContainer, isFocused && styles.iconContainerActive]}>
                <Ionicons
                  name={iconName}
                  size={20}
                  color={isFocused ? AppColors.white : ICON_INACTIVE}
                />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function CompanionTabNavigator() {
  return (
    <Tab.Navigator
      initialRouteName="HomeTab"
      tabBar={(props) => <CustomCompanionTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen name="HomeTab" component={CompanionStackNavigator} options={{ title: "الرئيسية" }} />
      <Tab.Screen name="Messages" component={MessagesStackNavigator} options={{ title: "الرسائل" }} />
      <Tab.Screen name="EarningsTab" component={EarningsStackNavigator} options={{ title: "الرصيد" }} />
      <Tab.Screen name="Planner" component={PlannerStackNavigator} options={{ title: "المخطط" }} />
      
      {/* صفحة الحساب الشخصي والـ ProfileStackNavigator */}
      <Tab.Screen name="ProfileTab" component={ProfileStackNavigator} options={{ title: "الحساب" }} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  floatingWrapper: {
    position: "absolute",
    left: 20,
    right: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  floatingBar: {
    flexDirection: "row-reverse", // الحفاظ على اتجاه الـ RTL العربي (من اليمين لليسار)
    backgroundColor: TAB_BG_WHITE,  // شريط أبيض نقي تماماً
    borderRadius: 34,
    height: 64,
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: AppColors.border,       // إطار ناعم من الهوية البصرية
    elevation: 8,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
  },
  iconContainer: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
  iconContainerActive: {
    backgroundColor: ACTIVE_BUBBLE, // دائرة بارزة باللون البورجندي الفاخر للزر النشط
    elevation: 4,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
});