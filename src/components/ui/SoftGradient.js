import React from "react";
import { StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";

/**
 * خلفية بتدرّج لونين ناعم (زي كروت التصميم المرجعي).
 * بتتحط كأول حاجة جوه أي View، وبتملاه كله من ورا المحتوى.
 * الـ View اللي حواليها لازم يكون فيه overflow: "hidden" و borderRadius عشان الأركان تتدور.
 *
 * مثال:
 *   <View style={{ borderRadius: 24, overflow: "hidden" }}>
 *     <SoftGradient from="#F1EEFF" to="#DCD5FF" />
 *     <Text>...</Text>
 *   </View>
 */
export default function SoftGradient({ from, to, id = "soft" }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        {/* من الركن اللي فوق على اليمين للركن اللي تحت على الشمال */}
        <LinearGradient id={id} x1="1" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
