import { useState } from "react";
import useFocusRefresh from "./useFocusRefresh";
import { getStylistById } from "../api/stylists";
import { getPublicStylistReviews } from "../api/reviews";
import { getReviewList } from "../utils/reviewUtils";

// استخراج المعرّف كنص صريح لتفادي خطأ [object Object]
const extractSafeId = (val) => {
  if (!val) return null;
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    return val._id || val.id || val.userId || null;
  }
  return String(val);
};

/**
 * بيانات بروفايل المرافق وتقييماته (اتنقلت هنا من HelperPublicProfileScreen
 * عشان الشكل القديم والتصميم الجديد يستخدموا نفس الكود).
 *
 * الاستخدام:
 *   const { stylistProfile, loading, reviews, reviewsLoading } = useStylistProfile(route);
 */
export default function useStylistProfile(route) {
  const passedHelper = route?.params?.helper;
  const rawId = passedHelper?.id || passedHelper?._id || route?.params?.id;
  const stylistId = extractSafeId(rawId);

  const [stylistProfile, setStylistProfile] = useState(passedHelper || null);
  const [loading, setLoading] = useState(!passedHelper && Boolean(stylistId));
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(Boolean(stylistId));

  useFocusRefresh(() => {
    let active = true;
    const loadFullProfile = async () => {
      if (!stylistId) {
        setLoading(false);
        setReviewsLoading(false);
        return;
      }
      setLoading(true);
      setReviewsLoading(true);
      try {
        setReviews([]);
        let profile = passedHelper || null;
        try {
          const response = await getStylistById(stylistId);
          profile = response?.data?.data || response?.data || profile;
        } catch (error) {
          console.log("خطأ في جلب بيانات المرافق العامة:", error?.response?.data || error.message);
        }

        if (profile && active) {
          setStylistProfile(profile);
          const reviewIds = [
            profile?.userId,
            profile?.user?._id,
            profile?.user?.id,
            profile?._id,
            profile?.id,
            stylistId,
          ]
            .map((value) => (typeof value === "object" ? value?._id || value?.id : value))
            .filter((value, index, values) => value && values.indexOf(value) === index);
          for (const revieweeId of reviewIds) {
            try {
              const reviewsResponse = await getPublicStylistReviews(revieweeId, {
                page: 1,
                limit: 100,
              });
              if (active) setReviews(getReviewList(reviewsResponse));
              break;
            } catch (error) {
              console.log("خطأ في جلب تقييمات خبير المظهر:", error?.response?.data || error.message);
            }
          }
        }
      } finally {
        if (active) {
          setLoading(false);
          setReviewsLoading(false);
        }
      }
    };

    loadFullProfile();
    return () => {
      active = false;
    };
  }, [passedHelper, stylistId]);

  return { stylistProfile, loading, reviews, reviewsLoading };
}
