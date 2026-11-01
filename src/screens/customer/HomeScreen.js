import React, { useState, useContext, useCallback } from "react";
import {
  View,
  ScrollView,
  StyleSheet,
  FlatList,
  Text,
  ImageBackground,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";

import Header from "../../components/Header";
import SearchBar from "../../components/SearchBar";
import HorizontalHelperCard from "../../components/HorizontalHelperCard";
import { AuthContext } from "../../context/AuthContext";
import { useUserLocation } from "../../hooks/useUserLocation";
import { getNearbyStylists, searchStylists } from "../../api/stylists";

const extractStylistList = (response) => {
  let payload = response?.data ?? response;

  for (let depth = 0; depth < 4 && payload && !Array.isArray(payload); depth += 1) {
    const list = payload.stylists || payload.items || payload.results;
    if (Array.isArray(list)) return list;
    payload = payload.data;
  }

  return Array.isArray(payload) ? payload : [];
};

export default function HomeScreen({ navigation }) {
  const { user, isGuest } = useContext(AuthContext);
  const [searchQuery, setSearchQuery] = useState("");
  const [favorites, setFavorites] = useState(new Set());
  const [stylists, setStylists] = useState([]);
  const [loadingStylists, setLoadingStylists] = useState(true);

  // إحداثيات العميل الحالية
  const { location } = useUserLocation();

  const handlePostRequest = () => navigation.navigate("PostRequest");
  const handleMenuPress = () => navigation.toggleDrawer?.();
  const handleNotificationPress = () => navigation.navigate("Notifications");
  const handleLocationPress = () => navigation.navigate("ExploreScreen");
  const handleChatWithAI = () => navigation.navigate("AIChatScreen");

  const handleFavoritePress = (helperId, isFav) => {
    const newFav = new Set(favorites);
    if (isFav) newFav.add(helperId);
    else newFav.delete(helperId);
    setFavorites(newFav);
  };

  const handleHelperPress = (helper) => {
    navigation.navigate("HelperProfile", { helper, id: helper.id || helper._id });
  };

  // جلب المرافقين الأقرب للعميل
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const fetchStylistsData = async () => {
        setLoadingStylists(true);
        try {
          let dataList = [];
          if (location?.lat && location?.lng) {
            const res = await getNearbyStylists(location.lat, location.lng);
            dataList = extractStylistList(res);
          }

          if (!dataList || dataList.length === 0) {
            const rawCity = user?.governorate || user?.city || "";
            const cityQuery = typeof rawCity === "string" ? rawCity : "";
            const generalRes = await searchStylists({ city: cityQuery });
            dataList = extractStylistList(generalRes);
          }

          const sanitizedStylists = dataList.map((item) => {
            let cleanLoc = "مصر";
            if (typeof item.location === "string") {
              cleanLoc = item.location;
            } else if (typeof item.city === "string") {
              cleanLoc = item.city;
            } else if (typeof item.governorate === "string") {
              cleanLoc = item.governorate;
            }
            return { ...item, location: cleanLoc };
          });

          if (active) setStylists(sanitizedStylists);
        } catch (error) {
          console.log("خطأ في جلب المرافقين القريبين:", error?.response?.data || error.message);
        } finally {
          if (active) setLoadingStylists(false);
        }
      };

      fetchStylistsData();
      return () => {
        active = false;
      };
    }, [location, user])
  );

  const displayName =
    user?.name || user?.email?.split("@")[0] || (isGuest ? "ضيفنا العزيز" : "عميل مرافق");

  const getUserLocationString = () => {
    if (typeof user?.governorate === "string" && user.governorate.trim()) {
      return user.governorate;
    }
    if (typeof user?.city === "string" && user.city.trim()) {
      return user.city;
    }
    if (typeof user?.area === "string" && user.area.trim()) {
      return user.area;
    }
    if (location && typeof location === "object" && location.lat) {
      return "موقعك الحالي";
    }
    return "القاهرة، مصر";
  };

  const userLocation = getUserLocationString();

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* HEADER SECTION */}
      <View style={styles.Header}>
        <Header
          userName={displayName}
          location={userLocation}
          onMenuPress={handleMenuPress}
          onNotificationPress={handleNotificationPress}
          onLocationPress={handleLocationPress}
        />

        {/* SEARCH BAR */}
        <SearchBar
          placeholder="ابحث عن مظهر، ستايلست، أو مناسبة..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={() => navigation.navigate("ExploreMain", { query: searchQuery })}
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        {/* HERO BANNER - AI STYLIST */}
        <ImageBackground
          source={{
            uri: "https://plus.unsplash.com/premium_photo-1664202526559-e21e9c0fb46a?w=600&auto=format&fit=crop&q=60",
          }}
          style={styles.hero}
          imageStyle={{ borderRadius: 22 }}
        >
          <View style={styles.overlay} />
          <View style={styles.heroContent}>
            <Text style={styles.subtitle}>
              احصل على نصائح فورية لتنسيق إطلالتك ومناسباتك القادمة
            </Text>
            <TouchableOpacity style={styles.buttonAI} activeOpacity={0.85} onPress={handleChatWithAI}>
              <Text style={styles.buttonAIText}>المساعد الذكي ✨</Text>
            </TouchableOpacity>
          </View>
        </ImageBackground>

        {/* POPULAR & NEARBY STYLISTS */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <TouchableOpacity onPress={() => navigation.navigate("ExploreMain")} activeOpacity={0.7}>
              <Text style={styles.seeAllText}>عرض الكل</Text>
            </TouchableOpacity>
            <Text style={styles.sectionTitle}>
              {location ? "مرافقون متاحون بالقرب منك" : "أبرز المرافقين المعتمدين"}
            </Text>
          </View>

          {loadingStylists ? (
            <ActivityIndicator color="#7C313D" style={{ marginVertical: 24 }} />
          ) : stylists.length === 0 ? (
            <Text style={styles.emptyNotice}>لا يوجد مرافقون متاحون في منطقتك حالياً</Text>
          ) : (
            <FlatList
              horizontal
              inverted
              data={stylists}
              keyExtractor={(item) => String(item.id || item._id)}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 4, paddingVertical: 4 }}
              renderItem={({ item }) => (
                <HorizontalHelperCard
                  helper={item}
                  onPress={() => handleHelperPress(item)}
                  onFavoritePress={handleFavoritePress}
                  isFavorite={favorites.has(item.id || item._id)}
                />
              )}
            />
          )}
        </View>

        {/* CTA POST REQUEST */}
        <ImageBackground
          source={{
            uri: "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=600&auto=format&fit=crop&q=60",
          }}
          style={styles.hero}
          imageStyle={{ borderRadius: 22 }}
        >
          <View style={styles.overlay} />
          <View style={styles.heroContent}>
            <Text style={styles.subtitle}>
              انشر طلبك الآن واستقبل عروض أسعار من أمهر المنسقين مجاناً!
            </Text>
            <TouchableOpacity style={styles.buttoncta} activeOpacity={0.85} onPress={handlePostRequest}>
              <Text style={styles.buttonCtaText}>انشر طلب مرافقة جديد</Text>
            </TouchableOpacity>
          </View>
        </ImageBackground>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FBF9F7", // أوف وايت عاجي هادئ
  },
  Header: {
backgroundColor: "rgba(255, 255, 255, 0.92)", // للكروت وشريط البحث
borderColor: "#EAD7DC",                        // إطار بورجندي ناعم جداً    width: "100%",
    paddingVertical: 20,
    paddingHorizontal: 18,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    elevation: 4,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  hero: {
    height: 185,
    marginHorizontal: 16,
    marginTop: 18,
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(31, 26, 27, 0.45)", // داكن خفيف يحفظ تباين الخطوط البيضاء
  },
  heroContent: {
    padding: 20,
    alignItems: "flex-end",
  },
  subtitle: {
    color: "#FFFFFF",
    marginTop: 4,
    marginBottom: 14,
    textAlign: "right",
    fontSize: 13.5,
    fontWeight: "700",
    lineHeight: 20,
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  buttonAI: {
    backgroundColor: "#E8DCC4", // بيج كريمي دافئ (Accent)
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 18,
  },
  buttonAIText: {
    color: "#1F1A1B", // رمادي فحمي داكن
    fontWeight: "800",
    fontSize: 12.5,
  },
  buttoncta: {
    backgroundColor: "#7C313D", // بورجندي صريح
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  buttonCtaText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 12.5,
  },
  section: {
    marginTop: 22,
    paddingHorizontal: 16,
  },
  sectionHeaderRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1F1A1B", // نص رمادي فحمي متناغم
    textAlign: "right",
  },
  seeAllText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#7C313D", // رابط باللون البورجندي
  },
  emptyNotice: {
    textAlign: "center",
    color: "#6B6264",
    fontSize: 12.5,
    marginVertical: 20,
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#ECE5DE",
  },
});