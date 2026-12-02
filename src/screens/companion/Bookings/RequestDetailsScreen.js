import React, { useContext, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import Feather from "@expo/vector-icons/Feather";

import { useAppAlert } from "../../../context/AlertContext";
import {
  getStylistBroadcastFeed,
  getStylistIncomingRequests,
} from "../../../api/requests";
import { getCompetingOffersForRequest } from "../../../api/offers";
import axiosInstance from "../../../liv/axios";

import { getArabicErrorMessage } from "../../../utils/errorMessages";
import { DATE_LOCALE } from "../../../utils/locale";
import BackButton from "../../../components/shared/BackButton";
import useMyOffers from "../../../hooks/useMyOffers";
import { getMyOfferStatus } from "../../../utils/offerStatus";
import { AppColors } from "../../../styles/colors";
const C = {
  primary: AppColors.primaryDeep,
  primaryDark: "#4E1222",
  bg: AppColors.cream,
  beige: AppColors.beige,
  mauve: AppColors.borderMauve,
  card: AppColors.white,
  text: AppColors.text,
  muted: AppColors.textMuted,
  border: AppColors.beige,
  warnBg: AppColors.warningLight,
  warnText: "#8A5A00",
};

const DEFAULT_DURATION_MINUTES = 120;

// ===== إعدادات المسافة فوق الشريط العائم (عدّليهم لو احتجتي) =====
// المسافة اللي الشريط العائم معلّق بيها من تحت الشاشة (لو الارتفاع المقاس مش شامله)
const TAB_BAR_FLOAT_GAP = 12;
// ارتفاع الشريط لو مفيش TabNavigator بيرجّع الارتفاع (احتياطي)
const FALLBACK_TAB_BAR_HEIGHT = 64;
// المسافة بين الفوتر والشريط العائم
const FOOTER_GAP_ABOVE_TAB = 12;

const getSafeId = (value) => {
  if (!value) return null;
  if (typeof value === "object") {
    const id = value.id || value._id;
    return id ? String(id) : null;
  }
  return String(value);
};

const toEnglishDigits = (value) =>
  String(value).replace(/[٠-٩۰-۹]/g, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });

const parseDurationMinutes = (request) => {
  const direct = Number(request?.duration ?? request?.durationMinutes);
  if (Number.isFinite(direct) && direct > 0) return direct;

  const text = toEnglishDigits(request?.description || "");
  const match = text.match(/(?:مدة الجلسة|لمدة)\D{0,10}(\d{1,2})\s*(?:ساعات|ساعة)/);
  if (match) {
    const hours = Number(match[1]);
    if (hours > 0 && hours <= 12) return hours * 60;
  }
  return null;
};

const cleanDescription = (description) =>
  String(description || "")
    .replace(/^\s*مدة الجلسة\s*:.*$/gm, "")
    .trim();

const extractCompetingOffers = (response) => {
  const payload = response?.data?.data ?? response?.data ?? response;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.offers)) return payload.offers;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const getOfferStylist = (offer) =>
  offer?.stylist || offer?.stylistId || offer?.companion || offer?.user || offer?.sender || {};

const formatOfferTime = (value) => {
  if (!value) return "وقت التقديم غير متاح";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "وقت التقديم غير متاح";
  return date.toLocaleString(DATE_LOCALE, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

function InfoCard({ icon, title, tone = "white", children }) {
  const tones = {
    white: { bg: C.card, bubble: C.beige, icon: C.primary, title: C.text },
    beige: { bg: C.beige, bubble: AppColors.white, icon: C.primary, title: C.text },
    mauve: { bg: C.mauve, bubble: AppColors.white, icon: C.primary, title: C.text },
    dark: { bg: C.primaryDark, bubble: "rgba(255,255,255,0.14)", icon: AppColors.beige, title: AppColors.white },
  }[tone];

  return (
    <View style={[styles.card, { backgroundColor: tones.bg }, tone === "dark" && styles.cardDark]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: tones.title }]}>{title}</Text>
        <View style={[styles.iconBubble, { backgroundColor: tones.bubble }]}>
          <Ionicons name={icon} size={19} color={tones.icon} />
        </View>
      </View>
      {children}
    </View>
  );
}

