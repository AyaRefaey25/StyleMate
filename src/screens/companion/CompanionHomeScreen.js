import React, { useState, useContext, useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  AppState,
  Platform,
  Linking,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Feather from "@expo/vector-icons/Feather";
import * as Location from "expo-location";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { AuthContext } from "../../context/AuthContext";
import { getStylistBroadcastFeed } from "../../api/requests";
import { useUserLocation } from "../../hooks/useUserLocation";
import { useNotification } from "../../context/NotificationContext";

const FEED_REFRESH_GAP_MS = 30000;
const FEED_POLL_INTERVAL_MS = 60000;

const POPULAR_CATEGORIES = [
  { id: "1", title: "تنسيق سواريه", key: "soiree", icon: "sparkles-outline" },
  { id: "2", title: "مستشار مظهر", key: "stylist", icon: "shirt-outline" },
  { id: "3", title: "مرافقة تسوق", key: "shopping", icon: "bag-handle-outline" },
  { id: "4", title: "تحليل ألوان", key: "colors", icon: "color-palette-outline" },
];

const formatRequestDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
};

const normalizeText = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();

export default function CompanionHomeScreen({ navigation }) {
  const { user, updateUserProfile } = useContext(AuthContext);

  const {
    unreadCount = 0,
    fetchNotifications,
    socket,
  } = useNotification();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);

  const { location } = useUserLocation();
  const locationSavedRef = useRef(false);
  const lastFeedFetchRef = useRef(0);
  const feedInFlightRef = useRef(null);
  const isFocused = useIsFocused();

  const [locationGranted, setLocationGranted] = useState(false);
  const [enablingLocation, setEnablingLocation] = useState(false);

  const isLocationAlreadySaved = () => {
    const coords = user?.location?.coordinates;
    if (Array.isArray(coords) && coords.length === 2) {
      return Number(coords[0]) !== 0 || Number(coords[1]) !== 0;
    }
    return Boolean(user?.lat && user?.lng) || Boolean(user?.latitude && user?.longitude);
  };

  const handleEnableLocation = async () => {
    if (enablingLocation) return;
    setEnablingLocation(true);

    try {
      let perm = await Location.requestForegroundPermissionsAsync();

      if (perm.status !== "granted") {
        const msg = "يرجى تفعيل صلاحية الموقع لتتمكني من الظهور للعملاء القريبين منك.";
        if (Platform.OS === "web") {
          window.alert(msg);
        } else {
          Alert.alert("صلاحية الموقع مطلوبة", msg, [
            { text: "إلغاء", style: "cancel" },
            {
              text: "فتح الإعدادات",
              onPress: () => {
                try {
                  Linking.openSettings();
                } catch (e) {
                  console.log("Cannot open settings:", e.message);
                }
              },
            },
          ]);
        }
        setEnablingLocation(false);
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const latitude = pos.coords.latitude;
      const longitude = pos.coords.longitude;

      locationSavedRef.current = true;

      // إرسال lat و lng فقط لمنع Unrecognized keys error من السيرفر
      const payload = {
        lat: latitude,
        lng: longitude,
      };

      if (typeof updateUserProfile === "function") {
        await updateUserProfile(payload);
      }

      setLocationGranted(true);

      const successMsg = "تم تفعيل موقعك بنجاح! سيتم الآن ترشيحك للعملاء في منطقتك.";
      if (Platform.OS === "web") {
        window.alert(successMsg);
      } else {
        Alert.alert("تم بنجاح", successMsg);
      }
    } catch (err) {
      const errDetail =
        err?.response?.data?.message || "تعذر تحديد أو حفظ الموقع حالياً، يرجى المحاولة لاحقاً.";
      if (Platform.OS === "web") window.alert(errDetail);
      else Alert.alert("تنبيه", errDetail);
    } finally {
      setEnablingLocation(false);
    }
  };

  useEffect(() => {
    if (!location || !user || locationSavedRef.current) return;
    if (isLocationAlreadySaved()) return;

    locationSavedRef.current = true;
    
    // إرسال lat و lng فقط متوافقاً مع Zod schema في الباك إند
    const payload = {
      lat: location.lat,
      lng: location.lng,
    };

    if (typeof updateUserProfile === "function") {
      updateUserProfile(payload).catch((err) => {
        console.log("تعذر حفظ موقع المرافق تلقائياً:", err?.response?.data || err.message);
      });
    }
  }, [location, user, updateUserProfile]);

  const fetchFeed = useCallback(
    async ({ force = false } = {}) => {
      if (feedInFlightRef.current) return feedInFlightRef.current;
      if (!force && Date.now() - lastFeedFetchRef.current < FEED_REFRESH_GAP_MS) return;

      lastFeedFetchRef.current = Date.now();
      feedInFlightRef.current = (async () => {
        try {
          const res = await getStylistBroadcastFeed();
          const list =
            res?.data?.items ||
            (Array.isArray(res?.data) ? res.data : []) ||
            res?.items ||
            [];
          setRequests(Array.isArray(list) ? list : []);
        } catch (error) {
          console.log("Error loading feed:", error?.response?.status, error?.response?.data || error.message);
        } finally {
          feedInFlightRef.current = null;
          setLoading(false);
          setRefreshing(false);
        }
      })();

      return feedInFlightRef.current;
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      fetchFeed();
      fetchNotifications({ silent: true });
    }, [fetchFeed, fetchNotifications])
  );

  useEffect(() => {
    if (!socket || !isFocused) return undefined;

    const handleNewRequest = (payload) => {
      const item = payload?.request || payload?.data?.request || payload?.data || payload;
      const requestId = item?._id || item?.id;
      if (
        requestId &&
        typeof item === "object" &&
        item.visibility !== "direct" &&
        !item.targetStylistId &&
        !item.stylistId &&
        !item.stylist
      ) {
        setRequests((previous) =>
          previous.some((request) => String(request._id || request.id) === String(requestId))
            ? previous.map((request) =>
                String(request._id || request.id) === String(requestId)
                  ? { ...request, ...item }
                  : request
              )
            : [item, ...previous]
        );
        return;
      }
      fetchFeed();
    };
    const refreshFeed = () => fetchFeed();
    socket.on("request:new", handleNewRequest);
    socket.on("offer:new", refreshFeed);

    return () => {
      socket.off("request:new", handleNewRequest);
      socket.off("offer:new", refreshFeed);
    };
  }, [socket, isFocused, fetchFeed]);

  useEffect(() => {
    if (!isFocused) return undefined;

    const interval = setInterval(() => {
      if (AppState.currentState === "active") fetchFeed();
    }, FEED_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isFocused, fetchFeed]);

  const query = normalizeText(searchQuery);

  const filteredRequests = requests.filter((item) => {
    const itemCategory = normalizeText(item.category || item.serviceType || item.title || "");
    const matchesCategory = selectedCategory
      ? itemCategory.includes(normalizeText(selectedCategory))
      : true;

    if (!matchesCategory) return false;

    if (!query) return true;

    const haystack = normalizeText(
      [
        item.title,
        item.description,
        item.category,
        item.serviceType,
        item.client?.name,
        item.clientName,
        item.user?.name,
        item.meetingLocation?.address,
        typeof item.location === "string" ? item.location : "",
        item.budgetRange?.min,
        item.budgetRange?.max,
        item.budget,
      ]
        .filter((v) => v !== undefined && v !== null && v !== "")
        .join(" ")
    );

    return haystack.includes(query);
  });

  const showLocationBanner = !locationGranted && !isLocationAlreadySaved();

  return (
    <View style={styles.screenContainer}>
      <View style={styles.gradientColumnsContainer} pointerEvents="none">
        <View style={[styles.gradientBar, { backgroundColor: "#EBD8DC" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F3E7EA" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F9F3F4" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#FDFBF9" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F9F3F4" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#F3E7EA" }]} />
        <View style={[styles.gradientBar, { backgroundColor: "#EBD8DC" }]} />
      </View>

      <View style={styles.topAura} pointerEvents="none" />
      <View style={styles.bottomAura} pointerEvents="none" />

      <SafeAreaView style={styles.safeArea}>
        {/* الهيدر العلوي */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.iconCircle}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate("ProfileTab");
              } else {
                navigation.navigate("Profile");
              }
            }}
            activeOpacity={0.7}
          >
            {user?.profileImage ? (
              <Image source={{ uri: user.profileImage }} style={styles.avatarImg} />
            ) : (
              <Ionicons name="person-outline" size={19} color="#7C313D" />
            )}
          </TouchableOpacity>

          <View style={styles.logoRow}>
            <Text style={styles.logoText}>Murafiq</Text>
            <View style={styles.logoDot} />
          </View>

          {/* زر الإشعارات */}
          <TouchableOpacity
            style={styles.iconCircle}
            onPress={() => navigation.navigate("Notifications")}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={21} color="#7C313D" />
            {unreadCount > 0 && <View style={styles.unreadRedDot} />}
          </TouchableOpacity>
        </View>

        {/* شريط البحث */}
        <View style={styles.searchSection}>
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color="#7C313D" />
            <TextInput
              placeholder="ابحث في طلبات المرافقة المتاحة..."
              placeholderTextColor="#A89F97"
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")} activeOpacity={0.7}>
                <Ionicons name="close-circle" size={18} color="#8A8183" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* بانر تنبيه إذن الموقع */}
        {showLocationBanner && (
          <TouchableOpacity
            style={styles.locationBanner}
            activeOpacity={0.8}
            onPress={handleEnableLocation}
            disabled={enablingLocation}
          >
            <Ionicons name="location-outline" size={18} color="#7C313D" />
            <Text style={styles.locationBannerText}>
              فعّلي إذن الموقع ليظهر ملفك للعملاء القريبين منك
            </Text>
            {enablingLocation ? (
              <ActivityIndicator size="small" color="#7C313D" />
            ) : (
              <Text style={styles.locationBannerAction}>تفعيل الآن</Text>
            )}
          </TouchableOpacity>
        )}

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchFeed();
              }}
              tintColor="#7C313D"
            />
          }
        >
          {/* التصنيفات الأكثر طلباً */}
          <View style={styles.sectionHeader}>
            {selectedCategory ? (
              <TouchableOpacity onPress={() => setSelectedCategory(null)} activeOpacity={0.7}>
                <Text style={styles.seeAllText}>إلغاء التصفية ✕</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => setSelectedCategory(null)} activeOpacity={0.7}>
                <Text style={styles.seeAllText}>عرض الكل</Text>
              </TouchableOpacity>
            )}
            <Text style={styles.sectionTitle}>الخدمات الأكثر طلباً</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScroll}
          >
            {POPULAR_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.title;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={styles.categoryCard}
                  activeOpacity={0.8}
                  onPress={() => {
                    setSelectedCategory(isSelected ? null : cat.title);
                  }}
                >
                  <View
                    style={[
                      styles.categoryIconBox,
                      isSelected && styles.categoryIconBoxActive,
                    ]}
                  >
                    <Ionicons
                      name={cat.icon}
                      size={24}
                      color={isSelected ? "#FFFFFF" : "#7C313D"}
                    />
                  </View>
                  <Text
                    style={[
                      styles.categoryTitle,
                      isSelected && styles.categoryTitleActive,
                    ]}
                  >
                    {cat.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* قائمة الطلبات من السيرفر */}
          <View style={styles.sectionHeader}>
            <TouchableOpacity onPress={() => fetchFeed({ force: true })} activeOpacity={0.7}>
              <Text style={styles.seeAllText}>تحديث ({filteredRequests.length})</Text>
            </TouchableOpacity>
            <Text style={styles.sectionTitle}>طلبات متاحة لتقديم عروض</Text>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color="#7C313D" />
              <Text style={styles.loadingText}>جاري جلب أحدث الطلبات...</Text>
            </View>
          ) : requests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Feather name="inbox" size={36} color="#8A8183" />
              <Text style={styles.emptyTitle}>لا توجد طلبات جديدة حالياً</Text>
              <Text style={styles.emptySub}>سيتم إشعارك فور نشر أي عميل لطلب مرافقة جديد.</Text>
            </View>
          ) : filteredRequests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Feather name="search" size={36} color="#8A8183" />
              <Text style={styles.emptyTitle}>لا توجد طلبات مطابقة</Text>
              <Text style={styles.emptySub}>
                {selectedCategory
                  ? `لا توجد طلبات متوفرة حالياً لقسم "${selectedCategory}".`
                  : "جرّبي كلمات بحث مختلفة."}
              </Text>
            </View>
          ) : (
            filteredRequests.map((item) => {
              const reqId = item.id || item._id;
              const isDirectRequest = Boolean(
                item.visibility === "direct" ||
                  item.targetStylistId ||
                  item.stylistId ||
                  item.stylist
              );
              const clientName =
                item.client?.name || item.clientName || item.user?.name || "عميلة مرافق";
              const serviceTitle = item.title || item.description || "";
              
              const clientAvatarUrl =
                item.client?.profileImage ||
                item.client?.avatar ||
                item.user?.profileImage ||
                item.user?.avatar ||
                null;

              const requestImg =
                item.image ||
                (Array.isArray(item.images) ? item.images[0] : null) ||
                null;

              const budgetValue = item.budgetRange?.min ?? item.budget;
              const budgetText =
                budgetValue !== undefined && budgetValue !== null && budgetValue !== ""
                  ? `${budgetValue} ج.م`
                  : null;

              const locationText =
                item.meetingLocation?.address ||
                (typeof item.location === "string" ? item.location : "") ||
                "";

              const dateText = formatRequestDate(
                item.meetingDate || item.date || item.scheduledAt || item.preferredDate
              );

              return (
                <View key={reqId} style={styles.fiverrCard}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.cardDetails}>
                      <View style={styles.clientInfoRow}>
                        <View style={styles.clientAvatarWrapper}>
                          {clientAvatarUrl ? (
                            <Image
                              source={{ uri: clientAvatarUrl }}
                              style={styles.clientAvatarImg}
                            />
                          ) : (
                            <Ionicons name="person" size={13} color="#7C313D" />
                          )}
                        </View>
                        <Text style={styles.clientName}>{clientName}</Text>
                      </View>

                      {serviceTitle ? (
                        <Text style={styles.requestTitle} numberOfLines={2}>
                          {serviceTitle}
                        </Text>
                      ) : null}
                    </View>

                    {requestImg ? (
                      <View style={styles.thumbContainer}>
                        <Image source={{ uri: requestImg }} style={styles.itemThumb} />
                      </View>
                    ) : null}
                  </View>

                  {budgetText ? (
                    <View style={styles.priceRow}>
                      <Text style={styles.metaPriceLine}>
                        الميزانية المقترحة: <Text style={styles.highlightPrice}>{budgetText}</Text>
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.requestMetaList}>
                    {locationText ? (
                      <View style={styles.metaItemRow}>
                        <Ionicons name="location-sharp" size={14} color="#7C313D" />
                        <Text style={styles.metaItemText} numberOfLines={1}>
                          {locationText}
                        </Text>
                      </View>
                    ) : null}

                    {dateText ? (
                      <View style={styles.metaItemRow}>
                        <Feather name="clock" size={13} color="#7C313D" />
                        <Text style={styles.metaItemText}>موعد المرافقة: {dateText}</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.actionBtnRow}>
                    <TouchableOpacity
                      style={styles.openDetailsBtn}
                      activeOpacity={0.7}
                      onPress={() =>
                        navigation.navigate("RequestDetails", {
                          request: item,
                          requestId: reqId,
                          isDirect: isDirectRequest,
                        })
                      }
                    >
                      <Text style={styles.openDetailsBtnText}>تفاصيل الطلب</Text>
                    </TouchableOpacity>

                    {!isDirectRequest ? (
                      <TouchableOpacity
                        style={styles.sendOfferBtn}
                        activeOpacity={0.85}
                        onPress={() =>
                          navigation.navigate("SendOffer", {
                            request: item,
                            requestId: reqId,
                          })
                        }
                      >
                        <Feather name="send" size={14} color="#FFFFFF" />
                        <Text style={styles.sendOfferBtnText}>تقديم عرض</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}

          {/* قسم الجلسات والحجوزات */}
          <View style={styles.sectionHeader}>
            <TouchableOpacity
              onPress={() => {
                const parent = navigation.getParent();
                if (parent) {
                  parent.navigate("PlannerTab");
                } else {
                  navigation.navigate("Planner");
                }
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.seeAllText}>عرض الجدول</Text>
            </TouchableOpacity>
            <Text style={styles.sectionTitle}>الجلسات والحجوزات النشطة</Text>
          </View>

          <View style={styles.emptyCard}>
            <Feather name="calendar" size={30} color="#8A8183" />
            <Text style={styles.emptyTitle}>لا توجد جلسات نشطة حالياً</Text>
            <Text style={styles.emptySub}>ستظهر هنا الجلسات بعد قبول عروضك من العملاء.</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: "#FBF9F7",
    position: "relative",
    overflow: "hidden",
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  gradientColumnsContainer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "stretch",
  },
  gradientBar: {
    width: "14.3%",
    height: "100%",
  },
  topAura: {
    position: "absolute",
    top: -80,
    alignSelf: "center",
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "#F5E4E8",
    opacity: 0.5,
  },
  bottomAura: {
    position: "absolute",
    bottom: -60,
    alignSelf: "center",
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "#EBD8DC",
    opacity: 0.6,
  },
  topBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 12,
    paddingBottom: 14,
  },
  logoRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  logoText: {
    fontSize: 24,
    fontWeight: "800",
    color: "#7C313D",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    letterSpacing: 1,
  },
  logoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#DFCEB4",
    marginRight: 4,
    marginBottom: 4,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    elevation: 2,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    position: "relative",
  },
  unreadRedDot: {
    position: "absolute",
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#D32F2F",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  avatarImg: {
    width: "100%",
    height: "100%",
    borderRadius: 20,
  },
  searchSection: {
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  searchBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: 16,
    height: 48,
    paddingHorizontal: 14,
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    gap: 8,
    elevation: 2,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
  },
  searchInput: {
    flex: 1,
    textAlign: "right",
    fontSize: 13.5,
    color: "#1F1A1B",
    outlineWidth: 0,
  },
  locationBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    marginHorizontal: 20,
    marginBottom: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  locationBannerText: {
    flex: 1,
    fontSize: 12,
    color: "#1F1A1B",
    textAlign: "right",
    fontWeight: "600",
  },
  locationBannerAction: {
    fontSize: 12,
    fontWeight: "800",
    color: "#7C313D",
  },
  sectionHeader: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginTop: 18,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1F1A1B",
  },
  seeAllText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#7C313D",
  },
  categoriesScroll: {
    paddingRight: 20,
    paddingLeft: 10,
    gap: 12,
    flexDirection: "row-reverse",
  },
  categoryCard: {
    width: 96,
    alignItems: "center",
  },
  categoryIconBox: {
    width: 90,
    height: 80,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
    elevation: 2,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
  },
  categoryIconBoxActive: {
    backgroundColor: "#7C313D",
    borderColor: "#7C313D",
  },
  categoryTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1F1A1B",
    textAlign: "center",
  },
  categoryTitleActive: {
    color: "#7C313D",
    fontWeight: "800",
  },
  fiverrCard: {
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 16,
    elevation: 2,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  cardTopRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  thumbContainer: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: "#F7EEF0",
    overflow: "hidden",
    marginLeft: 12,
    borderWidth: 1,
    borderColor: "#EAD7DC",
  },
  itemThumb: {
    width: "100%",
    height: "100%",
  },
  cardDetails: {
    flex: 1,
    alignItems: "flex-end",
  },
  clientInfoRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  clientAvatarWrapper: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F7EEF0",
    borderWidth: 1,
    borderColor: "#EAD7DC",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  clientAvatarImg: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  clientName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B6264",
  },
  requestTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#1F1A1B",
    textAlign: "right",
    lineHeight: 21,
  },
  priceRow: {
    marginTop: 4,
    marginBottom: 6,
  },
  metaPriceLine: {
    fontSize: 12,
    color: "#6B6264",
    textAlign: "right",
  },
  highlightPrice: {
    color: "#7C313D",
    fontWeight: "800",
    fontSize: 13.5,
  },
  requestMetaList: {
    marginTop: 6,
    marginBottom: 14,
    gap: 5,
  },
  metaItemRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  metaItemText: {
    fontSize: 11.5,
    color: "#6B6264",
    fontWeight: "600",
    textAlign: "right",
    flexShrink: 1,
  },
  actionBtnRow: {
    flexDirection: "row-reverse",
    gap: 10,
  },
  sendOfferBtn: {
    flex: 1.3,
    backgroundColor: "#7C313D",
    height: 42,
    borderRadius: 14,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    elevation: 2,
    shadowColor: "#7C313D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  sendOfferBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  openDetailsBtn: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    height: 42,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  openDetailsBtnText: {
    color: "#1F1A1B",
    fontSize: 13,
    fontWeight: "700",
  },
  loadingBox: {
    alignItems: "center",
    paddingVertical: 30,
    gap: 8,
  },
  loadingText: {
    fontSize: 12.5,
    color: "#6B6264",
    fontWeight: "600",
  },
  emptyCard: {
    alignItems: "center",
    paddingVertical: 32,
    paddingHorizontal: 20,
    marginHorizontal: 20,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderWidth: 1.2,
    borderColor: "#EAD7DC",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1F1A1B",
  },
  emptySub: {
    fontSize: 12,
    color: "#8A8183",
    textAlign: "center",
    lineHeight: 18,
  },
});