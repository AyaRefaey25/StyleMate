import React, { useState, useContext, useCallback, useRef } from "react";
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
import HorizontalHelperCard from "../../components/HorizontalHelperCard";
import { AuthContext } from "../../context/AuthContext";
import { useUserLocation } from "../../hooks/useUserLocation";
import { getNearbyStylists, searchStylists } from "../../api/stylists";
import { getRatingSummary } from "../../utils/reviewUtils";
import { AppColors } from "../../styles/colors";

// أقل مدة بين تحميلين لقايمة المرافقين لما اليوزر يرجع للرئيسية
const STYLISTS_REFETCH_MS = 30000;

const extractStylistList = (response) => {
  let payload = response?.data ?? response;

  for (let depth = 0; depth < 4 && payload && !Array.isArray(payload); depth += 1) {
    const list = payload.stylists || payload.items || payload.results;
    if (Array.isArray(list)) return list;
    payload = payload.data;
  }

  return Array.isArray(payload) ? payload : [];
};

// ترتيب المرافقين: الأعلى تقييماً الأول، ولو التقييم متساوي فالأكثر تقييمات
const sortByRating = (list) =>
  [...list].sort((a, b) => {
    const ra = getRatingSummary(a);
    const rb = getRatingSummary(b);
    return (rb.averageRating || 0) - (ra.averageRating || 0) || (rb.totalReviews || 0) - (ra.totalReviews || 0);
  });

export default function HomeScreen({ navigation }) {
  const { user, isGuest } = useContext(AuthContext);
  const [favorites, setFavorites] = useState(new Set());
  const [stylists, setStylists] = useState([]);
  const [loadingStylists, setLoadingStylists] = useState(true);
  // هل القايمة جاية من "القريبين مني" ولا القايمة العامة؟ (عشان نختار عنوان صح)
  const [isNearbyList, setIsNearbyList] = useState(false);

  // إحداثيات العميل الحالية
  const { location, loadingLocation } = useUserLocation();
  // قيم بسيطة بدل الـ objects، عشان الـ effect مايتعادش لما نفس البيانات ترجع في object جديد
  const lat = location?.lat;
  const lng = location?.lng;
  const rawCity = user?.governorate || user?.city || "";
  const cityQuery = typeof rawCity === "string" ? rawCity : "";
  // آخر تحميل: إمتى، وبأنهي موقع/مدينة (لو اتغيروا نحمّل على طول)
  const lastStylistsFetchRef = useRef({ at: 0, key: "" });

  const handlePostRequest = () => navigation.navigate("PostRequest");
  const handleMenuPress = () => navigation.toggleDrawer?.();
  const handleNotificationPress = () => navigation.navigate("Notifications");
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
      // نستنى الموقع يتحدد (أو يفشل) الأول، بدل ما نطلب مرة من غيره ومرة بيه
      if (loadingLocation) return undefined;
      const fetchKey = `${lat},${lng},${cityQuery}`;
      const last = lastStylistsFetchRef.current;
      if (last.key === fetchKey && Date.now() - last.at < STYLISTS_REFETCH_MS) return undefined;
      lastStylistsFetchRef.current = { at: Date.now(), key: fetchKey };
      const fetchStylistsData = async () => {
        setLoadingStylists(true);
        try {
          let dataList = [];
          if (lat && lng) {
            const res = await getNearbyStylists(lat, lng);
            dataList = extractStylistList(res);
          }

          const nearby = dataList.length > 0;
          if (!nearby) {
            const generalRes = await searchStylists({ city: cityQuery });
            // القايمة العامة: نرتبها بالتقييم (القريبين بيفضلوا مترتبين بالمسافة)
            dataList = sortByRating(extractStylistList(generalRes));
          }
          if (active) setIsNearbyList(nearby);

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
    }, [loadingLocation, lat, lng, cityQuery])
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* HEADER SECTION - بدون شريط بحث ومضبوط بأعلى الشاشة */}
      <View style={styles.Header}>
        <Header
          onMenuPress={handleMenuPress}
          onNotificationPress={handleNotificationPress}
        />
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={{ paddingBottom: 16 }}
      >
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
              <Text style={styles.buttonAIText}>المساعد الذكي</Text>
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
              {isNearbyList
                ? "مرافقون متاحون بالقرب منك"
                : stylists.some((s) => getRatingSummary(s).totalReviews > 0)
                  ? "الأعلى تقييماً"
                  : "مرافقون معتمدون"}
            </Text>
          </View>

          {loadingStylists ? (
            <ActivityIndicator color={AppColors.primary} style={{ marginVertical: 20 }} />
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
              <Text style={styles.buttonCtaText}>انشر طلب مرافقة</Text>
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
    backgroundColor: AppColors.background,
  },
  Header: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderBottomWidth: 1,
    borderColor: AppColors.primaryBorder,
    width: "100%",
    paddingTop: 6,
    paddingBottom: 8,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    elevation: 3,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  hero: {
    height: 165,
    marginHorizontal: 16,
    marginTop: 14,
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(31, 26, 27, 0.45)",
  },
  heroContent: {
    padding: 16,
    alignItems: "flex-end",
  },
  subtitle: {
    color: AppColors.white,
    marginTop: 2,
    marginBottom: 10,
    textAlign: "right",
    fontSize: 12.5,
    fontWeight: "700",
    lineHeight: 18,
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  buttonAI: {
    backgroundColor: AppColors.gold,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  buttonAIText: {
    color: AppColors.text,
    fontWeight: "800",
    fontSize: 11.5,
  },
  buttoncta: {
    backgroundColor: AppColors.primary,
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  buttonCtaText: {
    color: AppColors.white,
    fontWeight: "800",
    fontSize: 11.5,
  },
  section: {
    marginTop: 14,
    paddingHorizontal: 16,
  },
  sectionHeaderRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: AppColors.text,
    textAlign: "right",
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: "800",
    color: AppColors.primary,
  },
  emptyNotice: {
    textAlign: "center",
    color: AppColors.textMuted,
    fontSize: 12,
    marginVertical: 12,
    backgroundColor: AppColors.white,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
});