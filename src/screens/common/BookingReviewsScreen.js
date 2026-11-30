import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { useAppAlert } from "../../context/AlertContext";
import { getBookingDetails } from "../../api/bookings";
import {
  getBookingReviews,
  getClientPublicReviews,
  submitBookingReview,
} from "../../api/reviews";
import {
  calculateRatingSummary,
  getRatingSummary,
  getRatingStarName,
  getReviewComment,
  getReviewList,
} from "../../utils/reviewUtils";

import { getArabicErrorMessage } from "../../utils/errorMessages";
const COLORS = {
  primary: "#7C313D",
  primaryLight: "#FAF3F5",
  primaryBorder: "#EAD7DC",
  text: "#1F1A1B",
  muted: "#6B6264",
  border: "#ECE5DE",
  bg: "#FAF8FC",
  card: "#FFFFFF",
  gold: "#9E7844",
  emptyStar: "#D8CFCA",
};

const unwrap = (response) => response?.data?.data ?? response?.data ?? response ?? {};

const getBookingReviewRecords = (payload) => {
  const data = unwrap(payload);
  const reviews = getReviewList(data);
  const namedReviews = [
    [data.stylistReview, "stylist"],
    [data.clientReview, "client"],
    [data.reviews?.stylist, "stylist"],
    [data.reviews?.client, "client"],
  ]
    .filter(([review]) => review && typeof review === "object" && !Array.isArray(review))
    .map(([review, direction]) => ({ ...review, __reviewDirection: direction }));
  if (!reviews.length && data.rating != null) reviews.push(data);
  return [...reviews, ...namedReviews].filter(
    (review, index, list) => list.findIndex((entry) => entry === review) === index
  );
};

const getRole = (...values) => {
  const role = values
    .map((value) =>
      String(typeof value === "object" ? value?.role || value?.userRole || "" : value || "")
        .toLowerCase()
        .replace(/s$/, "")
    )
    .find((value) => ["client", "customer", "stylist", "companion", "helper"].includes(value));
  if (["stylist", "companion", "helper"].includes(role)) return "stylist";
  if (["client", "customer"].includes(role)) return "client";
  return null;
};

const getReviewDirection = (review) => {
  if (review.__reviewDirection) return review.__reviewDirection;
  const label = [
    review.direction,
    review.reviewType,
    review.type,
    review.reviewerType,
    review.reviewerRole,
    review.authorRole,
    review.fromRole,
    review.reviewer?.role,
    review.reviewerId?.role,
    review.author?.role,
    review.authorId?.role,
    review.user?.role,
    review.userId?.role,
  ]
    .map((value) => String(value || "").toLowerCase().replace(/[-\s]+/g, "_"))
    .join(" ");
  if (/stylist.*(to|of|_).*client|client.*(reviewed|rating)/.test(label)) return "stylist";
  if (/client.*(to|of|_).*stylist|stylist.*(reviewed|rating)/.test(label)) return "client";
  return getRole(
    review.reviewerRole,
    review.reviewerType,
    review.authorRole,
    review.fromRole,
    review.reviewer?.role,
    review.reviewerId?.role,
    review.author?.role,
    review.authorId?.role,
    review.user?.role,
    review.userId?.role
  );
};

const getReviewAuthorId = (review) => {
  const author =
    review.reviewer ||
    review.reviewerId ||
    review.author ||
    review.authorId ||
    review.user ||
    review.userId;
  const id = typeof author === "object" ? author?._id || author?.id : author;
  return id == null ? null : String(id);
};

const getBookingStatus = (booking) =>
  String(booking?.status || booking?.bookingStatus || booking?.raw?.status || "")
    .toLowerCase()
    .replace(/[_\s]+/g, "-");

const RatingStars = ({ rating, size = 19 }) => (
  <View style={styles.starsRow}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Ionicons
        key={star}
        name={getRatingStarName(rating, star)}
        size={size}
        color={Number(rating) >= star - 0.5 ? COLORS.gold : COLORS.emptyStar}
      />
    ))}
  </View>
);

const ReviewCard = ({ title, review }) => (
  <View style={styles.reviewCard}>
    <Text style={styles.cardTitle}>{title}</Text>
    {review ? (
      <>
        <View style={styles.ratingRow}>
          <Text style={styles.ratingNumber}>{Number(review.rating).toFixed(1)}</Text>
          <RatingStars rating={review.rating} />
        </View>
        <Text style={styles.reviewComment}>
          {getReviewComment(review) || "لم تتم إضافة تعليق."}
        </Text>
      </>
    ) : (
      <Text style={styles.emptyReview}>لم يُضف هذا الطرف تقييماً بعد.</Text>
    )}
  </View>
);

