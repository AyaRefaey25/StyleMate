/**
 * BottomTabNavigator.js - شريط التنقل اللي تحت (العميل)
 * التصميم الجديد: شريط أسود مدوّر من فوق، وفيه انحناءة مقطوعة تحت الصفحة المفتوحة،
 * والصفحة المفتوحة دايرة ليموني قاعدة جوه الانحناءة دي (زي زرار الهوم في التصميم)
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
import AddActionSheet from '../../components/AddActionSheet';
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
import { TrialColors as C } from "../../styles/colors";
import { Fonts } from "../../styles/design";

const Tab = createBottomTabNavigator();
const WardrobeStack = createNativeStackNavigator();
const RootStack = createNativeStackNavigator();

/* ───────────── أبعاد شريط التنقل ───────────── */
const BAR_H = 66;         // ارتفاع الشريط الأسود
const ACTIVE_SIZE = 56;   // قطر الدايرة الليموني
const TOP_SPACE = 32;     // مساحة فوق الشريط، الدايرة الليموني طالعة فيها
const NOTCH_HALF = 44;    // نص عرض الانحناءة المقطوعة (بالكتف الناعم)
const NOTCH_DEPTH = 36;   // عمق الانحناءة: أعمق من نص الدايرة شوية، فيبان فراغ أبيض حواليها
const CORNER = 28;        // دوران ركنين الشريط من فوق
const SIDE_PAD = 16;      // مسافة الأيقونات من حرف الشاشة
const CENTER_W = 72;      // عرض خانة زرار + اللي في النص
const FAB = 44;           // قطر زرار +

// شريط من غير انحناءة (لو الصفحة المفتوحة مش من الزراير، زي شاشة البروفات)
const buildPlainBarPath = (W) =>
  `M0,${BAR_H} L0,${CORNER} Q0,0 ${CORNER},0 L${W - CORNER},0 Q${W},0 ${W},${CORNER} L${W},${BAR_H} Z`;

// بيرسم الشريط الأسود، وفيه انحناءة مقطوعة من فوق في مكان الصفحة المفتوحة (cx)
const buildBarPath = (W, cx) => {
  const a = cx - NOTCH_HALF; // بداية الانحناءة
  const b = cx + NOTCH_HALF; // نهايتها
  const k = 20; // نعومة الكتف
  // لو الانحناءة قريبة من الركن، الركن بيصغر عشان الشكلين ميخبطوش في بعض
  const leftR = Math.max(0, Math.min(CORNER, a));
  const rightR = Math.max(0, Math.min(CORNER, W - b));
  return [
    `M0,${BAR_H}`,
    `L0,${leftR}`,
    `Q0,0 ${leftR},0`,
    `L${a},0`,
    `C${a + k},0 ${cx - 30},${NOTCH_DEPTH} ${cx},${NOTCH_DEPTH}`,
    `C${cx + 30},${NOTCH_DEPTH} ${b - k},0 ${b},0`,
    `L${W - rightR},0`,
    `Q${W},0 ${W},${rightR}`,
    `L${W},${BAR_H}`,
    'Z',
  ].join(' ');
};

