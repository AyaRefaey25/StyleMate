import { useContext } from "react";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";

/**
 * حواف الـ SafeAreaView المناسبة للشاشة حسب مكانها:
 * - جوه التابات: شريط التابات بياخد مساحة أزرار النظام تحت، فنحمي الفوق بس.
 * - لوحدها (Stack فوق التابات أو شاشات الدخول): نحمي فوق وتحت.
 * نفس الشاشة ممكن تتفتح من المكانين، فبنقرر وقت العرض.
 */
export default function useScreenSafeAreaEdges() {
  const tabBarHeight = useContext(BottomTabBarHeightContext);
  return tabBarHeight ? ["top"] : ["top", "bottom"];
}
