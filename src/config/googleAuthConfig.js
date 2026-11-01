 // الـ Client IDs مش سر - مسموح تكون في كود الـ Frontend
// (المفتاح السري GOOGLE_CLIENT_SECRET يفضل في الباك إند بس، وميتحطش هنا خالص)

export const GOOGLE_ANDROID_CLIENT_ID =
  "1030952622634-2nv8in7gpt6chginlsamopofandc4ukk.apps.googleusercontent.com";

export const GOOGLE_IOS_CLIENT_ID =
  "1030952622634-jmtho1ehnbhj2qvoteactve5rp3352rg.apps.googleusercontent.com";

// ده الـ "Web Client ID" - محتاجينه لأن إحنا بنفتح على الويب دلوقتي
//  لو مهندس الباك إند معملوش لسه (يعني معندناش Web Client ID منفصل)،
//    هنحتاج نسأله عليه تحديدًا - وضحته في الرسالة تحت الكود
export const GOOGLE_WEB_CLIENT_ID =
  "1030952622634-12rjo0luugmouu90q9iak2a5ldohjh7f.apps.googleusercontent.com";
  