import React, { useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "../../../context/AuthContext";
import { logoutAllDevices } from "../../../api/auth";

// روابط المتاجر الرسمية
const STORE_LINKS = {
  ios: "https://apps.apple.com/app/idXXXXXXXXX",
  android: "https://play.google.com/store/apps/details?id=com.murafiq.app",
};

export default function SettingsScreen({ navigation }) {
  const { logout, deleteAccount } = useContext(AuthContext);

  const handleLogout = () => {
    if (Platform.OS === "web") {
      const confirmed = window.confirm("هل أنت متأكد من رغبتك في تسجيل الخروج؟");
      if (confirmed) {
        logout();
      }
      return;
    }

    Alert.alert("تسجيل الخروج", "هل أنت متأكد من رغبتك في تسجيل الخروج من حسابك؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "تسجيل الخروج",
        style: "destructive",
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  const handleLogoutAllDevices = () => {
    const performLogout = async () => {
      try {
        await logoutAllDevices();
        await logout();
      } catch (error) {
        const message =
          error?.response?.data?.message || "تعذر تسجيل الخروج من جميع الأجهزة.";
        if (Platform.OS === "web") {
          window.alert(message);
        } else {
          Alert.alert("خطأ", message);
        }
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("هل تريد تسجيل الخروج من جميع الأجهزة النشطة؟")) {
        performLogout();
      }
      return;
    }

    Alert.alert("تسجيل الخروج من جميع الأجهزة", "هل تريد تسجيل الخروج من جميع الأجهزة النشطة؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "تسجيل الخروج",
        style: "destructive",
        onPress: performLogout,
      },
    ]);
  };

  const handleDeleteAccount = () => {
    const performDelete = async () => {
      try {
        await deleteAccount();
      } catch (error) {
        const message =
          error.response?.data?.message || "تعذر حذف الحساب في الوقت الحالي";
        if (Platform.OS === "web") {
          window.alert(message);
        } else {
          Alert.alert("خطأ", message);
        }
      }
    };

    if (Platform.OS === "web") {
      const confirmed = window.confirm(
        "هل أنت متأكد من رغبتك في حذف الحساب نهائياً؟ لا يمكن التراجع عن هذا الإجراء."
      );
      if (confirmed) {
        performDelete();
      }
      return;
    }

    Alert.alert(
      "حذف الحساب نهائياً",
      "هل أنت متأكد من رغبتك في حذف الحساب نهائياً؟ سيتم مسح كافة بياناتك وسجلاتك ولا يمكن التراجع عن هذه الخطوة.",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "تأكيد الحذف",
          style: "destructive",
          onPress: performDelete,
        },
      ]
    );
  };

  const handleRateUs = async () => {
    const storeUrl =
      Platform.OS === "ios" ? STORE_LINKS.ios : STORE_LINKS.android;

    try {
      const supported = await Linking.canOpenURL(storeUrl);
      if (supported) {
        await Linking.openURL(storeUrl);
      } else {
        const msg = "رابط التقييم في المتجر غير متاح حاليًا.";
        if (Platform.OS === "web") {
          window.alert(msg);
        } else {
          Alert.alert("تنبيه", msg);
        }
      }
    } catch (error) {
      console.log("خطأ في فتح رابط التقييم:", error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-forward" size={22} color="#1F1A1B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>الإعدادات العامة</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* قسم الدعم والمساعدة */}
        <Text style={styles.sectionHeader}>الدعم والمساعدة</Text>
        <View style={styles.card}>
          {/* مركز المساعدة */}
          <TouchableOpacity 
            style={styles.row} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate("HelpSupport")}
          >
            <View style={styles.rowRight}>
              <View style={styles.iconCircle}>
                <Ionicons name="help-circle-outline" size={19} color="#7C313D" />
              </View>
              <Text style={styles.rowText}>مركز المساعدة والدعم</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color="#A89F97" />
          </TouchableOpacity>

          <View style={styles.separator} />

          {/* تواصل معنا */}
          <TouchableOpacity 
            style={styles.row} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate("ContactUs")}
          >
            <View style={styles.rowRight}>
              <View style={styles.iconCircle}>
                <Ionicons name="mail-outline" size={19} color="#7C313D" />
              </View>
              <Text style={styles.rowText}>تواصل مع خدمة العملاء</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color="#A89F97" />
          </TouchableOpacity>

          <View style={styles.separator} />

          {/* الإبلاغ عن مشكلة */}
          <TouchableOpacity 
            style={styles.row} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate("BookingDispute")}
          >
            <View style={styles.rowRight}>
              <View style={styles.iconCircle}>
                <Ionicons name="alert-circle-outline" size={19} color="#7C313D" />
              </View>
              <Text style={styles.rowText}>الإبلاغ عن مشكلة</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color="#A89F97" />
          </TouchableOpacity>
        </View>

        {/* قسم حول المنصة والتقييم */}
        <Text style={styles.sectionHeader}>عن المنصة</Text>
        <View style={styles.card}>
          {/* عن تطبيق مرافق */}
          <TouchableOpacity 
            style={styles.row} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate("AboutMurafiq")}
          >
            <View style={styles.rowRight}>
              <View style={styles.iconCircle}>
                <Ionicons name="information-circle-outline" size={19} color="#7C313D" />
              </View>
              <Text style={styles.rowText}>عن منصة مرافق</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color="#A89F97" />
          </TouchableOpacity>

          <View style={styles.separator} />

          {/* تقييم التطبيق */}
          <TouchableOpacity 
            style={styles.row} 
            activeOpacity={0.7}
            onPress={handleRateUs}
          >
            <View style={styles.rowRight}>
              <View style={styles.iconCircle}>
                <Ionicons name="star-outline" size={19} color="#7C313D" />
              </View>
              <Text style={styles.rowText}>تقييم التطبيق في المتجر</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color="#A89F97" />
          </TouchableOpacity>
        </View>

        {/* الحساب وإدارة الجلسة */}
        <Text style={styles.sectionHeader}>إدارة الحساب والأمان</Text>
        <View style={styles.card}>
          {/* زر التوجه لشاشة أمان الحساب والجلسات */}
          <TouchableOpacity 
            style={styles.row} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate("SecuritySettings")}
          >
            <View style={styles.rowRight}>
              <View style={styles.iconCircle}>
                <Ionicons name="shield-checkmark-outline" size={19} color="#7C313D" />
              </View>
              <Text style={styles.rowText}>الأمان وكلمة المرور والجلسات</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color="#A89F97" />
          </TouchableOpacity>

          <View style={styles.separator} />

          <TouchableOpacity
            style={styles.row}
            activeOpacity={0.7}
            onPress={handleLogoutAllDevices}
          >
            <View style={styles.rowRight}>
              <View style={[styles.iconCircle, { backgroundColor: "#FFF5F5" }]}>
                <Ionicons name="phone-portrait-outline" size={19} color="#DC2626" />
              </View>
              <Text style={[styles.rowText, { color: "#DC2626" }]}>
                تسجيل الخروج من جميع الأجهزة
              </Text>
            </View>
            <Ionicons name="chevron-back" size={18} color="#FCA5A5" />
          </TouchableOpacity>

          <View style={styles.separator} />

          {/* تسجيل الخروج */}
          <TouchableOpacity 
            style={styles.row} 
            activeOpacity={0.7}
            onPress={handleLogout}
          >
            <View style={styles.rowRight}>
              <View style={[styles.iconCircle, { backgroundColor: "#FFF5F5" }]}>
                <Ionicons name="log-out-outline" size={19} color="#DC2626" />
              </View>
              <Text style={[styles.rowText, { color: "#DC2626" }]}>تسجيل الخروج</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color="#FCA5A5" />
          </TouchableOpacity>

          <View style={styles.separator} />

          {/* حذف الحساب */}
          <TouchableOpacity 
            style={styles.row} 
            activeOpacity={0.7}
            onPress={handleDeleteAccount}
          >
            <View style={styles.rowRight}>
              <View style={[styles.iconCircle, { backgroundColor: "#FFF5F5" }]}>
                <Ionicons name="trash-outline" size={19} color="#DC2626" />
              </View>
              <Text style={[styles.rowText, { color: "#DC2626" }]}>حذف الحساب نهائياً</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color="#FCA5A5" />
          </TouchableOpacity>
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF9F7",
  },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#ECE5DE",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F1A1B",
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FBF9F7",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  sectionHeader: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#6B6264",
    marginTop: 18,
    marginBottom: 8,
    textAlign: "right",
    marginRight: 4,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 16,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
  },
  rowRight: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FAF7F4",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  rowText: {
    fontSize: 14,
    color: "#1F1A1B",
    fontWeight: "700",
  },
  separator: {
    height: 1,
    backgroundColor: "#FAF7F4",
  },
});