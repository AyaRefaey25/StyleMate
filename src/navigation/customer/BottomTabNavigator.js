/**
 * BottomTabNavigator.js - شريط التنقل اللي تحت (العميل)
 * التصميم الجديد: شريط أسود مدوّر من فوق، وفيه انحناءة مقطوعة تحت الصفحة المفتوحة،
 * والصفحة المفتوحة دايرة ليموني قاعدة جوه الانحناءة دي (زي زرار الهوم في التصميم)
 */
import React, { useState, useContext, useRef, useEffect } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  TouchableOpacity,
  StyleSheet,
  Animated,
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
const NOTCH_HALF = 44;    // نص عرض الانحناءة المقطوعة (بالكتف الناعم)
const NOTCH_DEPTH = 36;   // عمق الانحناءة: أعمق من نص الدايرة شوية، فيبان فراغ أبيض حواليها
const CORNER = 28;        // دوران ركنين الشريط من فوق
const SIDE_PAD = 16;      // مسافة الأيقونات من حرف الشاشة
const CENTER_W = 72;      // عرض خانة زرار + اللي في النص
const FAB = ACTIVE_SIZE;  // قطر زرار + (مرفوع دايماً، فبنفس مقاس الدايرة الليموني)

// شريط من غير انحناءة (لو الصفحة المفتوحة مش من الزراير، زي شاشة البروفات)
const buildPlainBarPath = (W) =>
  `M0,${BAR_H} L0,${CORNER} Q0,0 ${CORNER},0 L${W - CORNER},0 Q${W},0 ${W},${CORNER} L${W},${BAR_H} Z`;

// شكل الانحناءة لوحده (بلون الصفحة): بيتحط فوق الشريط ويتزحلق مكان الزرار المرفوع.
// بيبدأ من فوق الشريط بسطر واحد (y = 0) علشان ما يبانش خط رفيع بين الشكلين.
const NOTCH_PATH = (() => {
  const w = NOTCH_HALF * 2;
  const k = 20; // نعومة الكتف
  const d = NOTCH_DEPTH + 1;
  return [
    'M0,0',
    'L0,1',
    `C${k},1 ${NOTCH_HALF - 30},${d} ${NOTCH_HALF},${d}`,
    `C${NOTCH_HALF + 30},${d} ${w - k},1 ${w},1`,
    `L${w},0`,
    'Z',
  ].join(' ');
})();

