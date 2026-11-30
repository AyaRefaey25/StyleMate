import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import axiosInstance from "../../liv/axios";

import { getArabicErrorMessage } from "../../utils/errorMessages";
export default function SecuritySettingsScreen({ navigation }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPass, setChangingPass] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  const showAlert = (title, msg, onOk) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${msg}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, msg, [{ text: "حسناً", onPress: onOk }]);
    }
  };

  // 1. جلب الجلسات النشطة (GET /auth/sessions)
  const fetchSessions = async () => {
    try {
      setLoadingSessions(true);
      const res = await axiosInstance.get("/auth/sessions");
      const list = res?.data?.data || res?.data?.sessions || res?.data || [];
      setSessions(Array.isArray(list) ? list : []);
    } catch (err) {
      console.log("Error loading sessions:", err?.response?.data || err.message);
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  // 2. تغيير كلمة المرور (PATCH /auth/change-password)
  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      showAlert("تنبيه", "يرجى ملء جميع حقول كلمة المرور");
      return;
    }
    if (newPassword.length < 6) {
      showAlert("تنبيه", "يجب ألا تقل كلمة المرور الجديدة عن 6 أحرف");
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert("خطأ", "كلمة المرور الجديدة وتأكيدها غير متطابقين");
      return;
    }

    setChangingPass(true);
    try {
      await axiosInstance.patch("/auth/change-password", {
        currentPassword,
        newPassword,
      });
      showAlert("تم بنجاح 🎉", "تم تحديث كلمة المرور الخاصة بحسابك.", () => {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      });
    } catch (err) {
      showAlert("خطأ", getArabicErrorMessage(err, "فشل تغيير كلمة المرور"));
    } finally {
      setChangingPass(false);
    }
  };

  // 3. تسجيل الخروج من كل الأجهزة (POST /auth/logout-all)
  const handleLogoutAll = async () => {
    const execute = async () => {
      setLoggingOutAll(true);
      try {
        await axiosInstance.post("/auth/logout-all");
        showAlert("تم بنجاح", "تم إنهاء جميع الجلسات النشطة على الأجهزة الأخرى.", () => {
          fetchSessions();
        });
      } catch (err) {
        showAlert("خطأ", getArabicErrorMessage(err, "تعذر إنهاء الجلسات"));
      } finally {
        setLoggingOutAll(false);
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("هل تريد تسجيل الخروج من كافة الأجهزة المفتوحة حالياً؟")) {
        execute();
      }
    } else {
      Alert.alert(
        "تأكيد الخروج الشامل",
        "سيتم تسجيل الخروج من جميع الهواتف والمتصفحات الأخرى النشطة لحسابك.",
        [
          { text: "إلغاء", style: "cancel" },
          { text: "تسجيل خروج الجميع", style: "destructive", onPress: execute },
        ]
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={22} color="#1F1A1B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>أمان الحساب والجلسات</Text>
        <View style={{ width: 38 }} />
      </View>

      <FlatList
        data={sessions}
        keyExtractor={(item, idx) => item._id || item.id || String(idx)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            {/* بطاقة تغيير كلمة المرور */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="key-outline" size={20} color="#7C313D" />
                <Text style={styles.cardTitle}>تغيير كلمة المرور</Text>
              </View>

              <Text style={styles.label}>كلمة المرور الحالية</Text>
              <TextInput
                style={styles.input}
                secureTextEntry
                placeholder="••••••••"
                placeholderTextColor="#A89F97"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                textAlign="right"
              />

              <Text style={styles.label}>كلمة المرور الجديدة</Text>
              <TextInput
                style={styles.input}
                secureTextEntry
                placeholder="••••••••"
                placeholderTextColor="#A89F97"
                value={newPassword}
                onChangeText={setNewPassword}
                textAlign="right"
              />

              <Text style={styles.label}>تأكيد كلمة المرور الجديدة</Text>
              <TextInput
                style={styles.input}
                secureTextEntry
                placeholder="••••••••"
                placeholderTextColor="#A89F97"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                textAlign="right"
              />

              <TouchableOpacity
                style={[styles.submitBtn, changingPass && styles.btnDisabled]}
                onPress={handleChangePassword}
                disabled={changingPass}
              >
                {changingPass ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>حفظ كلمة المرور الجديدة</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* عنوان قسم الجلسات */}
            <View style={styles.sessionsHeaderRow}>
              <TouchableOpacity
                style={styles.logoutAllBtn}
                onPress={handleLogoutAll}
                disabled={loggingOutAll}
              >
                {loggingOutAll ? (
                  <ActivityIndicator color="#B91C1C" size="small" />
                ) : (
                  <>
                    <Ionicons name="log-out-outline" size={16} color="#B91C1C" />
                    <Text style={styles.logoutAllBtnText}>تسجيل خروج الجميع</Text>
                  </>
                )}
              </TouchableOpacity>
              <Text style={styles.sectionTitle}>الأجهزة والجلسات المسجلة</Text>
            </View>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.sessionCard}>
            <View style={styles.sessionIconBox}>
              <Ionicons
                name={item.deviceType === "mobile" ? "phone-portrait-outline" : "laptop-outline"}
                size={22}
                color="#7C313D"
              />
            </View>
            <View style={styles.sessionMeta}>
              <Text style={styles.sessionDevice}>
                {item.deviceName || item.userAgent?.slice(0, 30) || "جهاز غير محدد"}
              </Text>
              <Text style={styles.sessionInfo}>
                {item.ipAddress || "عنوان IP محلي"} • {item.isCurrent ? "الجهاز الحالي" : "نشط"}
              </Text>
            </View>
            {item.isCurrent && (
              <View style={styles.currentBadge}>
                <Text style={styles.currentBadgeText}>هذا الجهاز</Text>
              </View>
            )}
          </View>
        )}
        ListEmptyComponent={
          loadingSessions ? (
            <ActivityIndicator color="#7C313D" style={{ marginTop: 20 }} />
          ) : (
            <Text style={styles.emptyText}>لا توجد جلسات أخرى مسجلة حالياً.</Text>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8FC" },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#ECE5DE",
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: "#1F1A1B" },
  content: { padding: 18, paddingBottom: 40 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#ECE5DE",
    marginBottom: 24,
  },
  cardHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  cardTitle: { fontSize: 15, fontWeight: "800", color: "#1F1A1B" },
  label: { fontSize: 12.5, fontWeight: "700", color: "#6B6264", textAlign: "right", marginBottom: 6 },
  input: {
    backgroundColor: "#FAF7F4",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    borderRadius: 14,
    height: 48,
    paddingHorizontal: 14,
    fontSize: 13,
    marginBottom: 14,
    color: "#1F1A1B",
  },
  submitBtn: {
    backgroundColor: "#7C313D",
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 6,
  },
  submitBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  btnDisabled: { opacity: 0.6 },
  sessionsHeaderRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 14.5, fontWeight: "800", color: "#1F1A1B" },
  logoutAllBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  logoutAllBtnText: { color: "#B91C1C", fontSize: 12, fontWeight: "700" },
  sessionCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  sessionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FAF3F5",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 12,
  },
  sessionMeta: { flex: 1, alignItems: "flex-end" },
  sessionDevice: { fontSize: 13.5, fontWeight: "800", color: "#1F1A1B" },
  sessionInfo: { fontSize: 11.5, color: "#8A8183", marginTop: 3 },
  currentBadge: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  currentBadgeText: { color: "#065F46", fontSize: 11, fontWeight: "700" },
  emptyText: { textAlign: "center", color: "#8A8183", fontSize: 13, marginTop: 14 },
});