const ReviewListCard = ({ review }) => (
  <View style={styles.reviewCard}>
    <View style={styles.ratingRow}>
      <Text style={styles.ratingNumber}>{Number(review.rating || 0).toFixed(1)}</Text>
      <RatingStars rating={review.rating} size={17} />
    </View>
    <Text style={styles.reviewComment}>
      {getReviewComment(review) || "لم تتم إضافة تعليق."}
    </Text>
  </View>
);

export default function BookingReviewsScreen({ navigation, route }) {
  const { user, isStylist } = useAuth();
  const { showAlert } = useAppAlert();

  const userId = user?._id || user?.id;
  const { bookingId, clientId } = route?.params || {};
  const isClientReviewList = Boolean(clientId);

  const [reviews, setReviews] = useState([]);
  const [publicSummary, setPublicSummary] = useState(null);
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (isClientReviewList) {
        const response = await getClientPublicReviews(clientId);
        const data = unwrap(response);
        setReviews(getReviewList(data));
        setPublicSummary(getRatingSummary(data, data));
        return;
      }

      if (!bookingId) {
        throw new Error("معرّف الحجز غير متوفر.");
      }
      const [bookingResult, reviewsResult] = await Promise.allSettled([
        getBookingDetails(bookingId),
        getBookingReviews(bookingId),
      ]);
      if (bookingResult.status === "rejected") throw bookingResult.reason;
      if (
        reviewsResult.status === "rejected" &&
        reviewsResult.reason?.response?.status !== 404
      ) {
        throw reviewsResult.reason;
      }

      setBooking(unwrap(bookingResult.value)?.booking || unwrap(bookingResult.value));
      setPublicSummary(null);
      setReviews(
        reviewsResult.status === "fulfilled"
          ? getBookingReviewRecords(reviewsResult.value)
          : []
      );
    } catch (loadError) {
      setError(
        getArabicErrorMessage(loadError, "تعذر تحميل التقييمات. يرجى المحاولة مرة واحدة.")
      );
    } finally {
      setLoading(false);
    }
  }, [bookingId, clientId, isClientReviewList]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // تصفية التقييمات بحيث يرى كل طرف ما يخصه فقط
  const clientReview = useMemo(() => {
    // تقييم العميل للمنسق (يظهر في صفحة المرافق/المنسق)
    return reviews.find((review) => getReviewDirection(review) === "client") || null;
  }, [reviews]);

  const stylistReview = useMemo(() => {
    // تقييم المنسق للعميل (يظهر في بروفايل العميل)
    return reviews.find((review) => getReviewDirection(review) === "stylist") || null;
  }, [reviews]);

  const hasSubmittedReview = reviews.some(
    (review) =>
      (userId && getReviewAuthorId(review) === String(userId)) ||
      getReviewDirection(review) === (isStylist ? "stylist" : "client")
  );
  const isCompleted =
    ["completed", "fulfilled"].includes(getBookingStatus(booking)) ||
    Boolean(booking?.completedAt);
  const ratingSummary = useMemo(() => {
    const calculated = calculateRatingSummary(reviews);
    const published = publicSummary ? getRatingSummary(publicSummary) : {};
    return {
      averageRating: calculated.averageRating ?? published.averageRating ?? null,
      totalReviews: Math.max(calculated.totalReviews, published.totalReviews || 0),
    };
  }, [publicSummary, reviews]);

  const handleSubmit = async () => {
    if (!bookingId || !isCompleted || hasSubmittedReview || submitting) return;
    if (!comment.trim()) {
      showAlert("أضف تعليقاً", "يرجى كتابة ملاحظاتك قبل إرسال التقييم.", {
        type: "warning",
      });
      return;
    }

    setSubmitting(true);
    try {
      await submitBookingReview(bookingId, { rating, comment: comment.trim() });
      setComment("");
      await loadData();
      showAlert("تم إرسال التقييم", "شكراً لمشاركة تجربتك.", {
        type: "success",
      });
    } catch (submitError) {
      showAlert(
        "تعذر إرسال التقييم",
        getArabicErrorMessage(submitError, "يرجى المحاولة مرة أخرى."),
        { type: "error" }
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-forward" size={21} color={COLORS.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isClientReviewList ? "تقييمات العميل" : "تقييمات الجلسة"}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.stateText}>جارٍ تحميل التقييمات...</Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={loadData}>
              <Text style={styles.retryText}>إعادة المحاولة</Text>
            </TouchableOpacity>
          </View>
        ) : isClientReviewList ? (
          <>
            <View style={styles.summaryCard}>
              <Ionicons name="star" size={22} color={COLORS.gold} />
              <Text style={styles.summaryRating}>
                {ratingSummary.averageRating == null
                  ? "جديد"
                  : ratingSummary.averageRating.toFixed(1)}
              </Text>
              <Text style={styles.summaryCount}>({ratingSummary.totalReviews} تقييم)</Text>
            </View>
            {reviews.length ? (
              reviews.map((review, index) => (
                <ReviewListCard
                  key={review._id || review.id || index}
                  review={review}
                />
              ))
            ) : (
              <Text style={styles.stateText}>لا توجد تقييمات منشورة لهذا العميل بعد.</Text>
            )}
          </>
        ) : (
          <>
            {/* إذا كان المستخدم الحالي هو المرافق، يرى تقييم العميل له فقط. إذا كان عميلاً، يرى تقييم المرافق له في مكانه المخصص */}
            {isStylist ? (
              <ReviewCard title="تقييم العميل لك" review={clientReview} />
            ) : (
              <>
                <ReviewCard title="تقييم المنسق لك" review={stylistReview} />
                <ReviewCard title="تقييمك للمنسق" review={clientReview} />
              </>
            )}

            {isCompleted && !hasSubmittedReview ? (
              <View style={styles.formCard}>
                <Text style={styles.cardTitle}>
                  {isStylist ? "قيّم تجربتك مع العميل" : "قيّم تجربتك مع المنسق"}
                </Text>
                <Text style={styles.formHint}>اختر تقييماً من نجمة إلى خمس نجوم</Text>
                <View style={styles.inputStars}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity
                      key={star}
                      onPress={() => setRating(star)}
                      accessibilityRole="button"
                      accessibilityLabel={`${star} من 5`}
                    >
                      <Ionicons
                        name={star <= rating ? "star" : "star-outline"}
                        size={31}
                        color={COLORS.gold}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={styles.commentInput}
                  value={comment}
                  onChangeText={setComment}
                  placeholder="اكتب ملاحظاتك عن الجلسة..."
                  placeholderTextColor="#A89F97"
                  multiline
                  textAlign="right"
                  textAlignVertical="top"
                />
                <TouchableOpacity
                  style={[styles.submitButton, submitting && styles.disabledButton]}
                  onPress={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitButtonText}>إرسال التقييم</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    minHeight: 58,
    paddingHorizontal: 18,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: COLORS.primaryLight,
  },
  headerTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  headerSpacer: { width: 38 },
  content: { padding: 18, gap: 12, paddingBottom: 36 },
  centerState: { flex: 1, minHeight: 240, alignItems: "center", justifyContent: "center", gap: 12 },
  stateText: { color: COLORS.muted, fontSize: 14, lineHeight: 22, textAlign: "center" },
  reviewCard: {
    padding: 17,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    gap: 10,
  },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800", textAlign: "right" },
  ratingRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  starsRow: { flexDirection: "row-reverse", alignItems: "center", gap: 2 },
  ratingNumber: { color: COLORS.gold, fontSize: 16, fontWeight: "800" },
  reviewComment: { color: COLORS.muted, fontSize: 13, lineHeight: 21, textAlign: "right" },
  emptyReview: { color: COLORS.muted, fontSize: 13, textAlign: "right" },
  formCard: {
    padding: 17,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.card,
    gap: 12,
  },
  formHint: { color: COLORS.muted, fontSize: 12, textAlign: "right" },
  inputStars: { flexDirection: "row-reverse", justifyContent: "center", gap: 9, paddingVertical: 5 },
  commentInput: {
    minHeight: 110,
    padding: 13,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
    backgroundColor: "#FFFEFD",
    fontSize: 13,
  },
  submitButton: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  submitButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  disabledButton: { opacity: 0.6 },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  retryText: { color: "#FFFFFF", fontWeight: "700" },
  summaryCard: {
    padding: 16,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
  },
  summaryRating: { color: COLORS.text, fontWeight: "900", fontSize: 20 },
  summaryCount: { color: COLORS.muted, fontSize: 12 },
});