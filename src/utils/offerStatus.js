import { AppColors } from "../styles/colors";
/**
 * حالة عرض المرافق على طلب معيّن: النص اللي يظهر بدل زرار "تقديم عرض"، ولونه، وأيقونته.
 *
 * حالات العرض في السيرفر:
 *   PENDING   مستني رد العميل
 *   ACCEPTED  العميل قبله
 *   REJECTED  العميل رفضه
 *   WITHDRAWN المرافق سحبه
 *   EXPIRED   انتهت صلاحيته
 *   CLOSED    اتقفل: يا إما العميل قبل عرض مرافق تاني، يا إما لغى الطلب
 *
 * السيرفر بيسمح بعرض واحد "شغال" (PENDING أو ACCEPTED) على نفس الطلب.
 * فلو العرض اتسحب أو انتهى والطلب لسه مفتوح، المرافق يقدر يقدّم عرض جديد (canSendNew).
 */
const STATUS_INFO = {
  pending: { label: "عرضك في انتظار رد العميل", color: AppColors.warning, bg: AppColors.warningSoft, icon: "time-outline" },
  accepted: { label: "تم قبول عرضك", color: "#166534", bg: AppColors.successSoft, icon: "checkmark-circle-outline" },
  rejected: { label: "رفض العميل عرضك", color: AppColors.dangerDark, bg: AppColors.dangerSoft, icon: "close-circle-outline" },
  withdrawn: { label: "سحبتِ عرضك", color: AppColors.gray500, bg: AppColors.gray100, icon: "arrow-undo-outline" },
  expired: { label: "انتهت صلاحية عرضك", color: AppColors.gray500, bg: AppColors.gray100, icon: "hourglass-outline" },
  closedOther: { label: "تم قبول عرض مرافق آخر", color: AppColors.gray500, bg: AppColors.gray100, icon: "lock-closed-outline" },
  closedCancelled: { label: "ألغى العميل هذا الطلب", color: AppColors.gray500, bg: AppColors.gray100, icon: "ban-outline" },
};

export function getMyOfferStatus(offer) {
  if (!offer) return null;
  const status = String(offer.status || "pending").toLowerCase();
  const requestStatus = String(offer.request?.status || "").toLowerCase();

  let info;
  if (status === "closed") {
    info = requestStatus === "cancelled" ? STATUS_INFO.closedCancelled : STATUS_INFO.closedOther;
  } else {
    info = STATUS_INFO[status] || STATUS_INFO.pending;
  }

  const canSendNew = (status === "withdrawn" || status === "expired") && requestStatus === "open";
  return { ...info, canSendNew };
}
