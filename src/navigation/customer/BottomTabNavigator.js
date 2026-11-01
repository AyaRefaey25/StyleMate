/**
 * BottomTabNavigator.js - Custom Editorial Tab Bar (Customer)
 * تطبيق الهوية البصرية الرسمية (البورجندي، العاجي، الفحمي)
 */
import React, { useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { TouchableOpacity, StyleSheet, View, Text, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Octicons from '@expo/vector-icons/Octicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Svg, { Path } from 'react-native-svg';

import HomeStackNavigator from './HomeStackNavigator';
import ExploreStackNavigator from './ExploreStackNavigator';
import GallaryScreen from '../../screens/customer/wardrobe/GallaryScreen';
import OutfitsScreen from '../../screens/customer/wardrobe/OutfitsScreen';
import CategoryDetailScreen from '../../screens/customer/wardrobe/CategoryDetailScreen';
import ProcessClothScreen from '../../screens/customer/wardrobe/ProcessClothScreen';
import PlannerStackNavigator from './PlannerStackNavigator';
import AddClothModal from '../../screens/customer/wardrobe/AddClothModal';
import AIChatScreen from '../../screens/chat/AIChatScreen';
import MessagesStackNavigator from '../MessagesStackNavigator';
import ProfileStackNavigator from "./ProfileStackNavigator";

const Tab = createBottomTabNavigator();
const WardrobeStack = createNativeStackNavigator();
const RootStack = createNativeStackNavigator();

const PRIMARY_BURGUNDY = '#7C313D';
const MUTED_WARM = '#8A8183';
const BG_IVORY = '#FBF9F7';

function WardrobeStackNavigator() {
  return (
    <WardrobeStack.Navigator screenOptions={{ headerShown: false }}>
      <WardrobeStack.Screen name="GallaryMain" component={GallaryScreen} />
      <WardrobeStack.Screen name="CategoryDetail" component={CategoryDetailScreen} />
      <WardrobeStack.Screen name="PlannerStack" component={PlannerStackNavigator} />
      <WardrobeStack.Screen name="Outfits" component={OutfitsScreen} />
    </WardrobeStack.Navigator>
  );
}

const HomeIcon = ({ active }) => (
  <Octicons name="home-fill" size={21} color={active ? PRIMARY_BURGUNDY : MUTED_WARM} />
);

const ExploreIcon = ({ active }) => (
  <MaterialCommunityIcons name="account-search-outline" size={22} color={active ? PRIMARY_BURGUNDY : MUTED_WARM} />
);

const AIOutfitsIcon = ({ active }) => (
  <MaterialCommunityIcons name="tshirt-v" size={22} color={active ? PRIMARY_BURGUNDY : MUTED_WARM} />
);

const ClosetIcon = ({ active }) => (
  <MaterialCommunityIcons name="wardrobe-outline" size={22} color={active ? PRIMARY_BURGUNDY : MUTED_WARM} />
);

function CustomTabBar({ state, navigation, onOpenUpload }) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 10);

  const TABS = [
    { key: 'Home', label: 'الرئيسية', route: 'Home', index: 0, Icon: HomeIcon },
    { key: 'Explore', label: 'استكشف', route: 'Explore', index: 3, Icon: ExploreIcon },
    { key: 'center' },
    { key: 'Outfits', label: 'إطلالتي', route: 'Outfits', index: 2, Icon: AIOutfitsIcon },
    { key: 'Closet', label: 'الخزانة', route: 'WardrobeTab', index: 1, Icon: ClosetIcon },
  ];

  return (
    <View style={[styles.tabBarContainer, { paddingBottom: bottomPad, height: 60 + bottomPad }]}>
      {/* المنحنى الانسيابي الناعم الجديد */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 375 60" preserveAspectRatio="none">
          <Path
            d="M24,0 L146,0 C158,0 164,5 170,12 C176,17 181,18 187.5,18 C194,18 199,17 205,12 C211,5 217,0 229,0 L351,0 Q375,0 375,24 L375,60 L0,60 L0,24 Q0,0 24,0 Z"
            fill="#FFFFFF"
          />
        </Svg>
      </View>

      <View style={styles.tabsRow}>
        {TABS.map((tab) => {
          if (tab.key === 'center') {
            return (
              <View key="center" style={styles.centerItem}>
                <TouchableOpacity
                  style={styles.centerAddButton}
                  activeOpacity={0.85}
                  onPress={onOpenUpload}
                >
                  <Ionicons name="add" size={26} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            );
          }

          const isActive = state.index === tab.index;
          const { Icon } = tab;

          const handlePress = () => {
            if (isActive) {
              // إذا كان المستخدم ضغط بالفعل على التاب الحالي، وخاصة "الرئيسية"، نعيده للجذر لتجنب التعليق في أي شاشة فرعية
              if (tab.route === 'Home') {
                navigation.navigate('Home', { screen: 'HomeMain' }); // تأكد أن 'HomeMain' هو اسم الشاشة الأولى في HomeStackNavigator أو عدلها لتناسبه
              } else {
                navigation.navigate(tab.route);
              }
            } else {
              navigation.navigate(tab.route);
            }
          };

          return (
            <TouchableOpacity
              key={tab.key}
              style={styles.tabItem}
              activeOpacity={0.75}
              onPress={handlePress}
            >
              <Icon active={isActive} />
              <Text
                style={[styles.tabLabel, isActive && styles.tabLabelActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function MainTabs() {
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: BG_IVORY }}>
      <Tab.Navigator
        tabBar={(props) => (
          <CustomTabBar
            {...props}
            onOpenUpload={() => setModalVisible(true)}
          />
        )}
        screenOptions={{ headerShown: false }}
      >
        <Tab.Screen name="Home" component={HomeStackNavigator} />
        <Tab.Screen name="WardrobeTab" component={WardrobeStackNavigator} />
        <Tab.Screen name="Outfits" component={OutfitsScreen} />
        <Tab.Screen name="Explore" component={ExploreStackNavigator} />
        <Tab.Screen name="Messages" component={MessagesStackNavigator} />
      </Tab.Navigator>

      <AddClothModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

export default function BottomTabNavigator() {
  return (
    <RootStack.Navigator screenOptions={{ headerShown: false }}>
      <RootStack.Screen name="MainTabs" component={MainTabs} />
      <RootStack.Screen
        name="ProcessClothScreen"
        component={ProcessClothScreen}
      />
      <RootStack.Screen
        name="AIChatScreen"
        component={AIChatScreen}
        options={{ presentation: 'modal' }}
      />
      {/* تسجيل مكدس البروفايل هنا ليتعرف التطبيق على Verification و Settings */}
      <RootStack.Screen
        name="ProfileStack"
        component={ProfileStackNavigator}
      />
    </RootStack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    position: 'relative',
    backgroundColor: 'transparent',
    borderTopWidth: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#1F1A1B',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 8,
  },
  tabsRow: {
    flexDirection: 'row-reverse',
    width: '100%',
    height: 60,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    minHeight: 46,
  },
  tabLabel: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '600',
    color: MUTED_WARM,
    marginTop: 4,
    textAlign: 'center',
    includeFontPadding: false,
  },
  tabLabelActive: {
    color: PRIMARY_BURGUNDY,
    fontWeight: '800',
  },
  centerItem: {
    width: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerAddButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: PRIMARY_BURGUNDY,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -16,
    elevation: 6,
    shadowColor: PRIMARY_BURGUNDY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
});