/**
 * 🎬 ملف App.js - قلب التطبيق
 * 
 * هذا الملف مسؤول عن:
 * 1. إلف البيانات (AuthProvider)
 * 2. إعداد التنقل (NavigationContainer)
 * 3. إعرض الملاح الرئيسي (RootNavigator)
 */

import React from 'react';
// ↑ نحمل مكتبة React
//   هي أساس تطويرنا لـ React Native

import { View } from 'react-native';
// ↑ View = صندوق فارغ نضع فيه الأشياء
//   مثل <div> في HTML

import { NavigationContainer } from '@react-navigation/native';
// ↑ NavigationContainer = "مدير التنقل"
//   بتدير كل الحركة بين الشاشات

import { SafeAreaProvider } from 'react-native-safe-area-context';
// ↑ SafeAreaProvider = يوفر سياق مساحة الأمان لكل التطبيق

import { StatusBar } from 'expo-status-bar';
// ↑ StatusBar = الشريط العلوي (الساعة والـ WiFi)

import RootNavigator from './src/navigation/RootNavigator';
// ↑ RootNavigator = الملاح الرئيسي
//   يقرر: هل تعرض شاشات التسجيل أم شاشات التطبيق؟

import AuthProvider from './src/context/AuthContext';
// ↑ AuthProvider = "مزود المصادقة"
//   يعطي كل الشاشات بيانات المستخدم

import { PlannerProvider } from './src/context/PlannerContext';
import { BookingProvider } from './src/context/BookingContext';
import { NotificationProvider } from './src/context/NotificationContext';




export default function App() {
  // App هي الدالة الرئيسية للتطبيق
  // كل ما الشاشة تتحدث → هذه الدالة تركض من جديد 
  
  return (
    // هذا الـ ريتيرن يقول: "ارسمي هذا على الشاشة"
    
    <AuthProvider>
       <BookingProvider>
  <NotificationProvider>
         <PlannerProvider>
        {/* 
          PlannerProvider = الأب الخاص ببيانات البلانر
          حطيناه هنا جوه AuthProvider
          عشان أي شاشة تحت في الشجرة تقدر توصل
          لبيانات البلانر (bookings, personalEvents, addEvent)
        */}
      <SafeAreaProvider>
        {/* 
          AuthProvider = الأب الأكبر
          كل شيء داخله يقدر يستخدم بيانات المستخدم
          
          SafeAreaProvider = يضمن أن SafeAreaView يعمل بشكل صحيح
        */}

        <View style={{ flex: 1 }}>
          {/* 
            View = صندوق بيملأ الشاشة كاملة
            flex: 1 = يعني: استخدمي كل المساحة المتاحة
          */}
          
          <StatusBar style="light" />
          {/* StatusBar = الشريط العلوي يكون فاتح اللون */}

          <NavigationContainer>
            {/* 
              NavigationContainer = مدير التنقل
              كل الـ Navigators داخله يشتغلون بشكل سليم
            */}
            
            <RootNavigator />
            {/* 
              RootNavigator = الملاح الرئيسي
              هنا يقرر التطبيق:
              -  إذا المستخدم  موجود → عرض التطبيق بعد تسجيل الدخول  وهنا بيظهر دور ال بوتوم تابز (BottomTabs)
              - إذا لا → عرض التسجيل (Auth Screens)
            */}
          </NavigationContainer>

        </View>
      </SafeAreaProvider>
       </PlannerProvider>
         </NotificationProvider>
          </BookingProvider>
    </AuthProvider>
  );
}















