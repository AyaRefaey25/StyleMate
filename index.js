/**
 * 🌟 ملف index.js - نقطة الدخول الأولى للتطبيق
 * 
 * هذا الملف هو أول ملف يُقرأ عندما تشغلي التطبيق.
 * وظيفته الوحيدة: تحميل التطبيق الرئيسي (App.js)
 * 
 * شبه كتاب: الغلاف (index.js) يفتح الصفحة الأولى (App.js)
 */

import { registerRootComponent } from 'expo';
// ↑ registerRootComponent هي دالة من Expo
//   تقول: "يا Expo، هذا هو التطبيق الرئيسي"

import App from './App';
// ↑ نحمل ملف App.js
//   معناه: من نفس المجلد، شيلي ملف اسمه App


/**
 * registerRootComponent(App)
 * 
 * المعني:
 * "تشتغلي يا App، أنتِ البداية!"
 * 
 * لما تركضي التطبيق → Expo تدور عن registerRootComponent
 * → تقول: شغلي App
 * → يعني روح App.js وابدأي من هناك
 */

registerRootComponent(App);
