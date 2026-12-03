/**
 * TabSheet.js - كارت بيطلع من تحت، بس بيقف فوق شريط التنقل (مش بيغطيه).
 * كده زرار + المرفوع يفضل باين وإنت بتختار من الكارت.
 *
 * الاستخدام:
 *   <TabSheet visible={open} onClose={() => setOpen(false)} bottomOffset={tabBarHeight}>
 *     ...المحتوى...
 *   </TabSheet>
 *
 * bottomOffset: طول شريط التنقل، علشان الكارت يقف فوقه.
 */
import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet, Pressable, Animated, BackHandler } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";
import { TrialColors as C } from "../../styles/colors";
import { Spacing, Radius } from "../../styles/design";

// المسافة اللي فوق الشريط: فيها نص زرار + المرفوع، فبنسيبها من غير تغميق
const LIFT = 36;
const DIM = "rgba(20, 20, 22, 0.4)";

export default function TabSheet({ visible, onClose, bottomOffset = 0, children }) {
  // mounted: بنسيب الكارت موجود لحد ما حركة القفل تخلص
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.spring(progress, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true }).start();
    } else if (mounted) {
      Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true }).start(() =>
        setMounted(false)
      );
    }
  }, [visible]);

  // زرار الرجوع بتاع أندرويد بيقفل الكارت بدل ما يخرج من الشاشة
  useEffect(() => {
    if (!visible) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose?.();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!mounted) return null;

  const slide = progress.interpolate({ inputRange: [0, 1], outputRange: [60, 0] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* التغميق: بيقف قبل الشريط بشوية، وآخره بيخف تدريجياً علشان + يفضل منوّر */}
      <Animated.View style={[styles.dimWrap, { bottom: bottomOffset, opacity: progress }]}>
        <Pressable style={[styles.dim, { bottom: LIFT }]} onPress={onClose} />
        <Pressable style={styles.fade} onPress={onClose}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="tabSheetFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#141416" stopOpacity="0.4" />
                <Stop offset="0.7" stopColor="#141416" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#tabSheetFade)" />
          </Svg>
        </Pressable>
      </Animated.View>

      {/* الكارت نفسه */}
      <Animated.View
        style={[
          styles.sheet,
          { bottom: bottomOffset + LIFT + Spacing.sm, opacity: progress, transform: [{ translateY: slide }] },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  dimWrap: { position: "absolute", top: 0, left: 0, right: 0 },
  dim: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: DIM },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: LIFT },
  sheet: {
    position: "absolute",
    left: Spacing.md,
    right: Spacing.md,
    backgroundColor: C.card,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
});
