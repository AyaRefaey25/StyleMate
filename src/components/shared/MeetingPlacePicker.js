import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { AppColors } from "../../styles/colors";

const PRIMARY = AppColors.primaryDeep;
const MAPS_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
const CAIRO = { latitude: 30.0444, longitude: 31.2357 };

const formatPlace = (place) => {
  if (!place) return "";
  const parts = [place.name, place.street, place.district, place.city, place.region]
    .map((p) => (p ? String(p).trim() : ""))
    .filter(Boolean);
  return parts.filter((p, i) => parts.indexOf(p) === i).slice(0, 3).join("، ");
};

const regionFor = (lat, lng, delta = 0.01) => ({
  latitude: lat,
  longitude: lng,
  latitudeDelta: delta,
  longitudeDelta: delta,
});

export default function MeetingPlacePicker({ visible, onClose, onConfirm, initial }) {
  const mapRef = useRef(null);
  const searchTimer = useRef(null);
  const seq = useRef(0);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState(null); // { lat, lng, name, address }
  const [resolving, setResolving] = useState(false);
  const [locGranted, setLocGranted] = useState(false);
  const [initialRegion, setInitialRegion] = useState(
    regionFor(CAIRO.latitude, CAIRO.longitude, 0.08)
  );

  const moveTo = useCallback((lat, lng, delta = 0.008) => {
    mapRef.current?.animateToRegion(regionFor(lat, lng, delta), 450);
  }, []);

  const reverse = useCallback(async (lat, lng) => {
    try {
      const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      return { name: place?.name || "", address: formatPlace(place) };
    } catch {
      return { name: "", address: "" };
    }
  }, []);

  // كل ما الشاشة تتفتح: نطلب الصلاحية الأول، وبعدها بس نفعّل "موقعي"
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;

    setQuery("");
    setResults([]);

    const iLat = Number(initial?.lat);
    const iLng = Number(initial?.lng);
    const hasInitial = Number.isFinite(iLat) && Number.isFinite(iLng) && iLat && iLng;

    if (hasInitial) {
      setSelected({ ...initial, lat: iLat, lng: iLng });
      setInitialRegion(regionFor(iLat, iLng, 0.01));
    } else {
      setSelected(null);
    }

    (async () => {
      try {
        let perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== "granted") {
          perm = await Location.requestForegroundPermissionsAsync();
        }
        if (cancelled) return;

        const granted = perm.status === "granted";
        setLocGranted(granted);

        if (granted && !hasInitial) {
          const last = await Location.getLastKnownPositionAsync();
          if (!cancelled && last?.coords) {
            setInitialRegion(
              regionFor(last.coords.latitude, last.coords.longitude, 0.04)
            );
          }
        }
      } catch {
        if (!cancelled) setLocGranted(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [visible, initial]);

  const selectPoint = useCallback(
    async (lat, lng, knownName = "") => {
      setSelected({ lat, lng, name: knownName, address: "" });
      setResolving(true);
      const info = await reverse(lat, lng);
      setSelected((cur) =>
        cur && cur.lat === lat && cur.lng === lng
          ? { ...cur, name: knownName || info.name, address: info.address }
          : cur
      );
      setResolving(false);
    },
    [reverse]
  );

  const handleMapPress = (e) => {
    Keyboard.dismiss();
    setResults([]);
    const { latitude, longitude } = e.nativeEvent.coordinate;
    selectPoint(latitude, longitude);
  };

  // الضغط على مكان معروف في الخريطة (مول، معرض...)
  const handlePoiClick = (e) => {
    Keyboard.dismiss();
    const { coordinate, name } = e.nativeEvent;
    selectPoint(coordinate.latitude, coordinate.longitude, name || "");
    moveTo(coordinate.latitude, coordinate.longitude, 0.006);
  };

  const goToMyLocation = async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") return;
      setLocGranted(true);
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = pos.coords;
      moveTo(latitude, longitude);
      selectPoint(latitude, longitude);
    } catch (err) {
      console.log("My location error:", err?.message);
    }
  };

  /* ------------------------------- البحث ------------------------------- */
  const runSearch = useCallback(async (text) => {
    const mySeq = ++seq.current;
    setSearching(true);
    try {
      let list = [];
      if (MAPS_KEY) {
        const url =
          "https://maps.googleapis.com/maps/api/place/autocomplete/json" +
          `?input=${encodeURIComponent(text)}&language=ar&components=country:eg&key=${MAPS_KEY}`;
        const json = await (await fetch(url)).json();
        list = (json.predictions || []).slice(0, 6).map((p) => ({
          key: p.place_id,
          placeId: p.place_id,
          title: p.structured_formatting?.main_text || p.description,
          subtitle: p.structured_formatting?.secondary_text || "",
        }));
      }

      // لو جوجل ماطلعش نتايج (مفتاح مقيّد مثلاً) نستخدم البحث الاحتياطي
      if (list.length === 0) {
        const found = await Location.geocodeAsync(`${text}، مصر`);
        list = found.slice(0, 4).map((r, i) => ({
          key: `geo-${i}`,
          title: text,
          subtitle: "نتيجة البحث",
          lat: r.latitude,
          lng: r.longitude,
        }));
      }
      if (mySeq === seq.current) setResults(list);
    } catch (err) {
      console.log("Place search failed:", err?.message);
      if (mySeq === seq.current) setResults([]);
    } finally {
      if (mySeq === seq.current) setSearching(false);
    }
  }, []);

  const handleQueryChange = (text) => {
    setQuery(text);
    clearTimeout(searchTimer.current);
    if (text.trim().length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    searchTimer.current = setTimeout(() => runSearch(text.trim()), 450);
  };

  const pickResult = async (item) => {
    Keyboard.dismiss();
    setResults([]);
    setQuery(item.title);
    try {
      if (item.placeId && MAPS_KEY) {
        const url =
          "https://maps.googleapis.com/maps/api/place/details/json" +
          `?place_id=${item.placeId}&fields=name,geometry,formatted_address&language=ar&key=${MAPS_KEY}`;
        const json = await (await fetch(url)).json();
        const r = json.result;
        const lat = r?.geometry?.location?.lat;
        const lng = r?.geometry?.location?.lng;
        if (lat && lng) {
          setSelected({
            lat,
            lng,
            name: r.name || item.title,
            address: r.formatted_address || "",
          });
          moveTo(lat, lng);
        }
      } else if (item.lat && item.lng) {
        moveTo(item.lat, item.lng);
        selectPoint(item.lat, item.lng, item.title);
      }
    } catch (err) {
      console.log("Place details failed:", err?.message);
    }
  };

  const handleConfirm = () => {
    if (!selected) return;
    onConfirm({
      lat: selected.lat,
      lng: selected.lng,
      name: selected.name || "",
      address: selected.address || "",
    });
  };

  const headline = selected?.name || selected?.address || "موقع محدد على الخريطة";
  const subline = selected?.name && selected?.address ? selected.address : "";

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.flex}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
          initialRegion={initialRegion}
          onPress={handleMapPress}
          onPoiClick={handlePoiClick}
          showsUserLocation={locGranted}
          showsMyLocationButton={false}
          toolbarEnabled={false}
        >
          {selected ? (
            <Marker
              coordinate={{ latitude: selected.lat, longitude: selected.lng }}
              pinColor={PRIMARY}
            />
          ) : null}
        </MapView>

        {/* فوق: إغلاق + بحث */}
        <SafeAreaView edges={["top"]} style={styles.topWrap} pointerEvents="box-none">
          <View style={styles.topRow}>
            <TouchableOpacity style={styles.roundBtn} onPress={onClose} activeOpacity={0.8}>
              <Ionicons name="close" size={22} color={AppColors.text} />
            </TouchableOpacity>

            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={19} color={PRIMARY} />
              <TextInput
                value={query}
                onChangeText={handleQueryChange}
                placeholder="ابحث عن مول أو معرض أو عنوان..."
                placeholderTextColor={AppColors.textSubtle}
                style={styles.searchInput}
                textAlign="right"
                returnKeyType="search"
              />
              {searching ? <ActivityIndicator size="small" color={PRIMARY} /> : null}
            </View>
          </View>

          {results.length > 0 && (
            <View style={styles.resultsCard}>
              <FlatList
                data={results}
                keyExtractor={(i) => i.key}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.resultRow}
                    onPress={() => pickResult(item)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.resultText}>
                      <Text style={styles.resultTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      {item.subtitle ? (
                        <Text style={styles.resultSub} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      ) : null}
                    </View>
                    <Ionicons name="location-outline" size={18} color={PRIMARY} />
                  </TouchableOpacity>
                )}
              />
            </View>
          )}
        </SafeAreaView>

        {/* موقعي */}
        <TouchableOpacity
          style={[styles.roundBtn, styles.myLocBtn]}
          onPress={goToMyLocation}
          activeOpacity={0.8}
        >
          <Ionicons name="locate" size={21} color={PRIMARY} />
        </TouchableOpacity>

        {/* الشيت السفلي */}
        <SafeAreaView edges={["bottom"]} style={styles.bottomWrap} pointerEvents="box-none">
          <View style={styles.sheet}>
            {selected ? (
              <>
                <View style={styles.sheetInfo}>
                  <View style={styles.sheetIcon}>
                    <Ionicons name="location" size={20} color={PRIMARY} />
                  </View>
                  <View style={styles.sheetTextWrap}>
                    <Text style={styles.sheetTitle} numberOfLines={2}>
                      {headline}
                    </Text>
                    {subline ? (
                      <Text style={styles.sheetSub} numberOfLines={2}>
                        {subline}
                      </Text>
                    ) : null}
                    {resolving ? <Text style={styles.sheetSub}>جارٍ تحديد العنوان...</Text> : null}
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.confirmBtn}
                  onPress={handleConfirm}
                  activeOpacity={0.88}
                >
                  <Text style={styles.confirmText}>تأكيد مكان اللقاء</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.hintRow}>
                <Ionicons name="hand-left-outline" size={20} color={PRIMARY} />
                <Text style={styles.hintText}>
                  ابحث بالاسم، أو اضغط على أي مكان في الخريطة لتحديد مكان اللقاء
                </Text>
              </View>
            )}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: AppColors.cream },
  topWrap: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  topRow: { flexDirection: "row-reverse", alignItems: "center", gap: 10, marginTop: 8 },
  roundBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: AppColors.white,
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 23,
    backgroundColor: AppColors.white,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: AppColors.text },
  resultsCard: {
    marginTop: 8,
    maxHeight: 280,
    backgroundColor: AppColors.white,
    borderRadius: 20,
    paddingVertical: 4,
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  resultRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  resultText: { flex: 1, alignItems: "flex-end" },
  resultTitle: { fontSize: 13.5, fontWeight: "800", color: AppColors.text, textAlign: "right" },
  resultSub: { fontSize: 11.5, color: AppColors.textMuted, marginTop: 2, textAlign: "right" },
  myLocBtn: { position: "absolute", left: 14, bottom: 190 },
  bottomWrap: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 14 },
  sheet: {
    backgroundColor: AppColors.white,
    borderRadius: 28,
    padding: 18,
    marginBottom: 10,
    elevation: 8,
    shadowColor: AppColors.textPlum,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
  },
  sheetInfo: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  sheetIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: AppColors.beige,
    justifyContent: "center",
    alignItems: "center",
  },
  sheetTextWrap: { flex: 1, alignItems: "flex-end" },
  sheetTitle: { fontSize: 15, fontWeight: "800", color: AppColors.text, textAlign: "right" },
  sheetSub: { fontSize: 12, color: AppColors.textMuted, marginTop: 3, textAlign: "right", lineHeight: 18 },
  confirmBtn: {
    height: 52,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 14,
  },
  confirmText: { color: AppColors.white, fontSize: 14.5, fontWeight: "800" },
  hintRow: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
  hintText: {
    flex: 1,
    fontSize: 12.5,
    color: AppColors.textMuted,
    textAlign: "right",
    lineHeight: 19,
    fontWeight: "600",
  },
});