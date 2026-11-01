# تقرير مشكلة المصادقة والتوجيه بعد التسجيل

## ملخص المشكلة

كانت المشكلة تظهر في مسار التسجيل أو تسجيل الدخول عند الانتقال بين:

`RegisterScreen -> OTPScreen -> PhoneNumberScreen -> VerificationScreen`

وكانت الأعراض الأساسية:

- طلب `POST /api/v1/uploads/kyc-documents` يرجع `401 Unauthorized`.
- التطبيق يطلب `/api/v1/users/me` في وقت مبكر، قبل اكتمال تأكيد البريد الإلكتروني.
- المستخدم قد ينتقل إلى الواجهة الرئيسية أو إلى مسار onboarding في وقت غير صحيح.
- ظهر في السجل مستخدم بدور `companion` مع `onboardingComplete: false`، فتم توجيهه إلى صفحة رقم الهاتف.
- صفحة رقم الهاتف قد تبدو متوقفة لأن زر المتابعة لا يعمل إلا بعد إدخال رقم الهاتف والمدينة والعنوان.

## مسار التوكن

العميل يستخدم Axios instance في:

`src/liv/axios.js`

ويضيف interceptor يقرأ `accessToken` من:

`src/liv/tokenStorage.js`

ثم يرسل:

`Authorization: Bearer <accessToken>`

أما رفع الصور فيتم من:

`src/api/users.js`

من خلال:

`POST /uploads/kyc-documents`

## سبب 401 المحتمل

السبب الأساسي الذي تم تتبعه كان اختلاف أسماء ومواضع التوكن بين الرد القادم من backend وبين الدوال التي تحفظه.

بعض أجزاء الواجهة كانت تبحث عن:

- `response.data.token`
- `response.data.accessToken`
- `response.token`
- `response.accessToken`

بينما كان `AuthContext.loginWithApiUser` يعتمد على `accessToken` ويتطلب أحيانًا وجود `refreshToken` أيضًا.

في حالة أن OTP يرجع التوكن داخل:

`response.data.data.token`

أو يرجع `token` فقط بدون refresh token، فإن التوكن قد لا يصل إلى التخزين. وعندها يقرأ interceptor قيمة فارغة، فيخرج الطلب بدون Authorization ويعيد backend الخطأ 401.

## مشكلة multipart

`imageUpload` يستخدم `axiosInstance` وليس `axios` الخام، لذلك interceptor يجب أن يعمل.

لكن تمرير config مثل:

```js
headers: {
  "Content-Type": "multipart/form-data"
}
```

قد يسبب التباسًا عند دمجه مع headers أخرى، خصوصًا إذا تم الاعتماد على default headers فقط. لذلك كان المقترح أن يقرأ `imageUpload` التوكن مباشرة من `tokenStorage` ويرسله في نفس config:

```js
headers: {
  "Content-Type": "multipart/form-data",
  Authorization: `Bearer ${accessToken}`,
}
```

ولا بد من التحقق من عدم وجود قيمة فارغة قبل إرسال الطلب.

## مشكلة التسجيل قبل OTP

تسجيل الحساب لا يعني أن المستخدم أصبح authenticated بالكامل. في التسجيل يجب أن يكون البريد في حالة pending إلى أن ينجح OTP.

إذا قامت شاشة التسجيل باستدعاء `loginWithApiUser` مباشرة بعد `register`، فقد يحدث التالي:

1. حفظ توكن التسجيل قبل تأكيد البريد.
2. استدعاء `/users/me` قبل أن يسمح backend بذلك.
3. وصول 401.
4. ضبط `user` بطريقة ناقصة أو توجيهه للواجهة الرئيسية.

السلوك الصحيح هو:

1. إرسال `POST /auth/register`.
2. عدم ضبط المستخدم كمستخدم authenticated.
3. الانتقال إلى `OTP` مع البريد:

```js
navigation.navigate("OTP", { email: cleanEmail });
```

4. بعد نجاح OTP فقط يتم استخراج access token وحفظه.
5. بعد ذلك يمكن طلب `/users/me` أو الانتقال إلى بقية onboarding.

## مشكلة RootNavigator

`RootNavigator` يعتمد على قيم مثل:

- `user.role`
- `user.isEmailVerified`
- `user.onboardingComplete`

إذا تم تعيين `user` قبل اكتمال OTP، أو تم بناء user من response غير صحيح، قد تكون هذه القيم `undefined` أو `false`، فيحدث توجيه غير صحيح.

يجب أن تكون القاعدة:

- لا يوجد access token صالح: لا يوجد session مستخدم.
- بريد غير مؤكد: لا يتم اعتباره authenticated كاملًا.
- بريد مؤكد و onboarding غير مكتمل: يذهب إلى مسار onboarding.
- بريد مؤكد و onboarding مكتمل: يذهب إلى tabs الخاصة بالدور.

## سبب ظهور صفحة الموبايل

عندما ظهر السجل:

```text
user role: companion
onboardingComplete: false
```

فهذا يعني أن RootNavigator اعتبر أن المستخدم موثق أو مسجل، لكنه لم يكمل onboarding. لذلك تم توجيهه إلى `PhoneNumberScreen`.

هذه الصفحة تتطلب عادةً:

- رقم هاتف صحيح.
- مدينة.
- عنوان تفصيلي.

إذا كان زر المتابعة disabled، فهذا ليس طلب شبكة؛ بل شرط validation محلي لم يكتمل.

## نقاط يجب فحصها في backend

يجب مقارنة الكود مع backend والتأكد من الآتي:

1. اسم الحقل الفعلي للتوكن: `token` أم `accessToken`.
2. هل التوكن داخل `data` أم `data.data`.
3. هل endpoint `/auth/verify-email` يرجع refresh token أم access token فقط.
4. هل `authMiddleware` يبحث عن header اسمه `Authorization` بحروفه المعتادة.
5. هل الصيغة المطلوبة هي حرفيًا:

```text
Authorization: Bearer <token>
```

6. هل `/users/me` يسمح للمستخدم بعد OTP مباشرة.
7. هل `onboardingComplete` و `isEmailVerified` يتم إرجاعهما من `/users/me` بنفس الأسماء.
8. هل backend يعتبر `stylist` و `companion` نفس الدور أم يحتاج mapping مختلف.

## اختبار عملي مقترح

قبل رفع مستندات KYC، يجب تسجيل القيم التالية بدون طباعة التوكن كاملًا في بيئة production:

```js
const token = await getAccessToken();
console.log("Has access token:", Boolean(token));
console.log("Token prefix:", token?.slice(0, 12));
```

ثم فحص Network request والتأكد من وجود:

```text
Authorization: Bearer ey...
```

إذا كانت القيمة موجودة في التطبيق وغير موجودة في Network request، فالمشكلة في Axios/config أو proxy.

إذا لم تكن موجودة في التطبيق، فالمشكلة في OTP response extraction أو tokenStorage.

إذا كانت موجودة في Network request والbackend يرجع 401، فالمشكلة في صلاحية التوكن أو secret/issuer/audience أو middleware في backend.

## الخلاصة

المشكلة ليست في رفع الملف نفسه فقط. المسار كله يعتمد على انتقال access token بشكل صحيح بعد OTP، وعدم اعتبار التسجيل authentication قبل التحقق، ثم استخدام role و onboarding state بشكل صحيح في RootNavigator.

أي إصلاح نهائي يجب أن يبدأ من response الحقيقي القادم من backend، ثم يثبت أن:

`verifyEmail response -> saveTokens -> getAccessToken -> Authorization header -> authMiddleware`

يعمل بدون أي حلقة أو fallback يخفي الخطأ.