const TABS = [
  // icon: الأيقونة العادية (خطوط بس)، activeIcon: الأيقونة المليانة للصفحة المفتوحة
  { key: 'Home', label: 'الرئيسية', route: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { key: 'WardrobeTab', label: 'خزانتي', route: 'WardrobeTab', icon: 'shirt-outline', activeIcon: 'shirt' },
  { key: 'AddAction' },
  { key: 'Messages', label: 'المحادثات', route: 'Messages', icon: 'chatbubbles-outline', activeIcon: 'chatbubbles' },
  { key: 'Explore', label: 'استكشاف', route: 'Explore', icon: 'compass-outline', activeIcon: 'compass' },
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

// addActive: زرار + مضغوط (بنتأكد من مساحة الخزانة، أو شاشة الإضافة مفتوحة)
function CustomTabBar({ state, navigation, onOpenUpload, addActive }) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { unreadChatCount } = useNotification();
  const bottomPad = Math.max(insets.bottom, 8);
  const slotW = (W - CENTER_W - SIDE_PAD * 2) / 4;

  // مكان نص كل خانة من الشمال (الترتيب من اليمين للشمال لأن التطبيق عربي)
  const activeRoute = state.routes[state.index]?.name;
  const centers = {};
  let x = W - SIDE_PAD;
  TABS.forEach((tab) => {
    const w = tab.key === 'AddAction' ? CENTER_W : slotW;
    centers[tab.key] = x - w / 2;
    x -= w;
  });
  const activeTab = TABS.find((tab) => tab.route && tab.route === activeRoute);
  // الانحناءة بتروح تحت زرار + لما يتضغط، وإلا تحت الصفحة المفتوحة
  const notchX = addActive ? centers.AddAction : activeTab ? centers[activeTab.key] : null;

  return (
    <View style={[styles.tabBarContainer, { height: TOP_SPACE + BAR_H + bottomPad }]}>
      {/* الشريط الأسود بالانحناءة، وتحته أسود لحد آخر الشاشة */}
      <View style={[styles.barWrap, { top: TOP_SPACE }]} pointerEvents="none">
        <Svg width={W} height={BAR_H}>
          <Path
            d={notchX != null ? buildBarPath(W, notchX) : buildPlainBarPath(W)}
            fill={C.ink}
          />
        </Svg>
        <View style={{ height: bottomPad, backgroundColor: C.ink }} />
      </View>

      <View style={[styles.tabsRow, { paddingHorizontal: SIDE_PAD }]}>
        {TABS.map((tab) => {
          if (tab.key === 'AddAction') {
            // زرار + : دايرة بيضا جوه الشريط، ولما يتضغط يطلع دايرة ليموني جوه الانحناءة زي الصفحات
            return (
              <View
                key="AddAction"
                style={[styles.tabItem, addActive ? styles.tabItemActive : styles.tabItemIdle, { width: CENTER_W }]}
              >
                <TouchableOpacity
                  style={addActive ? styles.activeCircle : styles.fab}
                  activeOpacity={0.85}
                  onPress={onOpenUpload}
                  accessibilityRole="button"
                  accessibilityLabel="إضافة قطعة أو طلب مرافق"
                >
                  <Ionicons name="add" size={26} color={C.ink} />
                </TouchableOpacity>
              </View>
            );
          }

          const isActive = !addActive && activeRoute === tab.route;

          const handlePress = () => {
            if (isActive && tab.route === 'Home') {
              navigation.navigate('Home', { screen: 'HomeMain' });
            } else if (isActive && tab.route === 'Explore') {
              navigation.navigate('Explore', { screen: 'ExploreMain' });
            } else {
              navigation.navigate(tab.route);
            }
          };

          const showBadge =
            tab.key === 'Messages' && Number.isFinite(unreadChatCount) && unreadChatCount > 0;

          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabItem, isActive ? styles.tabItemActive : styles.tabItemIdle, { width: slotW }]}
              activeOpacity={0.7}
              onPress={handlePress}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              {/* المفتوحة: دايرة ليموني جوه الانحناءة. الباقي: أيقونة بيضا على الأسود */}
              <View style={isActive ? styles.activeCircle : styles.iconWrap}>
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={24}
                  color={isActive ? C.onLime : C.card}
                />
                {showBadge && (
                  <View style={styles.chatBadge}>
                    <Text style={styles.chatBadgeText}>
                      {unreadChatCount > 99 ? '+99' : unreadChatCount}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function MainTabs() {
  const [addMenuVisible, setAddMenuVisible] = useState(false); // كارت الاختيارين اللي بيطلع من +
  const [modalVisible, setModalVisible] = useState(false);
  const [checkingWardrobeLimit, setCheckingWardrobeLimit] = useState(false);
  const navigation = useNavigation();
  const { showAlert } = useAppAlert();
  const { isGuest, exitGuest } = useContext(AuthContext);

  // زرار + : الضيف لازم يسجّل الأول، وإلا يطلع كارت الاختيارين (قطعة أو طلب)
  const handlePlusPress = () => {
    if (isGuest) {
      showAlert(
        'تسجيل الدخول مطلوب',
        'سجّلي دخولك عشان تضيفي قطع لخزانتك أو تنشري طلب مرافق.',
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
    setAddMenuVisible(true);
  };

  // اختيار "أطلب مرافق": نفتح شاشة نشر الطلب جوه تاب الرئيسية،
  // و initial: false عشان زرار الرجوع منها يرجّع للرئيسية
  const handlePostRequest = () => {
    setAddMenuVisible(false);
    navigation.navigate('MainTabs', {
      screen: 'Home',
      params: { screen: 'PostRequest', initial: false },
    });
  };

  // اختيار "أضيف قطعة": نتأكد من مساحة الخزانة زي ما كان، وبعدين نفتح التصوير
  const handleAddPiece = () => {
    setAddMenuVisible(false);
    handleAddGarment();
  };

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
    <View style={{ flex: 1, backgroundColor: C.card }}>
      <Tab.Navigator
        tabBar={(props) => (
          <CustomTabBar
            {...props}
            onOpenUpload={handlePlusPress}
            addActive={addMenuVisible || modalVisible || checkingWardrobeLimit}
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

      <AddActionSheet
        visible={addMenuVisible}
        onClose={() => setAddMenuVisible(false)}
        onAddPiece={handleAddPiece}
        onPostRequest={handlePostRequest}
      />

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
  // المساحة اللي فوق الشريط (اللي الدايرة الليموني طالعة فيها) بيضا زي الشاشات الجديدة
  tabBarContainer: { backgroundColor: C.card },
  barWrap: { position: 'absolute', left: 0, right: 0 },
  tabsRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: TOP_SPACE + BAR_H,
    flexDirection: 'row-reverse',
  },
  tabItem: { height: TOP_SPACE + BAR_H, alignItems: 'center' },
  // الأيقونات العادية في نص الشريط الأسود
  tabItemIdle: { paddingTop: TOP_SPACE, justifyContent: 'center' },
  // الدايرة الليموني: نصها فوق الشريط ونصها جوه الانحناءة
  tabItemActive: { paddingTop: TOP_SPACE - ACTIVE_SIZE / 2 },
  iconWrap: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeCircle: {
    width: ACTIVE_SIZE,
    height: ACTIVE_SIZE,
    borderRadius: ACTIVE_SIZE / 2,
    backgroundColor: C.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBadge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: C.lime,
    borderWidth: 1.5,
    borderColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBadgeText: {
    color: C.onLime,
    fontSize: 10,
    fontFamily: Fonts.bold,
    includeFontPadding: false,
  },
  fab: {
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
