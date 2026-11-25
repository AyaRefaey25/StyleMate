import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import MapView, { Marker } from "react-native-maps";

// تحويل أي قيمة (string / number / null) لرقم صالح أو null
const toNum = (v) => {
  const n = typeof v === "string" ? parseFloat(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

// حساب المسافة بالكيلومتر (Haversine)
function getDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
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
  const params = route?.params || {};
  const meetingAddress = params.meetingAddress || "عنوان غير محدد";
  const partnerName = params.partnerName || "المرافق";

  // إحداثيات الوجهة بعد التنظيف
  const destLat = toNum(params.destLat);
  const destLng = toNum(params.destLng);
  const hasDest = destLat !== null && destLng !== null;

  const mapRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [loadingLoc, setLoadingLoc] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === "granted") {
          const loc = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (mounted) {
            setUserLocation({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            });
          }
        }
      } catch (err) {
        console.log("Loc fetch notice:", err?.message);
      } finally {
        if (mounted) setLoadingLoc(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // لما موقع المستخدم يوصل، نضبط الكاميرا لتشمل النقطتين
  useEffect(() => {
    if (!hasDest || !userLocation || !mapReady) return;
    mapRef.current?.fitToCoordinates(
      [{ latitude: destLat, longitude: destLng }, userLocation],
      {
        edgePadding: { top: 80, right: 60, bottom: 320, left: 60 },
        animated: true,
      }
    );
  }, [userLocation, mapReady, hasDest, destLat, destLng]);

  const distanceKm =
    hasDest && userLocation
      ? getDistanceKm(userLocation.latitude, userLocation.longitude, destLat, destLng)
      : null;

  // تقدير وقت القيادة (40 كم/س في المدينة)
  const estMinutes = distanceKm
    ? Math.max(5, Math.round((distanceKm / 40) * 60))
    : null;

  const handleOpenGoogleMaps = () => {
    const webUrl = hasDest
      ? `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(meetingAddress)}`;

    const nativeUrl = hasDest
      ? Platform.select({
          ios: `maps://app?daddr=${destLat},${destLng}`,
          android: `google.navigation:q=${destLat},${destLng}`,
        })
      : null;

    const openWeb = () => Linking.openURL(webUrl).catch(() => {});

    if (nativeUrl) {
      Linking.openURL(nativeUrl).catch(openWeb);
    } else {
      openWeb();
    }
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

      {/* Map */}
      <View style={styles.mapContainer}>
        {hasDest ? (
          <MapView
            ref={mapRef}
            style={styles.map}
            onMapReady={() => setMapReady(true)}
            initialRegion={{
              latitude: destLat,
              longitude: destLng,
              latitudeDelta: 0.02,
              longitudeDelta: 0.02,
            }}
          >
            <Marker
              coordinate={{ latitude: destLat, longitude: destLng }}
              title="مكان المقابلة"
              description={meetingAddress}
              pinColor="#A82D60"
            />
            {userLocation ? (
              <Marker
                coordinate={userLocation}
                title="موقعك الحالي"
                pinColor="#2563EB"
              />
            ) : null}
          </MapView>
        ) : (
          <View style={styles.fallbackBox}>
            <Ionicons name="map-outline" size={60} color="#A82D60" />
            <Text style={styles.fallbackTitle}>خريطة مكان الالتقاء</Text>
            <Text style={styles.fallbackAddress}>{meetingAddress}</Text>
            <Text style={styles.fallbackNote}>
              لم يتم تحديد إحداثيات دقيقة لهذا المكان
            </Text>
          </View>
        )}
      </View>

      {/* Bottom Card */}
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
    paddingTop: 14,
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
  fallbackBox: {
    flex: 1,
    backgroundColor: "#FDF2F8",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  fallbackTitle: { fontSize: 18, fontWeight: "800", color: "#2A1820", marginTop: 12 },
  fallbackAddress: { fontSize: 13, color: "#6B5964", marginTop: 6, textAlign: "center" },
  fallbackNote: { fontSize: 11.5, color: "#8E7D87", marginTop: 10, textAlign: "center" },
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