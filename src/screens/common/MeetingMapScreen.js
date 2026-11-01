import React, { useState, useEffect } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Linking,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";

// استيراد الخرائط بأمان (تدعم الموبايل، وتعمل كـ Fallback أنيق على الويب)
let MapView, Marker;
if (Platform.OS !== "web") {
  const Maps = require("react-native-maps");
  MapView = Maps.default;
  Marker = Maps.Marker;
}

const { width, height } = Dimensions.get("window");

// دالة حساب المسافة بالكيلومتر (Haversine Formula)
function getDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371; // نصف قطر الأرض
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export default function MeetingMapScreen({ route, navigation }) {
  const {
    meetingAddress = "22 شارع 9، المعادي، القاهرة",
    destLat = 29.9599,
    destLng = 31.2595,
    partnerName = "المرافق",
  } = route?.params || {};

  const [userLocation, setUserLocation] = useState(null);
  const [loadingLoc, setLoadingLoc] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === "granted") {
          const loc = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          setUserLocation({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          });
        }
      } catch (err) {
        console.log("Loc fetch notice:", err.message);
      } finally {
        setLoadingLoc(false);
      }
    })();
  }, []);

  const distanceKm = userLocation
    ? getDistanceKm(
        userLocation.latitude,
        userLocation.longitude,
        destLat,
        destLng
      )
    : null;

  // تقدير وقت القيادة التقريبي (بمعدل 40 كم/س في المدينة)
  const estMinutes = distanceKm ? Math.max(5, Math.round((distanceKm / 40) * 60)) : null;

  const handleOpenGoogleMaps = () => {
    const url = Platform.select({
      ios: `maps://app?daddr=${destLat},${destLng}&q=${encodeURIComponent(meetingAddress)}`,
      android: `google.navigation:q=${destLat},${destLng}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}`,
    });
    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${destLat},${destLng}`);
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={22} color="#2A1820" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>نقطة الالتقاء والمسافة</Text>
        <View style={{ width: 22 }} />
      </View>

      {/* Map View */}
      <View style={styles.mapContainer}>
        {Platform.OS !== "web" && MapView ? (
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: (destLat + (userLocation?.latitude || destLat)) / 2,
              longitude: (destLng + (userLocation?.longitude || destLng)) / 2,
              latitudeDelta: Math.max(0.08, Math.abs(destLat - (userLocation?.latitude || destLat)) * 1.5),
              longitudeDelta: Math.max(0.08, Math.abs(destLng - (userLocation?.longitude || destLng)) * 1.5),
            }}
          >
            {/* دبوس نقطة المقابلة */}
            <Marker
              coordinate={{ latitude: destLat, longitude: destLng }}
              title="مكان المقابلة"
              description={meetingAddress}
              pinColor="#A82D60"
            />

            {/* دبوس موقع المستخدم */}
            {userLocation && (
              <Marker
                coordinate={userLocation}
                title="موقعك الحالي"
                pinColor="#2563EB"
              />
            )}
          </MapView>
        ) : (
          /* واجهة الويب أو البديلة */
          <View style={styles.webFallbackBox}>
            <Ionicons name="map-outline" size={60} color="#A82D60" />
            <Text style={styles.webFallbackTitle}>خريطة مكان الالتقاء</Text>
            <Text style={styles.webFallbackAddress}>{meetingAddress}</Text>
          </View>
        )}
      </View>

      {/* Bottom Floating Info Card */}
      <View style={styles.bottomCard}>
        <View style={styles.addressRow}>
          <View style={styles.iconCircle}>
            <Ionicons name="location" size={22} color="#A82D60" />
          </View>
          <View style={styles.addressInfo}>
            <Text style={styles.addressTitle}>نقطة المقابلة مع {partnerName}</Text>
            <Text style={styles.addressSub}>{meetingAddress}</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>المسافة التقديرية</Text>
            <Text style={styles.statValue}>
              {loadingLoc ? "..." : distanceKm ? `${distanceKm} كم` : "غير محددة"}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>الوقت بالسيارة تقريباً</Text>
            <Text style={styles.statValue}>
              {loadingLoc ? "..." : estMinutes ? `${estMinutes} دقيقة` : "حسب المرور"}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.navigateBtn}
          activeOpacity={0.85}
          onPress={handleOpenGoogleMaps}
        >
          <Ionicons name="navigate" size={18} color="#fff" />
          <Text style={styles.navigateBtnText}>فتح خط السير في Google Maps 🗺️</Text>
        </TouchableOpacity>
      </View>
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
    paddingTop: Platform.OS === "android" ? 34 : 14,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE8ED",
    zIndex: 10,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: "#2A1820" },
  backBtn: { padding: 4 },
  mapContainer: { flex: 1 },
  map: { width: "100%", height: "100%" },
  webFallbackBox: {
    flex: 1,
    backgroundColor: "#FDF2F8",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  webFallbackTitle: { fontSize: 18, fontWeight: "800", color: "#2A1820", marginTop: 12 },
  webFallbackAddress: { fontSize: 13, color: "#6B5964", marginTop: 6, textAlign: "center" },
  bottomCard: {
    position: "absolute",
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: "#fff",
    borderRadius: 22,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 6,
    borderWidth: 1,
    borderColor: "#EFE8ED",
  },
  addressRow: { flexDirection: "row-reverse", alignItems: "center", gap: 12, marginBottom: 14 },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FDF2F8",
    justifyContent: "center",
    alignItems: "center",
  },
  addressInfo: { flex: 1, alignItems: "flex-end" },
  addressTitle: { fontSize: 14, fontWeight: "800", color: "#2A1820" },
  addressSub: { fontSize: 12, color: "#71717A", marginTop: 2, textAlign: "right" },
  statsRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "#FAF8FA",
    borderRadius: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  statBox: { alignItems: "center" },
  statLabel: { fontSize: 11, color: "#8E7D87", fontWeight: "600", marginBottom: 2 },
  statValue: { fontSize: 14, fontWeight: "800", color: "#A82D60" },
  statDivider: { width: 1, height: 24, backgroundColor: "#EAE0E6" },
  navigateBtn: {
    flexDirection: "row-reverse",
    backgroundColor: "#A82D60",
    borderRadius: 14,
    paddingVertical: 13,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  navigateBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
});