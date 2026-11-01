import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useAuth } from "../../context/useAuth";
import { getGovernorates } from "../../api/locations";
import Dropdown from "../../components/Dropdown";
import axiosInstance from "../../liv/axios"; 
import { getAccessToken } from "../../liv/tokenStorage";

export default function PhoneNumberScreen({ navigation }) {
  const { updateUserProfile, updateProfileLocal } = useAuth();
  const [phone, setPhone] = useState("");
  const [governorate, setGovernorate] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const [governorates, setGovernorates] = useState([]);

  const showAlert = (title, message, onOk) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${message}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, message, [{ text: "حسناً", onPress: onOk }]);
    }
  };

  useEffect(() => {
    const loadGovernorates = async () => {
      try {
        const response = await getGovernorates();
        const list = response?.data || response?.governorates || response || [];
        setGovernorates(Array.isArray(list) ? list : []);
      } catch (error) {
        console.log("Load governorates error:", error?.response?.data || error.message);
      }
    };

    loadGovernorates();
  }, []);

  // جلب الموقع الحالي بالـ GPS وملء الحقول تلقائياً
  const handleGetCurrentLocation = async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        showAlert(
          "الإذن مطلوب",
          "يرجى تفعيل صلاحية الوصول للموقع لتحديد عنوانك تلقائياً وبدقة."
        );
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = currentLocation.coords;
      setCoords({ latitude, longitude });

      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      if (reverseGeocode && reverseGeocode.length > 0) {
        const place = reverseGeocode[0];

        if (place.region) setGovernorate(place.region);
        if (place.city || place.subregion || place.district) {
          setCity(place.city || place.subregion || place.district || "");
        }

        const streetDetails = [place.street, place.name, place.district]
          .filter(Boolean)
          .join("، ");
        if (streetDetails) setAddress(streetDetails);
      }
    } catch (error) {
      console.log("GPS Location Error:", error);
      showAlert(
        "تنبيه",
        "تعذر جلب موقعك الحالي تلقائياً، يمكنك إدخال البيانات يدوياً."
      );
    } finally {
      setLocating(false);
    }
  };

  const isValid =
    phone.trim().length >= 10 &&
    governorate.trim().length > 0 &&
    city.trim().length > 0 &&
    address.trim().length > 0;

