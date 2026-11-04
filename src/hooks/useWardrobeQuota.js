import { useCallback } from "react";
import { Alert } from "react-native";
import { getMyEntitlements } from "../api/wardrobe";

/**
 * Pull the limit / used count out of the entitlements payload.
 * Adjust the key names here once you confirm the exact Swagger schema.
 * Returns null for a value the server did not provide (= unknown, do NOT guess).
 */
export const parseWardrobeQuota = (res) => {
  const d = res?.data?.data ?? res?.data ?? res ?? {};
  const w = d.wardrobe ?? d.limits?.wardrobe ?? {};
  const entitlements = d.entitlements ?? {};

  const max =
    d["wardrobe.photos.max"] ??
    entitlements["wardrobe.photos.max"] ??
    d.wardrobeLimit ??
    d.maxWardrobeItems ??
    d.maxItems ??
    w.limit ??
    w.max ??
    null;
  const used =
    d.usedWardrobeItems ?? d.wardrobeUsed ?? w.used ?? w.count ?? null;

  return {
    max: typeof max === "number" ? max : null,
    used: typeof used === "number" ? used : null,
  };
};

export const isQuotaError = (error) => error?.response?.status === 429;

export const showQuotaAlert = (max) =>
  Alert.alert(
    "تم بلوغ الحد الأقصى",
    max != null
      ? `باقتك الحالية تسمح بحتى ${max} قطع فقط في خزانة الملابس الرقمية. يرجى الترقية للمتابعة.`
      : "تجاوزت سعة التخزين المسموحة لخزانتك. يرجى الترقية للمتابعة."
  );

/**
 * @param {number|null} serverTotal  total items from GET /wardrobe/categories
 *   (NOT wardrobe.length - the list is paginated/filtered and under-counts)
 */
export default function useWardrobeQuota(serverTotal = null) {
  /**
   * Runs the quota check, then calls launchPickerFn(remaining).
   * remaining is null when the server gave no limit (picker then unrestricted;
   * the server's 429 is still handled by isQuotaError at upload time).
   */
  const withQuotaCheck = useCallback(
    async (launchPickerFn) => {
      let max = null;
      let used = null;

      try {
        const res = await getMyEntitlements();
        ({ max, used } = parseWardrobeQuota(res));
      } catch (error) {
        // Entitlement lookup failed: don't block the user, the server still enforces the limit.
        console.log("Failed to inspect entitlements:", error?.message);
        return launchPickerFn(null);
      }

      const currentCount = used ?? serverTotal ?? 0;

      if (max != null && currentCount >= max) {
        showQuotaAlert(max);
        return;
      }

      const remaining = max != null ? max - currentCount : null;
      return launchPickerFn(remaining);
    },
    [serverTotal]
  );

  return { withQuotaCheck };
}