import React, { useContext, useRef } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
// خط IBM Plex Sans Arabic (تجربة التصميم الجديد).
// بنستورد كل وزن من فولدره لوحده، عشان التطبيق يشيل الـ 4 أوزان اللي بنستخدمها بس (مش الـ 7)
import { useFonts } from 'expo-font';
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';

import RootNavigator from './src/navigation/RootNavigator';
import AuthProvider, { AuthContext } from './src/context/AuthContext';
import { AlertProvider } from './src/context/AlertContext';
import { PlannerProvider } from './src/context/PlannerContext';
import { BookingProvider } from './src/context/BookingContext';
import {
  NotificationProvider,
  useNotification,
} from './src/context/NotificationContext';

function ChatMessageBanner({ navigationRef }) {
  const insets = useSafeAreaInsets();
  const { user } = useContext(AuthContext);
  const { chatMessageBanner, dismissChatMessageBanner } = useNotification();
  if (!chatMessageBanner) return null;

  const openConversation = () => {
    dismissChatMessageBanner();
    const params = {
      conversationId: chatMessageBanner.conversationId,
      bookingId: chatMessageBanner.bookingId,
      recipientName: chatMessageBanner.senderName,
      recipientAvatar: chatMessageBanner.avatar,
    };

    if (chatMessageBanner.isAIChat) {
      navigationRef.navigate('AIChatScreen', params);
      return;
    }

    const isCompanion = ['stylist', 'companion', 'helper'].includes(
      String(user?.role || '').toLowerCase()
    );
    if (isCompanion) {
      navigationRef.navigate('Messages', {
        screen: 'ChatScreen',
        params,
      });
    } else {
      navigationRef.navigate('MainTabs', {
        screen: 'Messages',
        params: {
          screen: 'ChatScreen',
          params,
        },
      });
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.bannerPosition, { top: insets.top + 8 }]}
    >
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`رسالة من ${chatMessageBanner.senderName}`}
        activeOpacity={0.92}
        onPress={openConversation}
        style={styles.bannerCard}
      >
        {chatMessageBanner.avatar ? (
          <Image source={{ uri: chatMessageBanner.avatar }} style={styles.bannerAvatar} />
        ) : (
          <View style={styles.bannerAvatarFallback}>
            <Ionicons name="person" size={18} color="#7C313D" />
          </View>
        )}
        <View style={styles.bannerCopy}>
          <Text numberOfLines={1} style={styles.bannerSender}>
            {chatMessageBanner.senderName}
          </Text>
          <Text numberOfLines={2} style={styles.bannerPreview}>
            {chatMessageBanner.preview}
          </Text>
        </View>
      </TouchableOpacity>
    </View>
  );
}

export default function App() {
  const navigationRef = useRef(createNavigationContainerRef()).current;
  const [fontsLoaded, fontError] = useFonts({
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
  });

  // نستنى الخط يتحمّل (لحظة بسيطة) عشان الكلام ميظهرش بخط تاني وبعدين يتغير.
  // ولو التحميل فشل، التطبيق يكمّل بالخط العادي بدل ما يفضل فاضي.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <AlertProvider>
        <AuthProvider>
          <BookingProvider>
            <NotificationProvider>
              <PlannerProvider>
                <View style={{ flex: 1 }}>
                  <StatusBar style="dark" />
                  <NavigationContainer ref={navigationRef}>
                    <RootNavigator />
                  </NavigationContainer>
                  <ChatMessageBanner navigationRef={navigationRef} />
                </View>
              </PlannerProvider>
            </NotificationProvider>
          </BookingProvider>
        </AuthProvider>
      </AlertProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bannerPosition: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 10,
  },
  bannerCard: {
    minHeight: 68,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EADFD3',
    borderRadius: 16,
    elevation: 8,
    shadowColor: '#1F1A1B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
  },
  bannerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FBF9F7',
  },
  bannerAvatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FBF9F7',
  },
  bannerCopy: {
    flex: 1,
    marginRight: 11,
  },
  bannerSender: {
    color: '#1F1A1B',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'right',
  },
  bannerPreview: {
    marginTop: 3,
    color: '#7A6E75',
    fontSize: 13,
    textAlign: 'right',
  },
});