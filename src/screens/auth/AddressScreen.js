import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../context/useAuth";
import { getGovernorates, getCitiesByGovernorate } from "../../api/locations";
import BackButton from "../../components/shared/BackButton";
import { AppColors } from "../../styles/colors";

export default function PhoneNumberScreen({ navigation }) {
  const { user, updateProfileLocal } = useAuth();
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("Egypt");
  const [governorate, setGovernorate] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [governorates, setGovernorates] = useState([]);
  const [cities, setCities] = useState([]);
  const [loadingLocation, setLoadingLocation] = useState(false);

  useEffect(() => {
    const loadGovernorates = async () => {
      try {
        setLoadingLocation(true);
        const response = await getGovernorates();
        const list = response?.data || response?.governorates || response || [];
        setGovernorates(Array.isArray(list) ? list : []);
      } catch (error) {
        console.log("Governorates load error:", error?.response?.data || error.message);
      } finally {
        setLoadingLocation(false);
      }
    };

    loadGovernorates();
  }, []);

  useEffect(() => {
    const loadCities = async () => {
      if (!governorate) {
        setCities([]);
        setCity("");
        return;
      }

      try {
        const response = await getCitiesByGovernorate(governorate);
        const list = response?.data || response?.cities || response || [];
        setCities(Array.isArray(list) ? list : []);
        setCity("");
      } catch (error) {
        console.log("Cities load error:", error?.response?.data || error.message);
        setCities([]);
      }
    };

    loadCities();
  }, [governorate]);

  const isValid =
    phone.trim().length >= 11 &&
    governorate.trim().length > 0 &&
    city.trim().length > 0 &&
    address.trim().length > 0;

  const handleContinue = () => {
    if (!isValid) return;

    updateProfileLocal({
      phone: `+20${phone}`,
      country,
      governorate,
      city,
      area: address,
      onboardingComplete: true,
    });

    if (user?.role === "companion") {
      navigation.replace("Verification");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackButton style={styles.backButton} />

          <Text style={styles.title}>رقم الموبايل</Text>
          <Text style={styles.subtitle}>
            محتاجين رقم موبايلك عشان نقدر نوصلك بالعملاء
          </Text>

          <View style={styles.phoneRow}>
            <View style={styles.countryCode}>
              <Text style={styles.countryCodeText}>+20</Text>
            </View>
            <TextInput
              style={styles.phoneInput}
              value={phone}
              onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, ""))}
              placeholder="01xxxxxxxxx"
              placeholderTextColor="#aaa"
              keyboardType="phone-pad"
              maxLength={11}
              textAlign="right"
              autoFocus
            />
          </View>

          <Text style={styles.title}>العنوان</Text>
          <Text style={styles.subtitle}>
            محتاجين عنوانك عشان نقدر نوصلك بالعملاء القريبين منك
          </Text>

          <Text style={styles.label}>الدولة</Text>
          <TextInput
            style={styles.input}
            value={country}
            onChangeText={setCountry}
            placeholder="مصر"
            placeholderTextColor="#aaa"
            textAlign="right"
          />

          <Text style={styles.label}>المحافظة</Text>
          <TextInput
            style={styles.input}
            value={governorate}
            onChangeText={setGovernorate}
            placeholder={loadingLocation ? "جاري تحميل المحافظات..." : "اختر المحافظة"}
            placeholderTextColor="#aaa"
            textAlign="right"
            editable={!loadingLocation}
          />
          {governorate && cities.length > 0 && (
            <View style={styles.suggestionsBox}>
              {cities.slice(0, 6).map((item) => (
                <TouchableOpacity
                  key={item}
                  style={styles.suggestionItem}
                  onPress={() => setCity(item)}
                >
                  <Text style={styles.suggestionText}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <Text style={styles.label}>المدينة</Text>
          <TextInput
            style={styles.input}
            value={city}
            onChangeText={setCity}
            placeholder={governorate ? "اختر المدينة" : "اختر المحافظة أولاً"}
            placeholderTextColor="#aaa"
            textAlign="right"
            editable={Boolean(governorate)}
          />

          <Text style={styles.label}>العنوان بالتفصيل</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={address}
            onChangeText={setAddress}
            placeholder="اسم الشارع، رقم المبنى، الحي"
            placeholderTextColor="#aaa"
            textAlign="right"
            multiline
          />
        </ScrollView>

        <TouchableOpacity
          style={[
            styles.continueButton,
            !isValid && styles.continueButtonDisabled,
          ]}
          onPress={handleContinue}
          disabled={!isValid}
        >
          <Text style={styles.continueButtonText}>متابعة</Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.backgroundLavender },
  content: { padding: 24, flex: 1 },
  backButton: { marginBottom: 20 },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#222",
    textAlign: "right",
  },
  subtitle: {
    fontSize: 14,
    color: "#777",
    textAlign: "right",
    marginTop: 8,
    marginBottom: 30,
    lineHeight: 20,
  },
  phoneRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  countryCode: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginLeft: 10,
  },
  countryCodeText: { fontSize: 15, color: "#222", fontWeight: "600" },
  phoneInput: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: "#222",
  },
  label: {
    fontSize: 13,
    color: "#999",
    textAlign: "right",
    marginBottom: 6,
    marginTop: 18,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: "#222",
  },
  inputMultiline: {
    minHeight: 70,
    textAlignVertical: "top",
  },
  suggestionsBox: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
    marginTop: 8,
    overflow: "hidden",
  },
  suggestionItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.borderMauve,
  },
  suggestionText: {
    fontSize: 14,
    color: "#333",
    textAlign: "right",
  },
  continueButton: {
    backgroundColor: "#F8A9C4",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginHorizontal: 24,
    marginBottom: 20,
  },
  continueButtonDisabled: { opacity: 0.4 },
  continueButtonText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
});