import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
  Platform,
} from "react-native";
import { AppColors } from "../../styles/colors";

export default function SplashScreen({ onFinish }) {
  const scaleAnim = useRef(new Animated.Value(0.96)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const footerOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 650,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 35,
        useNativeDriver: true,
      }),
      Animated.timing(footerOpacity, {
        toValue: 1,
        duration: 750,
        delay: 250,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      if (onFinish) onFinish();
    }, 2200);

    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={AppColors.background} />

      {/* الشعار الكلاسيكي بالبورجندي الملكي */}
      <Animated.View
        style={[
          styles.brandContainer,
          {
            opacity: opacityAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <Text style={styles.brandTitle}>Murafiq</Text>
        {/* لمسة أنيقة وفاخرة بلون البيج الشمبانيا */}
        <View style={styles.accentLine} />
      </Animated.View>

      {/* السطر السفلي بنغمة رمادي فحمي هادئة */}
      <Animated.View
        style={[
          styles.footerContainer,
          {
            opacity: footerOpacity,
          },
        ]}
      >
        <Text style={styles.footerSubtitle}>استشارات المظهر ومرافقة التسوق</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background, // أوف وايت عاجي هادئ بدلاً من الأبيض الصريح
    justifyContent: "center",
    alignItems: "center",
  },
  brandContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontSize: 52,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontWeight: Platform.OS === "ios" ? "700" : "bold",
    color: AppColors.primary, // البورجندي الفاخر بدلاً من الوردي #fda5c4
    letterSpacing: 2,
    includeFontPadding: false,
    textAlign: "center",
  },
  accentLine: {
    width: 32,
    height: 2.5,
    backgroundColor: AppColors.gold, // بيج كريمي دافئ (Accent)
    borderRadius: 2,
    marginTop: 8,
  },
  footerContainer: {
    position: "absolute",
    bottom: 50,
    alignItems: "center",
  },
  footerSubtitle: {
    fontSize: 13,
    color: AppColors.text, // رمادي فحمي متناغم مع البورجندي
    fontWeight: "600",
    letterSpacing: 0.4,
    opacity: 0.8,
  },
});