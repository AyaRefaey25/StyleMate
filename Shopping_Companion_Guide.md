# دليل تنفيذ تطبيق Shopping Companion (MVP)

## نظرة عامة
تم تحويل تطبيق React Native (Expo) من تطبيق طعام إلى تطبيق **Shopping Companion** - رفيق التسوق الذكي. النسخة MVP تركز على التصميم والتنقل فقط، بدون باك إند أو تسجيل دخول حقيقي.

## الخطوات المنفذة

### 1. تحليل المشروع الحالي
- فحص هيكل المشروع الموجود (تطبيق طعام)
- مراجعة الملفات: `package.json`, `App.js`, `navigation`, `screens`, `components`, `data`
- تحديد الملفات التي تحتاج تحديث مقابل إنشاء ملفات جديدة

### 2. إنشاء نظام التنقل الجديد

#### ملفات التنقل الجديدة:
- `src/navigation/HomeStackNavigator.js` - للانتقال من Home إلى HelperProfile
- `src/navigation/ExploreStackNavigator.js` - للانتقال من Explore إلى HelperProfile

#### تحديث `src/navigation/BottomTabNavigator.js`:
```javascript
// شريط سفلي بـ5 تبويبات: Home, Explore, Chat, Bookings, Profile
// استخدام Stack Navigators للصفحات الرئيسية
```

#### تحديث `App.js`:
```javascript
// إضافة Stack Navigator رئيسي مع:
// - SplashScreen
// - AuthScreen  
// - BottomTabNavigator (Main)
```

### 3. إنشاء الشاشات الجديدة

#### `src/screens/SplashScreen.js`
- شاشة البداية مع شعار ونص
- انتقال تلقائي إلى AuthScreen بعد 1.6 ثانية

#### `src/screens/AuthScreen.js`
- تصميم تسجيل دخول/إنشاء حساب بسيط
- زرين: تسجيل دخول وإنشاء حساب (UI فقط)

#### `src/screens/HomeScreen.js`
- هيدر مع ترحيب وموقع
- شريط بحث
- أقسام المساعدين (Stylist, Bargain Hunter, Social Shopper)
- قائمة أقرب المساعدين (FlatList)
- قسم المميزين (أعلى التقييمات)
- زر CTA: "ابدأ جلسة تسوق"

#### `src/screens/ExploreScreen.js`
- عرض كل المساعدين بـ FlatList
- أزرار فلترة: الكل، ستايلست، خبير عروض، مرافق تسوق

#### `src/screens/HelperProfileScreen.js`
- عرض تفاصيل المساعد: صورة، اسم، تقييم، سعر
- نبذة ومعرض أعمال (أفقي)
- زر "احجز الآن"

#### `src/screens/ChatScreen.js`
- تصميم شات بسيط مع رسائل يمين/يسار
- حقل إدخال وزر إرسال (UI فقط)

#### `src/screens/BookingsScreen.js`
- قائمة حجوزات وهمية
- عرض اسم المساعد، تاريخ، حالة

#### `src/screens/ProfileScreen.js`
- صورة المستخدم، اسم، إيميل
- تفاصيل شخصية
- أزرار سريعة: المفضلة، الإعدادات، الدعم

### 4. إنشاء المكونات القابلة لإعادة الاستخدام

#### `src/components/HelperCard.js`
- كارت عرض المساعد مع صورة، اسم، تقييم، سعر
- تصميم بحواف دائرية وظل خفيف

### 5. إنشاء البيانات الوهمية

#### `src/data/helpersData.json`
```json
{
  "helpers": [
    {
      "id": "1",
      "name": "ليلى سامي",
      "image": "https://images.unsplash.com/photo-...",
      "category": "Stylist",
      "rating": 4.9,
      "price": 120
    },
    // ... المزيد من البيانات
  ]
}
```

### 6. تحديث الملفات الموجودة

#### `src/screens/HomeScreen.js` (تحديث كامل)
- استبدال محتوى تطبيق الطعام بالمحتوى الجديد
- استخدام FlatList بدلاً من ScrollView
- إضافة منطق الفلترة والتنقل

#### `src/screens/ProfileScreen.js` (تحديث كامل)
- تبسيط التصميم ليتناسب مع MVP
- إزالة منطق التعديل المعقد

### 7. إصلاح مشاكل التشغيل

#### تثبيت حزم الويب:
```bash
npx expo install react-dom react-native-web
```

#### تشغيل التطبيق:
```bash
npx expo start --web
```

## هيكل المشروع النهائي

```
src/
├── components/
│   ├── HelperCard.js
│   └── (ملفات أخرى قديمة)
├── data/
│   ├── helpersData.json
│   └── menuData.js (قديم)
├── navigation/
│   ├── BottomTabNavigator.js
│   ├── HomeStackNavigator.js
│   └── ExploreStackNavigator.js
└── screens/
    ├── SplashScreen.js
    ├── AuthScreen.js
    ├── HomeScreen.js
    ├── ExploreScreen.js
    ├── HelperProfileScreen.js
    ├── ChatScreen.js
    ├── BookingsScreen.js
    ├── ProfileScreen.js
    └── (شاشات قديمة)
```

## الميزات المنفذة

✅ **نظام التنقل**: Bottom Tabs + Stack Navigation  
✅ **التصميم**: عصري ونظيف مع حواف دائرية وظلال  
✅ **البيانات الوهمية**: JSON file مع 5 مساعدين  
✅ **المكونات القابلة لإعادة الاستخدام**: HelperCard  
✅ **FlatList**: في HomeScreen و ExploreScreen  
✅ **التنقل بين الصفحات**: Home/Explore → HelperProfile  
✅ **تشغيل على الويب**: مع Expo Web  

## الميزات غير المنفذة (حسب متطلبات MVP)

❌ باك إند  
❌ تسجيل دخول حقيقي  
❌ دفع  
❌ GPS حقيقي  
❌ شات حقيقي  

## كيفية التشغيل

1. تثبيت الحزم:
```bash
npm install
```

2. تشغيل على الويب:
```bash
npx expo start --web
```

3. أو تشغيل عام:
```bash
npx expo start
```
ثم اضغط `w` للويب أو `a` للأندرويد.

## ملاحظات مهمة

- جميع البيانات وهمية ومحلية
- التصميم يستخدم ألوان Expo الافتراضية
- التنقل يعمل بشكل كامل
- التطبيق جاهز للتطوير المستقبلي مع إضافة API

---

تم إنشاء هذا الدليل في 16 أبريل 2026