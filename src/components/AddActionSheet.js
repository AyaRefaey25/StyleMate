/**
 * AddActionSheet.js - الكارت اللي بيطلع من تحت لما المستخدم يدوس على زرار + في شريط التنقل.
 * فيه اختيارين: يضيف قطعة لخزانته، أو ينشر طلب مرافق.
 *
 * الاستخدام:
 *   <AddActionSheet
 *     visible={menuVisible}
 *     onClose={() => setMenuVisible(false)}
 *     onAddPiece={...}
 *     onPostRequest={...}
 *     bottomOffset={tabBarHeight}
 *   />
 * الكارت بيقف فوق شريط التنقل، فزرار + المرفوع يفضل باين.
 */
import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import TabSheet from "./ui/TabSheet";
import { TrialColors as C } from "../styles/colors";
import { Spacing, Radius, Type } from "../styles/design";

// سطر واحد في الكارت: أيقونة في دايرة، وعنوان وشرح صغير، وسهم
function ActionRow({ icon, iconTone, title, subtitle, onPress }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.8} accessibilityRole="button">
      <View style={[styles.rowIcon, { backgroundColor: iconTone }]}>
        <Ionicons name={icon} size={22} color={C.onLime} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-back" size={20} color={C.textMuted} />
    </TouchableOpacity>
  );
}

export default function AddActionSheet({ visible, onClose, onAddPiece, onPostRequest, bottomOffset }) {
  return (
    <TabSheet visible={visible} onClose={onClose} bottomOffset={bottomOffset}>
      <Text style={styles.title}>ماذا تريد أن تفعل؟</Text>

      <ActionRow
        icon="shirt-outline"
        iconTone={C.lime}
        title="إضافة قطعة للخزانة"
        subtitle="صوّر القطعة أو اخترها من الاستوديو"
        onPress={onAddPiece}
      />
      <ActionRow
        icon="bag-handle-outline"
        iconTone={C.limeSoft}
        title="طلب مرافقة"
        subtitle="انشر طلبك واستقبل عروضاً من المرافقين"
        onPress={onPostRequest}
      />
    </TabSheet>
  );
}

const styles = StyleSheet.create({
  title: { ...Type.title, color: C.text, textAlign: "right" },
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: C.background,
  },
  rowIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  rowText: { flex: 1 },
  rowTitle: { ...Type.subtitle, color: C.text, textAlign: "right" },
  rowSubtitle: { ...Type.caption, color: C.textMuted, textAlign: "right" },
});