// الشاشات اللي بتتفتح من زرار + : طول ما إنت فيها، + يفضل هو المرفوع
const PLUS_ROUTES = ['PostRequest'];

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
function CustomTabBar({ state, navigation, onOpenUpload, addActive, sheetOpen }) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { unreadChatCount } = useNotification();
  const bottomPad = Math.max(insets.bottom, 8);
  const slotW = (W - CENTER_W - SIDE_PAD * 2) / 4;

  // مكان نص كل خانة من الشمال (الترتيب من اليمين للشمال لأن التطبيق عربي)
  const focusedRoute = state.routes[state.index];
  const activeRoute = focusedRoute?.name;
  const centers = {};
  let x = W - SIDE_PAD;
  TABS.forEach((tab) => {
    const w = tab.key === 'AddAction' ? CENTER_W : slotW;
    centers[tab.key] = x - w / 2;
    x -= w;
  });
  const activeTab = TABS.find((tab) => tab.route && tab.route === activeRoute);

  // الشاشة المفتوحة جوه التاب (زي PostRequest جوه تاب الرئيسية)
  const nestedRoute = focusedRoute?.state
    ? focusedRoute.state.routes[focusedRoute.state.index]?.name
    : focusedRoute?.params?.screen;
  // زرار + بيفضل مرفوع طول ما إنت في حاجة فتحتها منه (القايمة، الإضافة، أو شاشة نشر الطلب)
  const plusRaised = addActive || PLUS_ROUTES.includes(nestedRoute);
  const activeKey = plusRaised ? 'AddAction' : activeTab ? activeTab.key : null;
  const targetX = activeKey ? centers[activeKey] : null;

  /* ───── الحركة ─────
   * pos: مكان الانحناءة والدايرة الليموني (بيتزحلق من زرار للتاني)
   * shown: بتظهر/تختفي لو الصفحة المفتوحة مش من الزراير
   * pop: نطة صغيرة للدايرة لما توصل
   * lifts: لكل زرار رقم من 0 (تحت) لـ 1 (مرفوع جوه الدايرة)
   */
  const pos = useRef(new Animated.Value(targetX ?? W / 2)).current;
  const shown = useRef(new Animated.Value(targetX != null ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  // spin: علامة + بتلف وتبقى × طول ما الكارت مفتوح
  const spinValue = useRef(new Animated.Value(sheetOpen ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(spinValue, {
      toValue: sheetOpen ? 1 : 0,
      friction: 6,
      tension: 60,
      useNativeDriver: true,
    }).start();
  }, [sheetOpen]);
  const lifts = useRef(
    Object.fromEntries(TABS.map((t) => [t.key, new Animated.Value(t.key === activeKey ? 1 : 0)]))
  ).current;

  useEffect(() => {
    const animations = [
      Animated.timing(shown, { toValue: targetX != null ? 1 : 0, duration: 180, useNativeDriver: true }),
      ...TABS.map((t) =>
        Animated.spring(lifts[t.key], {
          toValue: t.key === activeKey ? 1 : 0,
          friction: 6,
          tension: 70,
          useNativeDriver: true,
        })
      ),
    ];
    if (targetX != null) {
      animations.push(
        Animated.spring(pos, { toValue: targetX, friction: 7, tension: 55, useNativeDriver: true })
      );
      pop.setValue(0.6);
      animations.push(Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true }));
    }
    Animated.parallel(animations).start();
  }, [activeKey, targetX]);

  return (
    // الشريط واخد طوله هو بس. الدايرة الليموني بتطلع فوقه على الشاشة نفسها، من غير شريط أبيض وراها
    <View style={[styles.tabBarContainer, { height: BAR_H + bottomPad }]}>
      {/* الشريط الأسود، وتحته أسود لحد آخر الشاشة */}
      <View style={[styles.barWrap, { top: 0 }]} pointerEvents="none">
        <Svg width={W} height={BAR_H}>
          <Path d={buildPlainBarPath(W)} fill={C.ink} />
        </Svg>
        <View style={{ height: bottomPad, backgroundColor: C.ink }} />
      </View>

      {/* انحناءة ثابتة لزرار + (لأنه مرفوع على طول) */}
      <View
        pointerEvents="none"
        style={[styles.notch, { transform: [{ translateX: centers.AddAction - NOTCH_HALF }] }]}
      >
        <Svg width={NOTCH_HALF * 2} height={NOTCH_DEPTH + 1}>
          <Path d={NOTCH_PATH} fill={C.card} />
        </Svg>
      </View>

      {/* الانحناءة: شكل بلون الصفحة بيتزحلق فوق الشريط، فيبان كأن الشريط مقطوع */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.notch,
          { opacity: shown, transform: [{ translateX: Animated.subtract(pos, NOTCH_HALF) }] },
        ]}
      >
        <Svg width={NOTCH_HALF * 2} height={NOTCH_DEPTH + 1}>
          <Path d={NOTCH_PATH} fill={C.card} />
        </Svg>
      </Animated.View>

      {/* الدايرة الليموني: واحدة بس، وبتتنقل بين الزراير */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bubble,
          {
            opacity: shown,
            transform: [{ translateX: Animated.subtract(pos, ACTIVE_SIZE / 2) }, { scale: pop }],
          },
        ]}
      />

      <View style={[styles.tabsRow, { paddingHorizontal: SIDE_PAD }]}>
        {TABS.map((tab) => {
          const lift = lifts[tab.key];
          // الأيقونة بتطلع من نص الشريط لنص الدايرة
          const rise = {
            transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -BAR_H / 2] }) }],
          };

          if (tab.key === 'AddAction') {
            // زرار + : مرفوع على طول في انحناءته. لونه بنفسجي، ولما يتضغط
            // الدايرة الليموني بتتزحلق لتحته، والبنفسجي يختفي فيبان ليموني، والعلامة تلف
            const spin = spinValue.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '135deg'] });
            const fadeOut = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
            return (
              <TouchableOpacity
                key="AddAction"
                style={[styles.tabItem, { width: CENTER_W }]}
                activeOpacity={0.85}
                onPress={onOpenUpload}
                accessibilityRole="button"
                accessibilityLabel={sheetOpen ? "إغلاق" : "إضافة قطعة أو طلب مرافق"}
              >
                <View style={[styles.fab, styles.fabRaised]}>
                  <Animated.View style={[styles.fabBg, { opacity: fadeOut }]} />
                  <Animated.View style={{ transform: [{ rotate: spin }] }}>
                    <Animated.View style={[styles.iconLayerCenter, { opacity: fadeOut }]}>
                      <Ionicons name="add" size={30} color={C.card} />
                    </Animated.View>
                    <Animated.View style={[styles.iconLayerCenter, styles.iconLayerOver, { opacity: lift }]}>
                      <Ionicons name="add" size={30} color={C.onLime} />
                    </Animated.View>
                  </Animated.View>
                </View>
              </TouchableOpacity>
            );
          }

          const isActive = activeKey === tab.key;

          const handlePress = () => {
            if (isActive && tab.route === 'Home') {
              navigation.navigate('Home', { screen: 'HomeMain' });
            } else if (isActive && tab.route === 'Explore') {
              navigation.navigate('Explore', { screen: 'ExploreMain' });
            } else if (tab.route === activeRoute && plusRaised && tab.route === 'Home') {
              // إنت في نشر الطلب (جوه تاب الرئيسية): الرئيسية ترجّعك لأولها
              navigation.navigate('Home', { screen: 'HomeMain' });
            } else {
              navigation.navigate(tab.route);
            }
          };

          const showBadge =
            tab.key === 'Messages' && Number.isFinite(unreadChatCount) && unreadChatCount > 0;

          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabItem, { width: slotW }]}
              activeOpacity={0.7}
              onPress={handlePress}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              <Animated.View style={[styles.iconWrap, rise]}>
                {/* أيقونتين فوق بعض: البيضا (خطوط) بتختفي، والغامقة (مليانة) بتظهر وهي طالعة */}
                <Animated.View
                  style={[
                    styles.iconLayer,
                    { opacity: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) },
                  ]}
                >
                  <Ionicons name={tab.icon} size={24} color={C.card} />
                </Animated.View>
                <Animated.View style={[styles.iconLayer, { opacity: lift }]}>
                  <Ionicons name={tab.activeIcon} size={24} color={C.onLime} />
                </Animated.View>
                {showBadge && (
                  <View style={styles.chatBadge}>
                    <Text style={styles.chatBadgeText}>
                      {unreadChatCount > 99 ? '+99' : unreadChatCount}
                    </Text>
                  </View>
                )}
              </Animated.View>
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
  const insets = useSafeAreaInsets();
  // طول شريط التنقل: الكروت اللي بتطلع من + بتقف فوقه
  const tabBarHeight = BAR_H + Math.max(insets.bottom, 8);

  // زرار + : الضيف لازم يسجّل الأول، وإلا يطلع كارت الاختيارين (قطعة أو طلب)
  const handlePlusPress = () => {
    // لو فيه كارت مفتوح من +، الضغطة التانية بتقفله
    if (addMenuVisible || modalVisible) {
      setAddMenuVisible(false);
      setModalVisible(false);
      return;
    }
    if (isGuest) {
      showAlert(
        'تسجيل الدخول مطلوب',
        'سجّل دخولك لتتمكن من إضافة قطع إلى خزانتك أو نشر طلب مرافق.',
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
        'سجّل دخولك لإضافة قطع إلى خزانتك.',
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
          `لقد وصلت للحد الأقصى في باقتك الحالية (${max} قطع). يمكنك حذف بعض القطع لتفريغ مساحة، أو الترقية للاشتراك المميز لتنسيق قطع إضافية!`,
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
            sheetOpen={addMenuVisible || modalVisible}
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
        bottomOffset={tabBarHeight}
      />

      <AddClothModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        bottomOffset={tabBarHeight}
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
  // شفاف: الانحناءة بيبان من وراها لون الصفحة
  tabBarContainer: { backgroundColor: 'transparent' },
  barWrap: { position: 'absolute', left: 0, right: 0 },
  tabsRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: BAR_H,
    flexDirection: 'row-reverse',
  },
  // كل زرار في نص الشريط، ولما يترفع بيطلع لفوق بالحركة
  tabItem: { height: BAR_H, alignItems: 'center', justifyContent: 'center' },
  iconWrap: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLayer: { position: 'absolute' },
  // الانحناءة اللي بتتزحلق
  notch: { position: 'absolute', top: 0, left: 0 },
  // الدايرة الليموني: نصها فوق الشريط ونصها جوه الانحناءة
  bubble: {
    position: 'absolute',
    top: -ACTIVE_SIZE / 2,
    left: 0,
    width: ACTIVE_SIZE,
    height: ACTIVE_SIZE,
    borderRadius: ACTIVE_SIZE / 2,
    backgroundColor: C.lime,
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  // + مرفوع: نصه فوق الشريط ونصه جوه الانحناءة (زي الدايرة الليموني بالظبط)
  fabRaised: { transform: [{ translateY: -BAR_H / 2 }] },
  // الخلفية البنفسجي بتاعة + (بتختفي لما يبقى هو المختار، فيبان الليموني اللي تحته)
  fabBg: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: FAB / 2,
    backgroundColor: C.lavender,
  },
  iconLayerOver: { position: 'absolute', top: 0, left: 0 },
  iconLayerCenter: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
});
