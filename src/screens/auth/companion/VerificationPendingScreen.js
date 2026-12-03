import React, { useCallback, useContext, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { AuthContext } from "../../../context/AuthContext";
import { getVerificationStatus } from "../../../utils/verificationStatus";
import BackButton from "../../../components/shared/BackButton";
import { AppColors } from "../../../styles/colors";

const C = {
  bg: AppColors.background,
  card: AppColors.white,
  ink: AppColors.text,
  muted: AppColors.textMuted,
  faint: AppColors.placeholder,
  border: AppColors.border,
  accent: AppColors.primary,
  accentSoft: AppColors.primarySoft,
  success: "#2F7A4F",
  successSoft: AppColors.successLight,
  danger: "#A23B3B",
  dangerSoft: AppColors.primarySoft,
};

// محتوى كل حالة: الأيقونة والعنوان والوصف ومكان الخطوة الحالية في الشريط
const STATES = {
  pending: {
    icon: "hourglass-outline",
    tint: C.accent,
    tintSoft: C.accentSoft,
    title: "طلبك قيد المراجعة",
    body: "استلمنا مستنداتك، وسيراجعها فريقنا خلال 24 إلى 48 ساعة. سنرسل إليك بريداً إلكترونياً فور توثيق حسابك.",
    step: 1,
  },
  verified: {
    icon: "shield-checkmark",
    tint: C.success,
    tintSoft: C.successSoft,
    title: "حسابك موثّق",
    body: "تمت مراجعة مستنداتك واعتماد حسابك، ويمكنك الآن استخدام جميع مميزات مُرافق.",
    step: 3,
  },
  rejected: {
    icon: "alert-circle-outline",
    tint: C.danger,
    tintSoft: C.dangerSoft,
    title: "نحتاج مستندات أوضح",
    body: "لم نتمكن من اعتماد المستندات المرفوعة. ارفع صوراً أوضح وسنراجعها مرة أخرى.",
    step: 1,
  },
  unverified: {
    icon: "document-text-outline",
    tint: C.accent,
    tintSoft: C.accentSoft,
    title: "لم ترفع مستنداتك بعد",
    body: "ارفع صور الهوية لنبدأ مراجعة حسابك.",
    step: 0,
  },
};

const STEPS = ["رفع المستندات", "مراجعة الإدارة", "تفعيل الحساب"];

function Stepper({ current, tint, failed }) {
  return (
    <View style={styles.stepper} accessibilityRole="progressbar">
      {STEPS.map((label, index) => {
        const done = index < current;
        const active = index === current;
        const isFailedStep = failed && active;
        const color = isFailedStep ? C.danger : done || active ? tint : C.border;
        return (
          <View key={label} style={styles.step}>
            {/* row-reverse: النص الأول (يمين) بيوصل للخطوة اللي قبلها، والتاني للي بعدها */}
            <View style={styles.stepTrack}>
              <View
                style={[
                  styles.stepLine,
                  index === 0 && styles.stepLineHidden,
                  { backgroundColor: index <= current ? tint : C.border },
                ]}
              />
              <View
                style={[
                  styles.stepDot,
                  { borderColor: color, backgroundColor: done ? tint : C.card },
                ]}
              >
                {done ? (
                  <Ionicons name="checkmark" size={13} color={AppColors.white} />
                ) : isFailedStep ? (
                  <Ionicons name="close" size={13} color={C.danger} />
                ) : active ? (
                  <View style={[styles.stepPulse, { backgroundColor: tint }]} />
                ) : null}
              </View>
              <View
                style={[
                  styles.stepLine,
                  index === STEPS.length - 1 && styles.stepLineHidden,
                  { backgroundColor: index < current ? tint : C.border },
                ]}
              />
            </View>
            <Text
              style={[styles.stepLabel, (done || active) && { color: C.ink, fontWeight: "700" }]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export default function VerificationPendingScreen({ navigation }) {
  const { user, refreshUserProfile } = useContext(AuthContext);
  const [refreshing, setRefreshing] = useState(false);

  const status = getVerificationStatus(user);
  const view = STATES[status] || STATES.pending;
  const rejectionReason = user?.verification?.rejectionReason;

  const refresh = useCallback(async () => {
    if (!refreshUserProfile) return;
    setRefreshing(true);
    try {
      await refreshUserProfile();
    } catch (error) {
      console.log("Verification status refresh failed:", error?.message);
    } finally {
      setRefreshing(false);
    }
  }, [refreshUserProfile]);

  // كل مرة الشاشة تتفتح نجيب الحالة الأحدث من السيرفر (يمكن الإدارة وافقت)
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const handleDone = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("Home");
  };

  const handleUpload = () => {
    navigation.replace("Verification", { fromProfile: true });
  };

  const needsUpload = status === "rejected" || status === "unverified";

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      <View style={styles.topBar}>
        {navigation.canGoBack() ? (
          <BackButton />
        ) : (
          <View style={styles.backButton} />
        )}
        <Text style={styles.topTitle}>توثيق الحساب</Text>
        <View style={styles.backButtonSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { backgroundColor: view.tintSoft }]}>
          <View style={[styles.heroIcon, { borderColor: view.tint }]}>
            <Ionicons name={view.icon} size={34} color={view.tint} />
          </View>
        </View>

        <Text style={styles.title}>{view.title}</Text>
        <Text style={styles.body}>{view.body}</Text>

        <View style={styles.card}>
          <Stepper current={view.step} tint={view.tint} failed={status === "rejected"} />
        </View>

        {status === "rejected" && !!rejectionReason && (
          <View style={[styles.note, { backgroundColor: C.dangerSoft }]}>
            <Ionicons name="information-circle-outline" size={18} color={C.danger} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.noteTitle, { color: C.danger }]}>سبب الرفض</Text>
              <Text style={styles.noteText}>{rejectionReason}</Text>
            </View>
          </View>
        )}

        {status === "pending" && (
          <View style={styles.note}>
            <Ionicons name="mail-outline" size={18} color={C.accent} />
            <Text style={[styles.noteText, { flex: 1 }]}>
              يمكنك استخدام التطبيق بشكل طبيعي أثناء الانتظار، وسنبلغك عبر البريد الإلكتروني والإشعارات فور تغيّر الحالة.
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {needsUpload ? (
          <TouchableOpacity style={styles.primaryButton} onPress={handleUpload} activeOpacity={0.85}>
            <Ionicons name="cloud-upload-outline" size={18} color={AppColors.white} />
            <Text style={styles.primaryButtonText}>
              {status === "rejected" ? "إعادة رفع المستندات" : "رفع المستندات"}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.primaryButton} onPress={handleDone} activeOpacity={0.85}>
            <Text style={styles.primaryButtonText}>
              {status === "verified" ? "حسناً" : "متابعة استخدام التطبيق"}
            </Text>
          </TouchableOpacity>
        )}

        {status !== "verified" && (
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={refresh}
            disabled={refreshing}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ busy: refreshing }}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={C.accent} />
            ) : (
              <>
                <Ionicons name="refresh" size={15} color={C.accent} />
                <Text style={styles.secondaryButtonText}>تحديث الحالة</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  topBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  backButtonSpacer: { width: 40 },
  topTitle: { fontSize: 16, fontWeight: "800", color: C.ink },

  content: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24 },
  hero: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  heroIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: C.ink,
    textAlign: "center",
    marginBottom: 10,
  },
  body: {
    fontSize: 14,
    lineHeight: 23,
    color: C.muted,
    textAlign: "center",
    marginBottom: 28,
    paddingHorizontal: 4,
  },

  card: {
    backgroundColor: C.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 20,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  stepper: { flexDirection: "row-reverse" },
  step: { flex: 1, alignItems: "center", gap: 8 },
  stepTrack: { width: "100%", height: 26, flexDirection: "row-reverse", alignItems: "center" },
  stepLine: { flex: 1, height: 2 },
  stepLineHidden: { opacity: 0 },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  stepPulse: { width: 10, height: 10, borderRadius: 5 },
  stepLabel: { fontSize: 12, color: C.faint, textAlign: "center" },

  note: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: C.accentSoft,
    borderRadius: 16,
    padding: 14,
  },
  noteTitle: { fontSize: 13, fontWeight: "800", textAlign: "right", marginBottom: 4 },
  noteText: { fontSize: 13, lineHeight: 21, color: C.ink, textAlign: "right" },

  footer: { paddingHorizontal: 24, paddingBottom: 16, paddingTop: 8, gap: 6 },
  primaryButton: {
    height: 54,
    borderRadius: 16,
    backgroundColor: C.accent,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: { color: AppColors.white, fontSize: 15.5, fontWeight: "800" },
  secondaryButton: {
    height: 46,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  secondaryButtonText: { color: C.accent, fontSize: 14, fontWeight: "700" },
});