const handleContinue = async () => {
  if (!isValid) return;
//  console.log("🔑 Current Access Token:", token);
  console.log("👤 updateUserProfile exists?:", !!updateUserProfile);

  const cleanPhoneDigits = phone.trim().replace(/^0+/, "");
  const formattedPhone = `+20${cleanPhoneDigits}`;

  const serverPayload = {
    phone: formattedPhone,
    governorate: governorate.trim(),
    city: city.trim(),
    address: address.trim(),
  };

  setSaving(true);
  try {
    // إرسال الطلب مباشرة عبر axiosInstance المجهز بالتوكن
    const res = await axiosInstance.patch("/users/me", serverPayload);
    console.log("Update Profile Success:", res.data);

    if (updateProfileLocal) {
      updateProfileLocal({
        ...serverPayload,
        onboardingStep: "verification",
      });
    }

    navigation.replace("Verification");
  } catch (error) {
    console.log("FULL ERROR RESPONSE:", JSON.stringify(error?.response?.data, null, 2));
    const message =
      error?.response?.data?.message ||
      error?.message ||
      "تعذر حفظ بيانات العنوان ورقم الهاتف";

    showAlert("خطأ", message);
  } finally {
    setSaving(false);
  }
};
  const getInputStyle = (fieldName) => [
    styles.input,
    focusedField === fieldName && styles.inputFocused,
  ];

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* زر الرجوع */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-forward" size={22} color="#1F1A1B" />
          </TouchableOpacity>

          <Text style={styles.title}>رقم الهاتف والعنوان</Text>
          <Text style={styles.subtitle}>
            نحتاج رقم هاتفك وعنوانك للربط مع العملاء والطلبات المتاحة في منطقتك
          </Text>

          {/* رقم الهاتف */}
          <Text style={styles.label}>رقم الهاتف</Text>
          <View style={styles.phoneRow}>
            <View style={styles.countryCode}>
              <Text style={styles.countryCodeText}>20+</Text>
            </View>
            <TextInput
              style={[
                styles.phoneInput,
                focusedField === "phone" && styles.inputFocused,
              ]}
              value={phone}
              onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, ""))}
              onFocus={() => setFocusedField("phone")}
              onBlur={() => setFocusedField(null)}
              placeholder="01xxxxxxxxx"
              placeholderTextColor="#A89F97"
              keyboardType="phone-pad"
              maxLength={11}
              textAlign="right"
            />
          </View>

          {/* العنوان وتحديد الموقع */}
          <View style={styles.addressHeaderRow}>
            <Text style={styles.sectionTitle}>بيانات العنوان</Text>
            <Text style={styles.subtitleSmall}>
              حدد عنوانك بدقة لتظهر لك طلبات العملاء الأقرب إليك
            </Text>
          </View>

          {/* زر التحديد التلقائي بالـ GPS */}
          <TouchableOpacity
            style={styles.autoLocationBtn}
            onPress={handleGetCurrentLocation}
            disabled={locating}
            activeOpacity={0.8}
          >
            {locating ? (
              <ActivityIndicator size="small" color="#7C313D" />
            ) : (
              <>
                <Ionicons name="navigate-circle" size={20} color="#7C313D" />
                <Text style={styles.autoLocationText}>
                  {coords ? "تم تحديد موقعك بالـ GPS بنجاح ✓" : "تحديد موقعي الحالي تلقائياً"}
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* المحافظة */}
          <View style={styles.dropdownWrap}>
            <Dropdown
              label="المحافظة"
              value={governorate}
              data={governorates}
              placeholder="اختر المحافظة"
              onSelect={(selectedGov) => setGovernorate(selectedGov)}
            />
          </View>

          {/* المدينة */}
          <Text style={styles.label}>المدينة / المركز</Text>
          <TextInput
            style={getInputStyle("city")}
            value={city}
            onChangeText={setCity}
            onFocus={() => setFocusedField("city")}
            onBlur={() => setFocusedField(null)}
            placeholder="مثال: المعادي / الشيخ زايد / المنصورة"
            placeholderTextColor="#A89F97"
            textAlign="right"
          />

          {/* العنوان بالتفصيل */}
          <Text style={styles.label}>العنوان بالتفصيل</Text>
          <TextInput
            style={[getInputStyle("address"), styles.inputMultiline]}
            value={address}
            onChangeText={setAddress}
            onFocus={() => setFocusedField("address")}
            onBlur={() => setFocusedField(null)}
            placeholder="اسم الشارع، رقم المبنى، الحي"
            placeholderTextColor="#A89F97"
            textAlign="right"
            multiline
          />

          {/* زر المتابعة */}
          <TouchableOpacity
            style={[
              styles.continueButton,
              (!isValid || saving) && styles.continueButtonDisabled,
            ]}
            onPress={handleContinue}
            disabled={!isValid || saving}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.continueButtonText}>متابعة</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF9F7", // أوف وايت عاجي
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: Platform.OS === "android" ? 36 : 14,
    paddingBottom: 40,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECE5DE",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
    alignSelf: "flex-end",
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1F1A1B",
    textAlign: "right",
  },
  subtitle: {
    fontSize: 13.5,
    color: "#6B6264",
    textAlign: "right",
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 21,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F1A1B",
    textAlign: "right",
  },
  subtitleSmall: {
    fontSize: 12.5,
    color: "#6B6264",
    textAlign: "right",
    marginTop: 4,
    marginBottom: 12,
  },
  addressHeaderRow: {
    marginTop: 8,
  },
  autoLocationBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FAF7F4",
    borderWidth: 1.2,
    borderColor: "#DFCEB4",
    borderRadius: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  autoLocationText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#7C313D",
  },
  phoneRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  },
  countryCode: {
    backgroundColor: "#FAF7F4",
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    borderRadius: 14,
    height: 50,
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  countryCodeText: {
    fontSize: 14.5,
    color: "#1F1A1B",
    fontWeight: "700",
  },
  phoneInput: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    paddingHorizontal: 14,
    height: 50,
    fontSize: 14.5,
    color: "#1F1A1B",
    outlineWidth: 0,
  },
  label: {
    fontSize: 13,
    color: "#1F1A1B",
    textAlign: "right",
    marginBottom: 6,
    marginTop: 4,
    fontWeight: "700",
  },
  dropdownWrap: {
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: "#ECE5DE",
    paddingHorizontal: 14,
    height: 50,
    fontSize: 14,
    color: "#1F1A1B",
    marginBottom: 12,
    outlineWidth: 0,
  },
  inputMultiline: {
    minHeight: 80,
    height: "auto",
    paddingVertical: 12,
    textAlignVertical: "top",
    marginBottom: 24,
  },
  inputFocused: {
    borderColor: "#7C313D",
    backgroundColor: "#FAF7F4",
  },
  continueButton: {
    backgroundColor: "#7C313D", // البورجندي الملكي
    borderRadius: 16,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  continueButtonDisabled: {
    opacity: 0.6,
  },
  continueButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15.5,
  },
});