/**
 * BottomTabNavigator.js - Custom Editorial Tab Bar (Customer)
 * تطبيق الهوية البصرية الرسمية (البورجندي، العاجي، الفحمي)
 */
import React, { useState, useContext } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  TouchableOpacity,
  StyleSheet,
  View,
  Text,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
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
import ProfileStackNavigator from './ProfileStackNavigator';
import SubscriptionPlansScreen from '../../screens/common/SubscriptionPlansScreen';
import { FEATURES } from '../../config/features';
import { getMyEntitlements, getMyWardrobe } from '../../api/wardrobe';
import { parseWardrobeQuota } from '../../hooks/useWardrobeQuota';
import { useNotification } from '../../context/NotificationContext';
import { useAppAlert } from '../../context/AlertContext';
import { AuthContext } from '../../context/AuthContext';

// استيراد أداة الحماية الخاصة بالضيوف التي أنشأناها
import { withGuestGuard } from '../../components/GuestPrompt';
import { AppColors } from "../../styles/colors";

const Tab = createBottomTabNavigator();
const WardrobeStack = createNativeStackNavigator();
const RootStack = createNativeStackNavigator();

const PRIMARY_BURGUNDY = AppColors.primary;
const MUTED_WARM = AppColors.textSubtle;
const BG_IVORY = AppColors.background;

/* ───────────── أبعاد شريط التنقل ───────────── */
const BAR_H = 64;       // ارتفاع الشريط الأبيض
const FAB = 56;         // قطر زر +
const FAB_LIFT = 24;    // ارتفاع الزر فوق الشريط
const CENTER_W = 92;    // عرض الخانة الوسطى
const NOTCH_HALF = 46;  // نصف عرض القطع
const NOTCH_DEPTH = 36; // عمق القطع

// يرسم الشريط بعرض الشاشة الفعلي مع قطع دائري ناعم في المنتصف
const buildPath = (W) => {
  const r = 26;
  const cx = W / 2;
  const a = cx - NOTCH_HALF;
  const b = cx + NOTCH_HALF;
  const k = 22; // نعومة المنحنى
  return [
    `M0,${BAR_H}`,
    `L0,${r}`,
    `Q0,0 ${r},0`,
    `L${a - 6},0`,
    `C${a + k},0 ${cx - 30},${NOTCH_DEPTH} ${cx},${NOTCH_DEPTH}`,
    `C${cx + 30},${NOTCH_DEPTH} ${b - k},0 ${b + 6},0`,
    `L${W - r},0`,
    `Q${W},0 ${W},${r}`,
    `L${W},${BAR_H}`,
    'Z',
  ].join(' ');
};

const TABS = [
  { key: 'Home', label: 'الرئيسية', route: 'Home', icon: 'home-outline' },
  { key: 'WardrobeTab', label: 'خزانتي', route: 'WardrobeTab', icon: 'shirt' },
  { key: 'AddAction' },
  { key: 'Messages', label: 'المحادثات', route: 'Messages', icon: 'chatbubbles-outline' },
  { key: 'Explore', label: 'استكشاف', route: 'Explore', icon: 'compass-outline' },
];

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

// ✅ تغليف الشاشات المحمية بـ withGuestGuard لكي يظهر للضيف طلب تسجيل الدخول بدلها
// (يتم التعريف خارج أي component عشان ما يتعاد إنشاؤها مع كل render)
const GuardedProfileStack = withGuestGuard(ProfileStackNavigator);
const GuardedWardrobe = withGuestGuard(WardrobeStackNavigator);
const GuardedMessages = withGuestGuard(MessagesStackNavigator);

