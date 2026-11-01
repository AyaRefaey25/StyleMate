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
import EarningsScreen from "../../screens/companion/EarningsScreen"; 
import PlannerStackNavigator from "./PlannerStackNavigator";
import ProfileStackNavigator from "./ProfileStackNavigator";
import MessagesStackNavigator from "../MessagesStackNavigator";

const Tab = createBottomTabNavigator();

// ألوان الهوية البصرية
const PRIMARY_BURGUNDY = "#7C313D";
const MUTED_COLOR = "#8A8183";
const TAB_BG = "#FBF9F7";
const BORDER_COLOR = "#ECE5DE";

// شريط تبويب مخصص ومضبوط RTL بنسبة 100%
function CustomCompanionTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === "ios" ? 16 : 8);

  return (
    <View style={[styles.tabBarContainer, { paddingBottom: bottomPad }]}>
      <View style={styles.tabsRow}>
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
              navigation.navigate(route.name);
            } else if (isFocused) {
              // إذا كان المستخدم ضغط بالفعل على التاب الحالي (مثل الرئيسية)، نقوم بإرجاعه لشاشة الجذور (Root) للتاكّكد من عدم العلق
              navigation.navigate(route.name, { screen: 'HomeMain' }); // استبدل 'HomeMain' باسم أول شاشة في الـ Stack الرئيسي لديك
            }
          };

          // الأيقونات حسب اسم التاب
          let iconName;
          if (route.name === "HomeTab") {
            iconName = isFocused ? "home" : "home-outline";
          } else if (route.name === "Earnings") {
            iconName = isFocused ? "wallet" : "wallet-outline";
          } else if (route.name === "Messages") {
            iconName = isFocused ? "chatbubbles" : "chatbubbles-outline";
          } else if (route.name === "Planner") {
            iconName = isFocused ? "calendar" : "calendar-outline";
          } else if (route.name === "ProfileTab") {
            iconName = isFocused ? "person" : "person-outline";
          }

          const label = options.title !== undefined ? options.title : route.name;

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              onPress={onPress}
              style={styles.tabItem}
              activeOpacity={0.75}
            >
              <Ionicons
                name={iconName}
                size={22}
                color={isFocused ? PRIMARY_BURGUNDY : MUTED_COLOR}
              />
              <Text
                style={[
                  styles.tabLabel,
                  isFocused && styles.tabLabelActive,
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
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
      {/* 1. الرئيسية (أقصى اليمين) */}
      <Tab.Screen
        name="HomeTab"
        component={CompanionStackNavigator}
        options={{ title: "الرئيسية" }}
      />

      {/* 2. الأرباح والمحفظة (مكان عروضي سابقاً) */}
      <Tab.Screen
        name="Messages"
        component={MessagesStackNavigator}
        options={{ title: "الرسائل" }}
      />

      <Tab.Screen
        name="Earnings"
        component={EarningsScreen}
        options={{ title: "الرصيد" }}
      />

      {/* 3. المخطط والجدول */}
      <Tab.Screen
        name="Planner"
        component={PlannerStackNavigator}
        options={{ title: "المخطط" }}
      />

      {/* 4. الحساب الشخصي (أقصى اليسار) */}
      <Tab.Screen
        name="ProfileTab"
        component={ProfileStackNavigator}
        options={{ title: "الحساب" }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    backgroundColor: TAB_BG,
    borderTopWidth: 1,
    borderTopColor: BORDER_COLOR,
    elevation: 8,
    shadowColor: "#1F1A1B",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  tabsRow: {
    flexDirection: "row-reverse",
    width: "100%",
    height: 60,
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: MUTED_COLOR,
    marginTop: 3,
    textAlign: "center",
  },
  tabLabelActive: {
    color: PRIMARY_BURGUNDY,
    fontWeight: "800",
  },
});