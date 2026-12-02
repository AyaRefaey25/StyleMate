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
 *   />
 */
import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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

export default function AddActionSheet({ visible, onClose, onAddPiece, onPostRequest }) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* الضغط على الجزء الغامق برّه الكارت بيقفله */}
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose}>
        {/* الكارت نفسه: الضغط جواه ميقفلوش */}
        <TouchableOpacity
          activeOpacity={1}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm }]}
        >
          <View style={styles.handle} />
          <Text style={styles.title}>ماذا  تريد ؟   </Text>

          <ActionRow
            icon="shirt-outline"
            iconTone={C.lime}
            title="اضافة قطعة للخزانة"
            subtitle="صوّر القطعة أو اختارها من الاستوديو"
            onPress={onAddPiece}
          />
          <ActionRow
            icon="bag-handle-outline"
            iconTone={C.limeSoft}
            title="طلب مرافقة"
            subtitle="انشر طلبك واستقبل عروض من المرافقين"
            onPress={onPostRequest}
          />

          <TouchableOpacity style={styles.cancel} onPress={onClose} activeOpacity={0.7}>
            <Text style={styles.cancelText}>إلغاء</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(20, 20, 22, 0.45)",
  },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.border,
    marginBottom: Spacing.xs,
  },
  title: { ...Type.title, color: C.text, textAlign: "right", marginBottom: Spacing.xs },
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
  cancel: { alignItems: "center", paddingVertical: Spacing.sm },
  cancelText: { ...Type.label, color: C.textMuted },
});
