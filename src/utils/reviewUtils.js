const unwrapReviewPayload = (payload) => {
  let current = payload;
  for (let depth = 0; depth < 3; depth += 1) {
    if (!current || typeof current !== "object" || Array.isArray(current)) break;
    if (Array.isArray(current.reviews) || Array.isArray(current.items)) break;
    if (current.data && typeof current.data === "object") {
      current = current.data;
      continue;
    }
    break;
  }
  return current;
};

export const getReviewList = (payload) => {
  if (Array.isArray(payload)) return payload;
  const data = unwrapReviewPayload(payload);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.reviews)) return data.reviews;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data?.reviews)) return data.data.reviews;
  if (Array.isArray(data?.data?.items)) return data.data.items;
  return [];
};

export const getReviewAuthorName = (review, fallback = "عميل موثق") =>
  review?.reviewer?.name ||
  review?.reviewerId?.name ||
  review?.client?.name ||
  review?.clientId?.name ||
  review?.user?.name ||
  review?.userId?.name ||
  review?.author?.name ||
  review?.reviewerName ||
  review?.clientName ||
  fallback;

export const getReviewComment = (review) =>
  review?.comment || review?.text || review?.feedback || "";

export const getReviewDate = (review) =>
  review?.createdAt || review?.reviewDate || review?.date || null;

export const getRatingStarName = (rating, star) => {
  const value = Number(rating);
  if (!Number.isFinite(value) || value <= 0) return "star-outline";
  if (value >= star) return "star";
  if (value >= star - 0.5) return "star-half";
  return "star-outline";
};

export const calculateRatingSummary = (reviews = []) => {
  const list = Array.isArray(reviews) ? reviews : getReviewList(reviews);
  const ratings = list.map((review) => Number(review?.rating));
  const hasValidRatings =
    list.length > 0 &&
    ratings.every((rating) => Number.isFinite(rating) && rating >= 1 && rating <= 5);

  return {
    averageRating: hasValidRatings
      ? ratings.reduce((sum, rating) => sum + rating, 0) / list.length
      : null,
    totalReviews: list.length,
  };
};

const firstValidRating = (...values) => {
  for (const value of values) {
    const rating = Number(value);
    if (value !== null && value !== undefined && value !== "" && Number.isFinite(rating) && rating >= 0 && rating <= 5) {
      return rating;
    }
  }
  return null;
};

export const getRatingSummary = (provider = {}, reviewPayload = null) => {
  const providerData = unwrapReviewPayload(provider);
  const reviewSource = reviewPayload ?? provider.reviews ?? provider.reviewData;
  const reviewData = unwrapReviewPayload(reviewPayload ?? provider);
  const reviews = getReviewList(reviewSource);
  const countValues = [
    provider.totalReviews,
    provider.totalReviewsCount,
    provider.reviewsCount,
    provider.reviewCount,
    provider.ratingCount,
    provider.reviews,
    providerData?.totalReviews,
    providerData?.totalReviewsCount,
    providerData?.reviewsCount,
    providerData?.reviewCount,
    providerData?.ratingCount,
    providerData?.reviews,
    reviewData?.totalReviews,
    reviewData?.totalReviewsCount,
    reviewData?.reviewsCount,
    reviewData?.reviewCount,
    reviewData?.ratingCount,
    reviewData?.reviews,
    reviewData?.pagination?.total,
    reviewData?.meta?.total,
    reviewData?.total
  ]
    .map(Number)
    .filter((count) => Number.isFinite(count) && count >= 0);
  const totalReviews = countValues.length ? Math.max(...countValues) : 0;
  const reviewCount = Math.max(totalReviews, reviews.length);

  const aggregateRating = firstValidRating(
    provider.averageRating,
    provider.avgRating,
    provider.ratingAverage,
    provider.stats?.averageRating,
    providerData?.averageRating,
    providerData?.avgRating,
    providerData?.ratingAverage,
    providerData?.stats?.averageRating,
    reviewData?.averageRating,
    reviewData?.avgRating,
    reviewData?.ratingAverage,
    reviewData?.stats?.averageRating
  );
  const ratingSum = [
    provider.totalRatingSum,
    provider.ratingSum,
    provider.stats?.totalRatingSum,
    provider.stats?.ratingSum,
    providerData?.totalRatingSum,
    providerData?.ratingSum,
    providerData?.stats?.totalRatingSum,
    providerData?.stats?.ratingSum,
    reviewData?.totalRatingSum,
    reviewData?.ratingSum,
    reviewData?.stats?.totalRatingSum,
    reviewData?.stats?.ratingSum,
  ].map(Number).find((sum) => Number.isFinite(sum) && sum >= 0);
  const calculatedSummary = calculateRatingSummary(reviews);
  const averageFromSum =
    ratingSum !== undefined && totalReviews > 0
      ? firstValidRating(ratingSum / totalReviews)
      : null;

  return {
    averageRating:
      reviewCount === 0
        ? null
        : calculatedSummary.averageRating ?? averageFromSum ?? aggregateRating,
    totalReviews: reviewCount,
  };
};

export const formatAverageRating = (rating) => {
  const value = Number(rating);
  return Number.isFinite(value) && value > 0 ? value.toFixed(1) : "جديد";
};
