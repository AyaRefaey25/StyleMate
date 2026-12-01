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
  pending: { label: "عرضك في انتظار رد العميل", color: "#B45309", bg: "#FEF3C7", icon: "time-outline" },
  accepted: { label: "تم قبول عرضك", color: "#166534", bg: "#DCFCE7", icon: "checkmark-circle-outline" },
  rejected: { label: "رفض العميل عرضك", color: "#B91C1C", bg: "#FEE2E2", icon: "close-circle-outline" },
  withdrawn: { label: "سحبتِ عرضك", color: "#6B7280", bg: "#F3F4F6", icon: "arrow-undo-outline" },
  expired: { label: "انتهت صلاحية عرضك", color: "#6B7280", bg: "#F3F4F6", icon: "hourglass-outline" },
  closedOther: { label: "تم قبول عرض مرافق آخر", color: "#6B7280", bg: "#F3F4F6", icon: "lock-closed-outline" },
  closedCancelled: { label: "ألغى العميل هذا الطلب", color: "#6B7280", bg: "#F3F4F6", icon: "ban-outline" },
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