export default function RequestDetailsScreen({ navigation, route }) {
  const { showAlert } = useAppAlert();

  // مساحة الشريط العائم: لو الشاشة جوه TabNavigator ناخد الارتفاع الفعلي منه،
  // غير كده نستخدم القيم الاحتياطية + الـ safe area السفلية.
  const insets = useSafeAreaInsets();
  const measuredTabBarHeight = useContext(BottomTabBarHeightContext);
  const tabBarSpace =
    (measuredTabBarHeight != null
      ? measuredTabBarHeight
      : insets.bottom + FALLBACK_TAB_BAR_HEIGHT) + TAB_BAR_FLOAT_GAP;
  const footerBottomMargin = tabBarSpace + FOOTER_GAP_ABOVE_TAB;

  const routeParams = route?.params || {};
  const routeRequestId = getSafeId(
    routeParams.requestId || routeParams.id || routeParams.request?._id || routeParams.request?.id || routeParams.bookingId
  );
  const { request: initialRequest, requestId: paramRequestId, isDirect: directParam } = routeParams;
  const [loading, setLoading] = useState(false);
  const [requestData, setRequestData] = useState(initialRequest || null);
  const [requestLoading, setRequestLoading] = useState(!initialRequest);
  const [requestError, setRequestError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [competingOffers, setCompetingOffers] = useState([]);
  const [competingOffersLoading, setCompetingOffersLoading] = useState(false);
  const [competingOffersError, setCompetingOffersError] = useState("");
  const [competingOffersExpanded, setCompetingOffersExpanded] = useState(true);

  const reqId = getSafeId(requestData?._id || requestData?.id || paramRequestId || routeRequestId);

  // لو المرافق قدّم عرض على الطلب ده قبل كده: نعرض حالته بدل زرار "تقديم عرض"
  const { offersByRequest } = useMyOffers();
  const myOfferStatus = getMyOfferStatus(offersByRequest[reqId]);
  const showOfferStatus = Boolean(myOfferStatus && !myOfferStatus.canSendNew);

  const isDirect = Boolean(
    directParam === true ||
      requestData?.visibility === "direct" ||
      Boolean(requestData?.targetStylistId)
  );
  const request = requestData;
  const client = request?.client || request?.clientId || request?.user || {};
  const clientName = client.name || client.nameAr || "عميل مرافق";
  const clientAvatar = client.profileImage || client.avatar;

  const dateVal =
    request?.meetingDate ||
    request?.scheduledDate ||
    request?.preferredDate ||
    request?.date ||
    request?.createdAt;
  const parsedDate = dateVal ? new Date(dateVal) : null;
  const formattedDate =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toLocaleDateString(DATE_LOCALE, {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : null;

  const targetBudget = request?.budgetRange?.min ?? request?.price ?? request?.budget ?? null;

  const parsedDuration = parseDurationMinutes(request);
  const durationIsAssumed = Boolean(request) && parsedDuration === null;
  const durationMinutes = parsedDuration ?? DEFAULT_DURATION_MINUTES;
  const durationHoursRaw = durationMinutes / 60;
  const durationHours = Number.isInteger(durationHoursRaw)
    ? durationHoursRaw
    : Number(durationHoursRaw.toFixed(1));

  const descriptionText = cleanDescription(request?.description);

  useEffect(() => {
    if (!reqId || isDirect) {
      setCompetingOffers([]);
      setCompetingOffersLoading(false);
      setCompetingOffersError("");
      return undefined;
    }

    let cancelled = false;
    setCompetingOffersLoading(true);
    setCompetingOffersError("");

    getCompetingOffersForRequest(reqId)
      .then((response) => {
        if (!cancelled) setCompetingOffers(extractCompetingOffers(response));
      })
      .catch((error) => {
        if (!cancelled) {
          setCompetingOffersError(
            getArabicErrorMessage(error, "تعذر تحميل العروض المنافسة.")
          );
        }
      })
      .finally(() => {
        if (!cancelled) setCompetingOffersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reqId, isDirect]);

  const meeting = request?.meetingLocation || {};
  const coords = Array.isArray(meeting?.location?.coordinates) ? meeting.location.coordinates : null;
  const meetingAddress =
    meeting.address ||
    meeting.city ||
    (typeof request?.location === "string" ? request.location : "") ||
    "";
  const hasMeetingPlace = Boolean(meetingAddress || coords);

  const openMeetingPlace = () => {
    const query = coords ? `${coords[1]},${coords[0]}` : encodeURIComponent(meetingAddress);
    const url = `https://www.google.com/maps/search/?api=1&query=${query}`;
    Linking.openURL(url).catch(() =>
      showAlert("تنبيه", "تعذر فتح الخرائط.", { type: "warning" })
    );
  };

  useEffect(() => {
    setRequestData(initialRequest || null);
    setRequestError("");
    if (initialRequest || !routeRequestId) {
      setRequestLoading(false);
      return undefined;
    }

    let cancelled = false;
    setRequestLoading(true);

    const findRequest = async () => {
      try {
        const sources =
          typeof directParam === "boolean"
            ? [directParam ? getStylistIncomingRequests : getStylistBroadcastFeed]
            : [getStylistBroadcastFeed, getStylistIncomingRequests];

        for (const getRequests of sources) {
          const response = await getRequests();
          const payload = response?.data?.data ?? response?.data;
          const list = Array.isArray(payload) ? payload : payload?.items || payload?.requests || [];
          const match = list.find(
            (item) => String(item?._id || item?.id || "") === String(routeRequestId)
          );
          if (match) {
            if (!cancelled) setRequestData(match);
            return;
          }
        }
        throw new Error("تعذر العثور على بيانات الطلب.");
      } catch (error) {
        if (!cancelled) {
          setRequestError(
            getArabicErrorMessage(error, "تعذر تحميل تفاصيل الطلب.")
          );
        }
      } finally {
        if (!cancelled) setRequestLoading(false);
      }
    };

    findRequest();
    return () => {
      cancelled = true;
    };
  }, [initialRequest, routeRequestId, directParam, loadAttempt]);

  const retryLoadRequest = () => {
    setRequestData(null);
    setRequestError("");
    setRequestLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const handleAcceptBooking = async () => {
    if (loading) return;
    if (!reqId || targetBudget === null || !Number.isFinite(Number(targetBudget))) {
      showAlert("بيانات غير مكتملة", "لا تتوفر بيانات كافية لتأكيد هذا الموعد.", {
        type: "warning",
      });
      return;
    }

    const executeAccept = async () => {
      setLoading(true);
      try {
        await axiosInstance.post(`/offers/requests/${reqId}`, {
          price: Number(targetBudget),
          duration: durationMinutes,
          message: "تمت الموافقة وتأكيد الموعد المباشر بنفس السعر والشروط المحددة.",
        });

        showAlert(
          "تم إرسال موافقتك",
          "تم إرسال موافقتك للعميل. سيُسجَّل الموعد في جدولك بعد تأكيد العميل وتأمين الدفع.",
          {
            type: "success",
            confirmText: "العودة ",
            onOk: () => navigation.reset({
    index: 0,
    routes: [{ name: "CompanionHome" }],
  }),
          }
        );
      } catch (err) {
        const status = err?.response?.status;
        const serverMsg = err?.response?.data?.message || "";

        if (status === 409) {
          showAlert(
            "تنبيه",
            "تم إرسال عرضك على هذا الطلب بالفعل وهو في انتظار رد العميل.",
            {
              type: "warning",
              onOk: () => navigation.goBack(),
            }
          );
          return;
        }
        if (status === 403) {
          showAlert(
            "غير مسموح",
            getArabicErrorMessage(err, "حسابك غير موثّق، أو وصلت للحد اليومي (5 عروض)."),
            { type: "error" }
          );
          return;
        }
        if (status === 400) {
          showAlert("تعذر الإرسال", getArabicErrorMessage(err, "الطلب منتهي أو لم يعد متاحاً."), {
            type: "error",
          });
          return;
        }

        console.log("Error accepting request:", err?.response?.data || err.message);
        showAlert("خطأ", getArabicErrorMessage(err, "تعذر قبول الموعد حالياً، يرجى المحاولة لاحقاً."), {
          type: "error",
        });
      } finally {
        setLoading(false);
      }
    };

    const assumedNote = durationIsAssumed
      ? `\n\nملاحظة: العميل لم يحدد مدة الجلسة، وسيتم اعتماد ${durationHours} ساعات.`
      : `\n\nمدة الجلسة: ${durationHours} ساعات.`;
    const confirmText = `هل أنت موافقة على تلبية هذا الموعد الخاص؟${assumedNote}`;

    showAlert("تأكيد قبول الموعد", confirmText, {
      type: "info",
      buttons: [
        { text: "تراجع", style: "cancel" },
        { text: "تأكيد وقبول", onPress: executeAccept },
      ],
    });
  };

  const handleDeclineBooking = async () => {
    if (loading) return;

    const executeDecline = async () => {
      setLoading(true);
      try {
        await axiosInstance.patch(`/requests/${reqId}/decline`);
        showAlert("تم بنجاح", "تم الاعتذار عن تلبية الموعد بنجاح.", {
          type: "success",
          onOk: () => navigation.goBack(),
        });
      } catch (err) {
        console.log("Error declining request:", err?.response?.status, err?.response?.data || err.message);
        showAlert("خطأ", getArabicErrorMessage(err, "تعذر الاعتذار عن الطلب."), {
          type: "error",
        });
      } finally {
        setLoading(false);
      }
    };

    showAlert("تأكيد الاعتذار", "هل ترغبين في الاعتذار عن هذا الموعد واستبعاده؟", {
      type: "warning",
      buttons: [
        { text: "إلغاء", style: "cancel" },
        { text: "تأكيد الاعتذار", style: "destructive", onPress: executeDecline },
      ],
    });
  };

  return (
    // edges بدون "bottom": مسافة الأسفل بنتحكم فيها إحنا (الفوتر) عشان متتحسبش مرتين
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>
          {isDirect ? "تفاصيل الموعد المباشر" : "تفاصيل الطلب المفتوح"}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {requestLoading ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator color={C.primary} size="large" />
          <Text style={styles.stateText}>جاري تحميل تفاصيل الطلب...</Text>
        </View>
      ) : requestError ? (
        <View style={styles.stateContainer}>
          <Text style={styles.stateText}>{requestError}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={retryLoadRequest} activeOpacity={0.88}>
            <Text style={styles.primaryBtnText}>إعادة المحاولة</Text>
          </TouchableOpacity>
        </View>
      ) : !request ? (
        <View style={styles.stateContainer}>
          <Text style={styles.stateText}>بيانات الطلب غير متاحة.</Text>
        </View>
      ) : (
        <>
          {/* flex: 1 → بياخد المساحة المتبقية فوق الفوتر بالظبط، فمفيش حاجة بتتدارى */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.typeBadge}>
              <Ionicons
                name={isDirect ? "sparkles" : "megaphone-outline"}
                size={16}
                color={C.primary}
              />
              <Text style={styles.typeBadgeText}>
                {isDirect ? "طلب مباشر موجّه إليك" : "طلب مفتوح متاح لتقديم عرضك عليه"}
              </Text>
            </View>

            <InfoCard icon="person-outline" title="العميل">
              <View style={styles.clientRow}>
                {clientAvatar ? (
                  <Image source={{ uri: clientAvatar }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarInitial}>{clientName.charAt(0).toUpperCase()}</Text>
                  </View>
                )}
                <View style={styles.clientMeta}>
                  <Text style={styles.clientName}>{clientName}</Text>
                  {client.phone ? <Text style={styles.clientSub}>{client.phone}</Text> : null}
                </View>
              </View>
            </InfoCard>

            <InfoCard icon="document-text-outline" title="تفاصيل الطلب">
              <Text style={styles.requestTitle}>
                {request.title || request.category || request.serviceType || "طلب مرافقة"}
              </Text>
              {descriptionText ? <Text style={styles.descText}>{descriptionText}</Text> : null}

              <View style={styles.chipsWrap}>
                {formattedDate ? (
                  <View style={styles.metaChip}>
                    <Ionicons name="calendar-outline" size={15} color={C.primary} />
                    <Text style={styles.metaChipText}>{formattedDate}</Text>
                  </View>
                ) : null}

                {request.time || request.preferredTime ? (
                  <View style={styles.metaChip}>
                    <Ionicons name="time-outline" size={15} color={C.primary} />
                    <Text style={styles.metaChipText}>{request.time || request.preferredTime}</Text>
                  </View>
                ) : null}

                <View style={styles.metaChip}>
                  <Ionicons name="hourglass-outline" size={15} color={C.primary} />
                  <Text style={styles.metaChipText}>
                    المدة: {durationHours} {durationHours === 1 ? "ساعة" : "ساعات"}
                    {durationIsAssumed ? " (افتراضية)" : ""}
                  </Text>
                </View>
              </View>

              {durationIsAssumed ? (
                <View style={styles.warnBox}>
                  <Ionicons name="information-circle-outline" size={16} color={C.warnText} />
                  <Text style={styles.warnText}>
                    هذا الطلب لا يحدد مدة الجلسة، وسيتم اعتماد مدة افتراضية عند القبول.
                  </Text>
                </View>
              ) : null}
            </InfoCard>

            {!isDirect ? (
              <View style={styles.competingCard}>
                <TouchableOpacity
                  style={styles.competingHeader}
                  onPress={() => setCompetingOffersExpanded((expanded) => !expanded)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={competingOffersExpanded ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={C.primary}
                  />
                  <Text style={styles.competingTitle}>العروض المنافسة</Text>
                  <View style={styles.competingCount}>
                    <Text style={styles.competingCountText}>{competingOffers.length}</Text>
                  </View>
                </TouchableOpacity>

                {competingOffersExpanded ? (
                  <View>
                    <Text style={styles.competingPrivacyNote}>
                      الأسعار محجوبة للحفاظ على التنافسية العادلة
                    </Text>

                    {competingOffersLoading ? (
                      <ActivityIndicator color={C.primary} style={styles.competingLoader} />
                    ) : competingOffersError ? (
                      <Text style={styles.competingEmpty}>{competingOffersError}</Text>
                    ) : competingOffers.length === 0 ? (
                      <View style={styles.firstOfferBadge}>
                        <Ionicons name="sparkles-outline" size={15} color={C.warnText} />
                        <Text style={styles.firstOfferText}>
                          كن أول من يقدم عرضاً على هذا الطلب
                        </Text>
                      </View>
                    ) : (
                      competingOffers.map((offer, index) => {
                        const stylist = getOfferStylist(offer);
                        const name =
                          stylist.name ||
                          stylist.nameAr ||
                          offer.stylistName ||
                          offer.companionName ||
                          "خبير مظهر";
                        const avatar = stylist.profileImage || stylist.avatar;
                        const submittedAt =
                          offer.createdAt ||
                          offer.submittedAt ||
                          offer.created_at ||
                          offer.updatedAt;

                        return (
                          <View
                            key={offer._id || offer.id || index}
                            style={styles.competingOfferRow}
                          >
                            {avatar ? (
                              <Image source={{ uri: avatar }} style={styles.competingAvatar} />
                            ) : (
                              <View style={styles.competingAvatarFallback}>
                                <Text style={styles.competingInitial}>
                                  {name.trim().charAt(0).toUpperCase()}
                                </Text>
                              </View>
                            )}
                            <View style={styles.competingOfferInfo}>
                              <Text style={styles.competingStylistName}>{name}</Text>
                              <Text style={styles.competingSubmittedAt}>
                                {formatOfferTime(submittedAt)}
                              </Text>
                            </View>
                          </View>
                        );
                      })
                    )}
                  </View>
                ) : null}
              </View>
            ) : null}

            {hasMeetingPlace ? (
              <InfoCard icon="location-outline" title="مكان اللقاء" tone="mauve">
                <View style={styles.placeBox}>
                  <View style={styles.placeIcon}>
                    <Ionicons name="location" size={20} color={C.primary} />
                  </View>
                  <Text style={styles.placeText} numberOfLines={3}>
                    {meetingAddress || "موقع محدد على الخريطة"}
                  </Text>
                </View>

                <TouchableOpacity style={styles.mapBtn} onPress={openMeetingPlace} activeOpacity={0.88}>
                  <Ionicons name="navigate-outline" size={19} color={AppColors.white} />
                  <Text style={styles.primaryBtnText}>فتح مكان اللقاء في خرائط جوجل</Text>
                </TouchableOpacity>

                {!coords ? (
                  <Text style={styles.placeNote}>
                    العميل كتب العنوان يدوياً، وسيُبحث عنه بالاسم في الخرائط.
                  </Text>
                ) : null}
              </InfoCard>
            ) : null}

            {targetBudget !== null ? (
              <InfoCard icon="pricetag-outline" title="ميزانية العميل" tone="dark">
                <View style={styles.budgetRow}>
                  <Text style={styles.budgetNum}>{targetBudget}</Text>
                  <Text style={styles.budgetCurrency}>ج.م</Text>
                </View>
              </InfoCard>
            ) : null}
          </ScrollView>

          {/* الفوتر جزء من الـ layout تحت الـ ScrollView، ومرفوع فوق الشريط العائم بـ marginBottom */}
          <View style={[styles.footer, { marginBottom: footerBottomMargin }]}>
            {showOfferStatus ? (
              <View style={[styles.offerStatusBox, { backgroundColor: myOfferStatus.bg }]}>
                <Ionicons name={myOfferStatus.icon} size={19} color={myOfferStatus.color} />
                <Text style={[styles.offerStatusText, { color: myOfferStatus.color }]}>
                  {myOfferStatus.label}
                </Text>
              </View>
            ) : isDirect ? (
              <>
                <TouchableOpacity
                  style={[styles.declineBtn, loading && styles.btnDisabled]}
                  onPress={handleDeclineBooking}
                  disabled={loading || !reqId}
                  activeOpacity={0.8}
                >
                  <Text style={styles.declineBtnText}>اعتذار</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.acceptBtn, loading && styles.btnDisabled]}
                  onPress={handleAcceptBooking}
                  disabled={loading || !reqId}
                  activeOpacity={0.88}
                >
                  {loading ? (
                    <ActivityIndicator color={AppColors.white} size="small" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle-outline" size={19} color={AppColors.white} />
                      <Text style={styles.primaryBtnText}>قبول وتأكيد الموعد</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={[styles.acceptBtn, !reqId && styles.btnDisabled]}
                activeOpacity={0.88}
                onPress={() => navigation.navigate("SendOffer", { request, requestId: reqId })}
                disabled={!reqId}
              >
                <Feather name="send" size={15} color={AppColors.white} />
                <Text style={styles.primaryBtnText}>
                  {myOfferStatus?.canSendNew ? "تقديم عرض جديد" : "تقديم عرض"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  stateContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 24,
  },
  stateText: { fontSize: 13.5, fontWeight: "600", color: C.muted, textAlign: "center" },

  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: Platform.OS === "android" ? 36 : 12,
    paddingBottom: 14,
  },
  headerTitle: { fontSize: 17, fontWeight: "900", color: C.text },
  headerSpacer: { width: 44 },

  scroll: { flex: 1 },
  // الـ ScrollView بيقف فوق الفوتر تلقائياً، فمحتاجين مسافة صغيرة بس في آخر المحتوى
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 16 },

  typeBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    alignSelf: "flex-end",
    gap: 8,
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    marginBottom: 14,
  },
  typeBadgeText: { fontSize: 12.5, fontWeight: "800", color: C.primary },

  card: {
    borderRadius: 26,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: C.border,
    elevation: 3,
    shadowColor: AppColors.textPlum,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  competingCard: {
    backgroundColor: C.card,
    borderRadius: 22,
    padding: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: C.border,
  },
  competingHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 9,
  },
  competingTitle: { flex: 1, color: C.text, fontSize: 14.5, fontWeight: "800", textAlign: "right" },
  competingCount: {
    minWidth: 25,
    height: 25,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.beige,
  },
  competingCountText: { color: C.primary, fontSize: 11, fontWeight: "800" },
  competingPrivacyNote: {
    marginTop: 11,
    marginBottom: 8,
    color: C.muted,
    fontSize: 11,
    textAlign: "right",
  },
  competingLoader: { marginVertical: 16 },
  competingEmpty: { color: C.muted, fontSize: 12, textAlign: "right", paddingVertical: 10 },
  firstOfferBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 7,
    alignSelf: "flex-end",
    backgroundColor: C.warnBg,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  firstOfferText: { color: C.warnText, fontSize: 11.5, fontWeight: "700" },
  competingOfferRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  competingAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.beige },
  competingAvatarFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.beige,
  },
  competingInitial: { color: C.primary, fontSize: 15, fontWeight: "800" },
  competingOfferInfo: { flex: 1, alignItems: "flex-end" },
  competingStylistName: { color: C.text, fontSize: 12.5, fontWeight: "700" },
  competingSubmittedAt: { color: C.muted, fontSize: 10.5, marginTop: 3 },
  cardDark: { borderColor: C.primaryDark },
  cardHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  iconBubble: {
    width: 38,
    height: 38,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  cardTitle: { flex: 1, fontSize: 14.5, fontWeight: "800", textAlign: "right" },

  clientRow: { flexDirection: "row-reverse", alignItems: "center" },
  avatar: { width: 54, height: 54, borderRadius: 27, marginLeft: 12 },
  avatarPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: C.beige,
    marginLeft: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitial: { fontSize: 20, fontWeight: "800", color: C.primary },
  clientMeta: { flex: 1, alignItems: "flex-end" },
  clientName: { fontSize: 16.5, fontWeight: "800", color: C.text },
  clientSub: { fontSize: 12.5, color: C.muted, marginTop: 4 },

  requestTitle: { fontSize: 15.5, fontWeight: "800", color: C.text, textAlign: "right", lineHeight: 23 },
  descText: { fontSize: 13, color: C.muted, textAlign: "right", lineHeight: 21, marginTop: 8 },
  chipsWrap: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, marginTop: 14 },
  metaChip: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.beige,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 13,
  },
  metaChipText: { fontSize: 12.5, fontWeight: "700", color: C.text },

  warnBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.warnBg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  warnText: { flex: 1, fontSize: 12, fontWeight: "600", color: C.warnText, textAlign: "right", lineHeight: 18 },

  placeBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    backgroundColor: AppColors.white,
    borderRadius: 18,
    padding: 14,
  },
  placeIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: C.beige,
    justifyContent: "center",
    alignItems: "center",
  },
  placeText: { flex: 1, fontSize: 14, fontWeight: "800", color: C.text, textAlign: "right", lineHeight: 21 },
  mapBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    height: 52,
    borderRadius: 18,
    backgroundColor: C.primary,
    marginTop: 12,
  },
  placeNote: { fontSize: 11.5, color: C.muted, textAlign: "right", marginTop: 10, lineHeight: 18 },

  budgetRow: { flexDirection: "row-reverse", alignItems: "baseline", gap: 6 },
  budgetNum: { fontSize: 34, fontWeight: "900", color: AppColors.white },
  budgetCurrency: { fontSize: 15, fontWeight: "800", color: AppColors.beige },

  // مش absolute: جزء من الـ layout. marginBottom بييجي ديناميكي من الكومبوننت (footerBottomMargin)
  footer: {
    marginHorizontal: 16,
    backgroundColor: AppColors.white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 22,
    flexDirection: "row-reverse",
    gap: 10,
    borderWidth: 1,
    borderColor: C.border,
    elevation: 8,
    shadowColor: AppColors.textPlum,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  acceptBtn: {
    flex: 1,
    flexDirection: "row-reverse",
    backgroundColor: C.primary,
    borderRadius: 16,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  // مربع حالة العرض (بنفس مقاس الزرار اللي بيظهر مكانه، بس مش بيتضغط)
  offerStatusBox: {
    flex: 1,
    flexDirection: "row-reverse",
    borderRadius: 16,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  offerStatusText: { fontSize: 14, fontWeight: "800" },
  declineBtn: {
    paddingHorizontal: 22,
    height: 50,
    borderRadius: 16,
    backgroundColor: C.beige,
    alignItems: "center",
    justifyContent: "center",
  },
  declineBtnText: { color: C.primary, fontWeight: "800", fontSize: 14 },
  retryBtn: {
    paddingHorizontal: 28,
    height: 48,
    borderRadius: 16,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: AppColors.white, fontWeight: "800", fontSize: 14.5 },
  btnDisabled: { opacity: 0.6 },
});