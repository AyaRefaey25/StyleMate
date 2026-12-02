/**
 * بتحوّل أي خطأ جاي من السيرفر لرسالة عربي مفهومة لليوزر.
 * ممنوع نعرض لليوزر: كلام إنجليزي، أو رقم الخطأ (429)، أو كلام تقني زي IP.
 *
 * الاستخدام:
 *   catch (err) { showAlert("فشل إرسال الطلب", getArabicErrorMessage(err, "تعذر إرسال الطلب.")); }
 *   الرسالة التانية (fallback) بتظهر لو مفيش رسالة أدق منها.
 */
import { IS_DEMO } from "../config/appMode";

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
  // الطلبات والعروض
  [/target stylist is not identity-verified/i, "هذا المرافق لم يوثّق هويته بعد، لذلك لا يمكن حجزه حالياً."],
  [/target stylist has not completed onboarding/i, "هذا المرافق لم يُكمل ملفه بعد، لذلك لا يمكن حجزه حالياً."],
  [/no longer open for offers|request is no longer open/i, "هذا الطلب لم يعد متاحاً لتقديم العروض."],
  [/maximum of 1 offer per request/i, "قدّمت عرضاً على هذا الطلب بالفعل."],
  [/offer has expired/i, "انتهت صلاحية هذا العرض."],
  // العرض اتقفل قبل كده (انتهى أو اترفض أو المرافق سحبه)، فمينفعش نقبله أو نستبعده
  [/offer in '?expired'? status/i, "انتهت صلاحية هذا العرض لأن موعد الجلسة فات، فلا يمكن قبوله أو استبعاده."],
  [/offer in '?(rejected|withdrawn|closed)'? status/i, "هذا العرض لم يعد متاحاً."],
  [/cannot (cancel|close) request in/i, "هذا الطلب انتهى بالفعل، ولا يحتاج إلغاء."],
];

// رسايل حدود الباقة (عدد الطلبات أو العروض أو الرسائل). السيرفر بيقول فيها "Upgrade your plan"،
// بس في الديمو مفيش ترقية، فمنقولش لليوزر يرقّي حاجة مش موجودة.
const UPGRADE_HINT = IS_DEMO ? "" : " يمكنك ترقية باقتك من صفحة الباقات.";

// بيطلّع الرقم من رسالة السيرفر: "capacity reached (1)" أو "Your limit is 5/day"
const getLimit = (message) => {
  const match = String(message).match(/\((\d+)\)|limit is (\d+)/i);
  return match ? Number(match[1] || match[2]) : null;
};

function getPlanLimitMessage(serverMessage = "") {
  const limit = getLimit(serverMessage);
  const limitText = limit ? ` (${limit})` : "";

  if (/active request capacity reached/i.test(serverMessage)) {
    return (
      `وصلت للحد الأقصى من الطلبات النشطة في نفس الوقت${limitText}. ` +
      "انتظر رد المرافق على طلبك الحالي، أو ألغِه من «طلباتي» ثم أرسل الطلب الجديد." +
      UPGRADE_HINT
    );
  }
  if (/active offer capacity reached/i.test(serverMessage)) {
    return (
      `وصلت للحد الأقصى من العروض المعلّقة${limitText}. انتظر رد العملاء أو اسحب عرضاً قديماً من «عروضي».` +
      UPGRADE_HINT
    );
  }
  if (/exceeded for requests\.daily/i.test(serverMessage)) {
    return `وصلت للحد اليومي لنشر الطلبات في باقتك${limitText}. يمكنك المحاولة غداً.` + UPGRADE_HINT;
  }
  if (/exceeded for offers\.daily/i.test(serverMessage)) {
    return `وصلت للحد اليومي لإرسال العروض في باقتك${limitText}. يمكنك المحاولة غداً.` + UPGRADE_HINT;
  }
  if (/exceeded for ai\.messages|ai message quota/i.test(serverMessage)) {
    return "انتهت رسائل المنسق الذكي المتاحة في باقتك." + UPGRADE_HINT;
  }
  if (/exceeded for wardrobe/i.test(serverMessage)) {
    return `وصلت للحد الأقصى لقطع الخزانة في باقتك${limitText}.` + UPGRADE_HINT;
  }
  if (/quota|exceeded for/i.test(serverMessage)) {
    return "وصلت للحد المسموح به في باقتك." + UPGRADE_HINT;
  }
  return null;
}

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
const NOT_IN_DEMO = "هذه الميزة غير متاحة في النسخة التجريبية الحالية.";

// هل النص فيه حروف عربي؟ (عشان نعرض رسالة السيرفر لو هي أصلاً عربي)
const isArabic = (text) => typeof text === "string" && /[؀-ۿ]/.test(text);

export function getArabicErrorMessage(err, fallback = DEFAULT_ERROR) {
  // ميزة مش موجودة في النسخة دي (التطبيق نفسه وقّف الطلب، شوفي config/appMode.js)
  if (err?.code === "NOT_IN_APP_MODE") return NOT_IN_DEMO;

  // الطلب اتبعت ومفيش رد = مشكلة إنترنت
  if (!err?.response) {
    return err?.request || err?.message === "Network Error" ? NETWORK_ERROR : fallback;
  }

  const status = err.response.status;
  const serverMessage = err.response.data?.message;

  // حد الباقة (السيرفر بيرجّعه 403 أو 429): رسالة توضّح الحد وإيه اللي اليوزر يقدر يعمله
  const planLimit = getPlanLimitMessage(serverMessage);
  if (planLimit) return planLimit;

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
