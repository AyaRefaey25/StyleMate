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
import { useIsFocused } from "@react-navigation/native";
import useFocusRefresh from "../../hooks/useFocusRefresh";
import { AuthContext } from "../../context/AuthContext";
import { getStylistBroadcastFeed } from "../../api/requests";
import { useUserLocation } from "../../hooks/useUserLocation";
import { useNotification } from "../../context/NotificationContext";
import axiosInstance from "../../liv/axios";
import ClientReputationBadge from "../../components/ClientReputationBadge";
import { getRatingSummary } from "../../utils/reviewUtils";

import { getArabicErrorMessage } from "../../utils/errorMessages";
import { DATE_LOCALE } from "../../utils/locale";
import useMyOffers from "../../hooks/useMyOffers";
import { getMyOfferStatus } from "../../utils/offerStatus";
import { AppColors } from "../../styles/colors";
const FEED_REFRESH_GAP_MS = 30000;
const FEED_POLL_INTERVAL_MS = 60000;

// حالات الحجز النشطة حسب الباك إند
const ACTIVE_STATUSES = ["pending_payment", "confirmed", "in-progress"];
// المحادثة تفتح بعد تأكيد الحجز
const CHAT_OPEN_STATUSES = ["confirmed", "in-progress"];

const STATUS_LABELS = {
  pending_payment: "بانتظار الدفع",
  confirmed: "مؤكدة",
  "in-progress": "جارية",
};

const formatRequestDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString(DATE_LOCALE, {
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

// استخراج القائمة من أي شكل استجابة: { data: [...] } أو { data: { items } } أو مصفوفة مباشرة
const extractList = (res) => {
  const candidates = [res?.data?.data, res?.data, res?.items, res];
  for (const c of candidates) {
    if (Array.isArray(c)) return c;
    if (Array.isArray(c?.items)) return c.items;
  }
  return [];
};

// "18:00" -> "06:00 م"
const formatSlot = (value) => {
  const m = String(value || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return value || "";
  const h = Number(m[1]);
  return `${String(h % 12 || 12).padStart(2, "0")}:${m[2]} ${h < 12 ? "ص" : "م"}`;
};

// المدة بالدقائق -> نص عربي
const formatDuration = (minutes) => {
  const n = Number(minutes);
  if (!n) return "";
  if (n % 60 === 0) {
    const h = n / 60;
    return h === 1 ? "ساعة" : h === 2 ? "ساعتان" : `${h} ساعات`;
  }
  return `${n} دقيقة`;
};

export default function CompanionHomeScreen({ navigation }) {
  const { user, updateUserProfile } = useContext(AuthContext);

  const {
    unreadCount = 0,
    fetchNotifications,
    socket,
  } = useNotification();

  const [requests, setRequests] = useState([]);
  // عروضي: عشان الكارت يعرض حالة العرض بدل زرار "تقديم عرض" لو قدّمت قبل كده
  const { offersByRequest } = useMyOffers();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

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
        getArabicErrorMessage(err, "تعذر تحديد أو حفظ الموقع حالياً، يرجى المحاولة لاحقاً.");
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
          setRequests(extractList(res));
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

  // الجلسات والحجوزات النشطة من GET /bookings/stylist
  const fetchSessions = useCallback(async () => {
    try {
      const res = await axiosInstance.get("/bookings/stylist", { params: { limit: 50 } });
      const active = extractList(res)
        .filter((b) => ACTIVE_STATUSES.includes(String(b.status || "").toLowerCase()))
        .sort((a, b) => new Date(a.scheduledDate || 0) - new Date(b.scheduledDate || 0));
      setSessions(active);
    } catch (error) {
      console.log("Error loading sessions:", error?.response?.status, error?.response?.data || error.message);
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useFocusRefresh(() => {
      fetchFeed();
      fetchSessions();
      fetchNotifications({ silent: true });
  }, [fetchFeed, fetchSessions, fetchNotifications]);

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
      if (AppState.currentState === "active") {
        fetchFeed();
        fetchSessions();
      }
    }, FEED_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isFocused, fetchFeed, fetchSessions]);

  const query = normalizeText(searchQuery);

  const filteredRequests = requests.filter((item) => {
    if (!query) return true;

    const haystack = normalizeText(
      [
        item.title,
        item.description,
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
        <View style={[styles.gradientBar, { backgroundColor: AppColors.primaryBorderDeep }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.borderMauve }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.primaryLight }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.background }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.primaryLight }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.borderMauve }]} />
        <View style={[styles.gradientBar, { backgroundColor: AppColors.primaryBorderDeep }]} />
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
              <Ionicons name="person-outline" size={19} color={AppColors.primary} />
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
            <Ionicons name="notifications-outline" size={21} color={AppColors.primary} />
            {unreadCount > 0 && <View style={styles.unreadRedDot} />}
          </TouchableOpacity>
        </View>

        {/* شريط البحث */}
        <View style={styles.searchSection}>
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color={AppColors.primary} />
            <TextInput
              placeholder="ابحث في طلبات المرافقة المتاحة..."
              placeholderTextColor={AppColors.placeholder}
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")} activeOpacity={0.7}>
                <Ionicons name="close-circle" size={18} color={AppColors.textSubtle} />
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
            <Ionicons name="location-outline" size={18} color={AppColors.primary} />
            <Text style={styles.locationBannerText}>
              فعّلي إذن الموقع ليظهر ملفك للعملاء القريبين منك
            </Text>
            {enablingLocation ? (
              <ActivityIndicator size="small" color={AppColors.primary} />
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
                fetchFeed({ force: true });
                fetchSessions();
              }}
              tintColor={AppColors.primary}
            />
          }
        >
          {/* قائمة الطلبات من السيرفر */}
          <View style={styles.sectionHeader}>
            <TouchableOpacity onPress={() => fetchFeed({ force: true })} activeOpacity={0.7}>
              <Text style={styles.seeAllText}>تحديث ({filteredRequests.length})</Text>
            </TouchableOpacity>
            <Text style={styles.sectionTitle}>طلبات متاحة لتقديم عروض</Text>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={AppColors.primary} />
              <Text style={styles.loadingText}>جاري جلب أحدث الطلبات...</Text>
            </View>
          ) : requests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Feather name="inbox" size={36} color={AppColors.textSubtle} />
              <Text style={styles.emptyTitle}>لا توجد طلبات جديدة حالياً</Text>
              <Text style={styles.emptySub}>سيتم إشعارك فور نشر أي عميل لطلب مرافقة جديد.</Text>
            </View>
          ) : filteredRequests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Feather name="search" size={36} color={AppColors.textSubtle} />
              <Text style={styles.emptyTitle}>لا توجد طلبات مطابقة</Text>
              <Text style={styles.emptySub}>جرّبي كلمات بحث مختلفة.</Text>
            </View>
          ) : (
            filteredRequests.map((item) => {
              const reqId = item.id || item._id;
              const myOfferStatus = getMyOfferStatus(offersByRequest[String(reqId)]);
              const isDirectRequest = Boolean(
                item.visibility === "direct" ||
                  item.targetStylistId ||
                  item.stylistId ||
                  item.stylist
              );
              const client =
                item.client ||
                (typeof item.clientId === "object" ? item.clientId : null) ||
                item.user ||
                {};
              const clientName =
                client.name || client.nameAr || item.clientName || "عميلة مرافق";
              const clientId =
                client._id ||
                client.id ||
                (typeof item.clientId === "string" ? item.clientId : null) ||
                item.clientUserId ||
                item.userId;
              const clientRating = getRatingSummary(
                {
                  ...client,
                  averageRating:
                    client.averageRating ??
                    client.avgRating ??
                    item.clientAverageRating ??
                    item.averageClientRating,
                  ratingCount: client.ratingCount ?? item.clientRatingCount,
                  reviewsCount: client.reviewsCount ?? item.clientReviewsCount,
                },
                client.reviews
              ).averageRating;
              const serviceTitle = item.title || item.description || "";

              const clientAvatarUrl =
                client.profileImage ||
                client.avatar ||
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
                            <Ionicons name="person" size={13} color={AppColors.primary} />
                          )}
                        </View>
                        <Text style={styles.clientName}>{clientName}</Text>
                        <ClientReputationBadge
                          clientId={clientId}
                          rating={clientRating}
                          onPress={() =>
                            navigation.navigate("ClientReviews", { clientId })
                          }
                        />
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
                        <Ionicons name="location-sharp" size={14} color={AppColors.primary} />
                        <Text style={styles.metaItemText} numberOfLines={1}>
                          {locationText}
                        </Text>
                      </View>
                    ) : null}

                    {dateText ? (
                      <View style={styles.metaItemRow}>
                        <Feather name="clock" size={13} color={AppColors.primary} />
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

                    {myOfferStatus && !myOfferStatus.canSendNew ? (
                      <View style={[styles.offerStatusChip, { backgroundColor: myOfferStatus.bg }]}>
                        <Ionicons name={myOfferStatus.icon} size={15} color={myOfferStatus.color} />
                        <Text style={[styles.offerStatusChipText, { color: myOfferStatus.color }]} numberOfLines={1}>
                          {myOfferStatus.label}
                        </Text>
                      </View>
                    ) : !isDirectRequest ? (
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
                        <Feather name="send" size={14} color={AppColors.white} />
                        <Text style={styles.sendOfferBtnText}>
                          {myOfferStatus?.canSendNew ? "تقديم عرض جديد" : "تقديم عرض"}
                        </Text>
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

          {sessionsLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={AppColors.primary} />
              <Text style={styles.loadingText}>جاري جلب الجلسات...</Text>
            </View>
          ) : sessions.length === 0 ? (
            <View style={styles.emptyCard}>
              <Feather name="calendar" size={30} color={AppColors.textSubtle} />
              <Text style={styles.emptyTitle}>لا توجد جلسات نشطة حالياً</Text>
              <Text style={styles.emptySub}>ستظهر هنا الجلسات بعد قبول عروضك من العملاء.</Text>
            </View>
          ) : (
            sessions.map((b) => {
              const bookingId = String(b.id || b._id || "");
              const name = b.client?.name || "العميل";
              const avatar = b.client?.profileImage || null;
              const status = String(b.status || "").toLowerCase();
              const dateText = formatRequestDate(b.scheduledDate);
              const timeText = b.startTime ? formatSlot(b.startTime) : "";
              const durationText = formatDuration(b.duration);
              const place = b.meetingLocation?.address || "";
              const canChat = CHAT_OPEN_STATUSES.includes(status);

              return (
                <View key={bookingId} style={styles.fiverrCard}>
                  <View style={styles.sessionTopRow}>
                    <View style={styles.sessionBadge}>
                      <Text style={styles.sessionBadgeText}>
                        {STATUS_LABELS[status] || status}
                      </Text>
                    </View>
                    <View style={styles.clientInfoRow}>
                      <View style={styles.clientAvatarWrapper}>
                        {avatar ? (
                          <Image source={{ uri: avatar }} style={styles.clientAvatarImg} />
                        ) : (
                          <Ionicons name="person" size={13} color={AppColors.primary} />
                        )}
                      </View>
                      <Text style={styles.clientName}>{name}</Text>
                    </View>
                  </View>

                  {b.price ? (
                    <View style={styles.priceRow}>
                      <Text style={styles.metaPriceLine}>
                        الأتعاب: <Text style={styles.highlightPrice}>{b.price} ج.م</Text>
                        {durationText ? `  ·  ${durationText}` : ""}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.requestMetaList}>
                    {dateText ? (
                      <View style={styles.metaItemRow}>
                        <Feather name="clock" size={13} color={AppColors.primary} />
                        <Text style={styles.metaItemText}>
                          {dateText}
                          {timeText ? ` - ${timeText}` : ""}
                        </Text>
                      </View>
                    ) : null}
                    {place ? (
                      <View style={styles.metaItemRow}>
                        <Ionicons name="location-sharp" size={14} color={AppColors.primary} />
                        <Text style={styles.metaItemText} numberOfLines={1}>
                          {place}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {canChat ? (
                    <TouchableOpacity
                      style={styles.sendOfferBtn}
                      activeOpacity={0.85}
                      onPress={() =>
                        navigation.navigate("ChatScreen", {
                          bookingId,
                          recipientName: name,
                          recipientAvatar: avatar,
                        })
                      }
                    >
                      <Ionicons name="chatbubbles-outline" size={16} color={AppColors.white} />
                      <Text style={styles.sendOfferBtnText}>فتح المحادثة</Text>
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.sessionHint}>تُفتح المحادثة بعد تأكيد الحجز.</Text>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: AppColors.background,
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
    backgroundColor: AppColors.borderMauve,
    opacity: 0.5,
  },
  bottomAura: {
    position: "absolute",
    bottom: -60,
    alignSelf: "center",
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: AppColors.primaryBorderDeep,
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
    color: AppColors.primary,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    letterSpacing: 1,
  },
  logoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: AppColors.gold,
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
    borderColor: AppColors.primaryBorder,
    elevation: 2,
    shadowColor: AppColors.primary,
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
    borderColor: AppColors.white,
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
    borderColor: AppColors.primaryBorder,
    gap: 8,
    elevation: 2,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
  },
  searchInput: {
    flex: 1,
    textAlign: "right",
    fontSize: 13.5,
    color: AppColors.text,
    outlineWidth: 0,
  },
  locationBanner: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
    marginHorizontal: 20,
    marginBottom: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  locationBannerText: {
    flex: 1,
    fontSize: 12,
    color: AppColors.text,
    textAlign: "right",
    fontWeight: "600",
  },
  locationBannerAction: {
    fontSize: 12,
    fontWeight: "800",
    color: AppColors.primary,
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
    color: AppColors.text,
  },
  seeAllText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: AppColors.primary,
  },
  fiverrCard: {
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 16,
    elevation: 2,
    shadowColor: AppColors.primary,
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
    backgroundColor: AppColors.primarySoft,
    overflow: "hidden",
    marginLeft: 12,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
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
    backgroundColor: AppColors.primarySoft,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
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
    color: AppColors.textMuted,
  },
  requestTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: AppColors.text,
    textAlign: "right",
    lineHeight: 21,
  },
  priceRow: {
    marginTop: 4,
    marginBottom: 6,
  },
  metaPriceLine: {
    fontSize: 12,
    color: AppColors.textMuted,
    textAlign: "right",
  },
  highlightPrice: {
    color: AppColors.primary,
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
    color: AppColors.textMuted,
    fontWeight: "600",
    textAlign: "right",
    flexShrink: 1,
  },
  actionBtnRow: {
    flexDirection: "row-reverse",
    gap: 10,
  },
  // حالة العرض بدل زرار "تقديم عرض" (نفس المقاس، بس مش بيتضغط)
  offerStatusChip: {
    flex: 1.3,
    height: 42,
    borderRadius: 14,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
  },
  offerStatusChipText: { fontSize: 12, fontWeight: "800" },
  sendOfferBtn: {
    flex: 1.3,
    backgroundColor: AppColors.primary,
    height: 42,
    borderRadius: 14,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    elevation: 2,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  sendOfferBtnText: {
    color: AppColors.white,
    fontSize: 13,
    fontWeight: "800",
  },
  openDetailsBtn: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderWidth: 1.2,
    borderColor: AppColors.primaryBorder,
    height: 42,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  openDetailsBtnText: {
    color: AppColors.text,
    fontSize: 13,
    fontWeight: "700",
  },
  sessionTopRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  sessionBadge: {
    backgroundColor: AppColors.primaryLight,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  sessionBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: AppColors.primary,
  },
  sessionHint: {
    fontSize: 11.5,
    color: AppColors.textSubtle,
    fontWeight: "600",
    textAlign: "right",
  },
  loadingBox: {
    alignItems: "center",
    paddingVertical: 30,
    gap: 8,
  },
  loadingText: {
    fontSize: 12.5,
    color: AppColors.textMuted,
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
    borderColor: AppColors.primaryBorder,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: AppColors.text,
  },
  emptySub: {
    fontSize: 12,
    color: AppColors.textSubtle,
    textAlign: "center",
    lineHeight: 18,
  },
});