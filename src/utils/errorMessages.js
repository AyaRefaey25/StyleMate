/**
 * بتحوّل أي خطأ جاي من السيرفر لرسالة عربي مفهومة لليوزر.
 * ممنوع نعرض لليوزر: كلام إنجليزي، أو رقم الخطأ (429)، أو كلام تقني زي IP.
 *
 * الاستخدام:
 *   catch (err) { showAlert("فشل إرسال الطلب", getArabicErrorMessage(err, "تعذر إرسال الطلب.")); }
 *   الرسالة التانية (fallback) بتظهر لو مفيش رسالة أدق منها.
 */

// رسايل السيرفر الإنجليزي اللي اليوزر ممكن يشوفها، وترجمتها.
// بندوّر بجزء من الجملة (مش الجملة كلها)، عشان لو السيرفر غيّر كلمة صغيرة تفضل الترجمة شغالة.
const KNOWN_MESSAGES = [
  // تسجيل الدخول والرموز
  [/invalid credentials/i, "البريد الإلكتروني أو كلمة المرور غير صحيحة."],
  [/invalid or expired otp/i, "الرمز غير صحيح أو منتهي الصلاحية."],
  [/account not verified/i, "الحساب لم يُفعَّل بعد. افتح بريدك وأدخل رمز التفعيل."],
  [/account suspended/i, "تم إيقاف هذا الحساب. تواصل مع الدعم."],
  [/identity must be verified/i, "يجب توثيق هويتك أولاً."],
  // الحجز والجلسة
  [/check-in is not permitted until/i, "لا يمكن تسجيل الحضور قبل الموعد بأكثر من 30 دقيقة."],
  [/check-in is closed/i, "انتهى وقت تسجيل الحضور لأن موعد الجلسة انتهى."],
  [/cannot cancel after check-in/i, "لا يمكن إلغاء الحجز بعد تسجيل الحضور. انتظر الطرف الآخر، أو أبلغ عن عدم حضوره بعد انتهاء المهلة."],
  [/cannot cancel a session already in progress/i, "لا يمكن إلغاء جلسة بدأت بالفعل. أكّد انتهاء الخدمة أو افتح نزاعاً."],
  [/disputed bookings must be resolved/i, "هذا الحجز عليه نزاع، والإدارة هي التي تحسمه."],
  [/cash payment must be verified before completing/i, "يجب تأكيد الدفع النقدي قبل تأكيد انتهاء الخدمة."],
  [/invalid cash otp/i, "رمز الدفع غير صحيح."],
  [/cash payment has already been verified/i, "تم تأكيد الدفع لهذا الحجز من قبل."],
  [/session must be in-progress/i, "لا يمكن تأكيد الدفع إلا بعد بدء الجلسة."],
  // التقييم
  [/reviews can only be submitted for completed/i, "يمكن التقييم بعد اكتمال الحجز فقط."],
  [/14-day window/i, "انتهت مدة التقييم (14 يوماً من الحجز)."],
  [/already submitted a review/i, "قيّمت هذا الحجز من قبل."],
];

// رسالة لكل رقم خطأ (status code) معروف
const STATUS_MESSAGES = {
  401: "انتهت جلستك، سجّل الدخول مرة أخرى.",
  403: "ليس لديك صلاحية لتنفيذ هذا الإجراء.",
  404: "البيانات المطلوبة غير موجودة.",
  409: "هذا الإجراء تم من قبل أو يتعارض مع بيانات موجودة.",
  429: "تم إرسال طلبات كثيرة في وقت قصير. انتظر بضع دقائق ثم حاول مرة أخرى.",
};

const SERVER_ERROR = "الخادم يواجه مشكلة مؤقتة، حاول مرة أخرى بعد قليل.";
const NETWORK_ERROR = "تعذر الاتصال بالإنترنت، تأكد من الاتصال وحاول مرة أخرى.";
const DEFAULT_ERROR = "حدث خطأ غير متوقع، حاول مرة أخرى.";

// هل النص فيه حروف عربي؟ (عشان نعرض رسالة السيرفر لو هي أصلاً عربي)
const isArabic = (text) => typeof text === "string" && /[؀-ۿ]/.test(text);

export function getArabicErrorMessage(err, fallback = DEFAULT_ERROR) {
  // الطلب اتبعت ومفيش رد = مشكلة إنترنت
  if (!err?.response) {
    return err?.request || err?.message === "Network Error" ? NETWORK_ERROR : fallback;
  }

  const status = err.response.status;
  const serverMessage = err.response.data?.message;

  // 429 دايماً رسالتنا احنا، حتى لو السيرفر بعت حاجة (رسالته فيها IP)
  if (status === 429) return STATUS_MESSAGES[429];

  // لو السيرفر كاتب رسالة عربي، هي غالباً أدق من رسالتنا العامة
  if (isArabic(serverMessage)) return serverMessage;

  // رسالة إنجليزي معروفة؟ نعرض ترجمتها (قبل رقم الخطأ: الباسورد الغلط مثلاً بيرجع 401)
  const known = KNOWN_MESSAGES.find(([pattern]) => pattern.test(serverMessage || ""));
  if (known) return known[1];

  if (STATUS_MESSAGES[status]) return STATUS_MESSAGES[status];
  if (status >= 500) return SERVER_ERROR;

  // 400 وغيره: رسالة الشاشة نفسها أدق من رسالة عامة
  return fallback;
}