function CustomTabBar({ state, navigation, onOpenUpload }) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { unreadChatCount } = useNotification();
  const bottomPad = Math.max(insets.bottom, 8);
  const slotW = (W - CENTER_W) / 4;

  return (
    <View style={[styles.tabBarContainer, { height: FAB_LIFT + BAR_H + bottomPad }]}>
      {/* الخلفية: المنحنى بعرض الشاشة الحقيقي + امتداد أبيض للمنطقة الآمنة */}
      <View style={[styles.bgWrap, { top: FAB_LIFT }]} pointerEvents="none">
        <Svg width={W} height={BAR_H}>
          <Path d={buildPath(W)} fill={AppColors.white} stroke={AppColors.border} strokeWidth={1} />
        </Svg>
        <View style={{ height: bottomPad, backgroundColor: AppColors.white }} />
      </View>

      <View style={[styles.tabsRow, { top: FAB_LIFT }]}>
        {TABS.map((tab) => {
          if (tab.key === 'AddAction') {
            return <View key="AddAction" style={{ width: CENTER_W }} />;
          }

          const isActive = state.routes[state.index]?.name === tab.route;

          const handlePress = () => {
            if (isActive && tab.route === 'Home') {
              navigation.navigate('Home', { screen: 'HomeMain' });
            } else if (isActive && tab.route === 'Explore') {
              navigation.navigate('Explore', { screen: 'ExploreMain' });
            } else {
              navigation.navigate(tab.route);
            }
          };

          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabItem, { width: slotW }]}
              activeOpacity={0.7}
              onPress={handlePress}
            >
              <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
                <Ionicons
                  name={tab.icon}
                  size={22}
                  color={isActive ? PRIMARY_BURGUNDY : MUTED_WARM}
                />
                {tab.key === 'Messages' &&
                  Number.isFinite(unreadChatCount) &&
                  unreadChatCount > 0 && (
                    <View style={styles.chatBadge}>
                      <Text style={styles.chatBadgeText}>
                        {unreadChatCount > 99 ? '+99' : unreadChatCount}
                      </Text>
                    </View>
                  )}
              </View>
              <Text
                style={[styles.tabLabel, isActive && styles.tabLabelActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* زر + في منتصف القطع تماماً */}
      <TouchableOpacity
        style={[styles.fab, { left: W / 2 - FAB / 2 }]}
        activeOpacity={0.85}
        onPress={onOpenUpload}
      >
        <Ionicons name="add" size={30} color={AppColors.white} />
      </TouchableOpacity>
    </View>
  );
}

function MainTabs() {
  const [modalVisible, setModalVisible] = useState(false);
  const [checkingWardrobeLimit, setCheckingWardrobeLimit] = useState(false);
  const navigation = useNavigation();
  const { showAlert } = useAppAlert();
  const { isGuest, exitGuest } = useContext(AuthContext);

  const handleAddGarment = async () => {
    // ✅ الضيف مينفعش يضيف قطع: نطلب منه تسجيل الدخول
    if (isGuest) {
      showAlert(
        'تسجيل الدخول مطلوب',
        'سجّلي دخولك لإضافة قطع إلى خزانتك.',
        {
          type: 'warning',
          buttons: [
            { text: 'لاحقاً', style: 'cancel' },
            { text: 'تسجيل الدخول', onPress: () => exitGuest() },
          ],
        }
      );
      return;
    }

    if (checkingWardrobeLimit) return;

    setCheckingWardrobeLimit(true);
    try {
      const [countResponse, entitlementResponse] = await Promise.all([
        getMyWardrobe({ page: 1, limit: 1, isArchived: 'all' }),
        getMyEntitlements(),
      ]);
      const countPayload =
        countResponse?.data?.data ?? countResponse?.data ?? countResponse;
      const totalCount =
        countPayload?.pagination?.total ??
        countPayload?.meta?.total ??
        countPayload?.totalCount ??
        countPayload?.total;
      const { max } = parseWardrobeQuota(entitlementResponse);

      if (
        typeof totalCount !== 'number' ||
        !Number.isFinite(totalCount) ||
        totalCount < 0 ||
        !Number.isFinite(max) ||
        max < 0
      ) {
        throw new Error('Wardrobe count or limit missing from API response');
      }

      if (totalCount >= max) {
        showAlert(
          'سعة خزانتك اكتملت',
          `لقد وصلتِ للحد الأقصى في باقتك الحالية (${max} قطع). يمكنكِ حذف بعض القطع لتفريغ مساحة، أو الترقية للاشتراك المميز لتنسيق قطع إضافية!`,
          {
            type: 'warning',
            buttons: [
              { text: 'حسناً', style: 'cancel' },
              {
                text: 'عرض الباقات',
                onPress: () => navigation.navigate('SubscriptionPlans'),
              },
            ],
          }
        );
        return;
      }

      setModalVisible(true);
    } catch (error) {
      console.log('Failed to check wardrobe capacity:', error?.message);
      showAlert(
        'تعذر التحقق من سعة الخزانة',
        'يرجى المحاولة مرة أخرى قبل إضافة قطعة جديدة.',
        { type: 'error' }
      );
    } finally {
      setCheckingWardrobeLimit(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: BG_IVORY }}>
      <Tab.Navigator
        tabBar={(props) => (
          <CustomTabBar
            {...props}
            onOpenUpload={handleAddGarment}
          />
        )}
        screenOptions={{ headerShown: false }}
      >
        <Tab.Screen name="Home" component={HomeStackNavigator} />
        <Tab.Screen name="WardrobeTab" component={GuardedWardrobe} />
        {FEATURES.ENABLE_VIRTUAL_TRY_ON && (
          <Tab.Screen name="Outfits" component={OutfitsScreen} />
        )}
        <Tab.Screen name="Explore" component={ExploreStackNavigator} />
        <Tab.Screen name="Messages" component={GuardedMessages} />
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
      <RootStack.Screen
        name="SubscriptionPlans"
        component={SubscriptionPlansScreen}
      />
      {/* تم استبدال ProfileStackNavigator بـ GuardedProfileStack لمنع الضيف من الدخول */}
      <RootStack.Screen
        name="ProfileStack"
        component={GuardedProfileStack}
      />
    </RootStack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    backgroundColor: 'transparent',
  },
  bgWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    shadowColor: AppColors.text,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
  },
  tabsRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: BAR_H,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    height: BAR_H,
  },
  iconPill: {
    width: 46,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  chatBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: PRIMARY_BURGUNDY,
    borderWidth: 1,
    borderColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBadgeText: {
    color: AppColors.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  iconPillActive: {
    backgroundColor: 'rgba(124,49,61,0.10)',
  },
  tabLabel: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    color: MUTED_WARM,
    textAlign: 'center',
    includeFontPadding: false,
  },
  tabLabelActive: {
    color: PRIMARY_BURGUNDY,
    fontWeight: '800',
  },
  fab: {
    position: 'absolute',
    top: 0,
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    backgroundColor: PRIMARY_BURGUNDY,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: PRIMARY_BURGUNDY,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
});