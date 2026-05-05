import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
} from 'react-native';
import { colors } from '../styles/theme';

export default function AuthScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.brandBox}>
        <Text style={styles.brandIcon}>👜</Text>
        <Text style={styles.brandTitle}>Shopping Companion</Text>
        <Text style={styles.brandSubtitle}>اختر المساعد المناسب لجلسة تسوق مميزة</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>ابدأ الآن</Text>
        <Text style={styles.cardDescription}>
        
        </Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => navigation.replace('Main')}
        >
          <Text style={styles.primaryButtonText}>تسجيل الدخول</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => navigation.replace('Main')}
        >
          <Text style={styles.secondaryButtonText}>إنشاء حساب</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>لا يوجد تسجيل دخول حقيقي في هذه النسخة.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 20,
  },
  brandBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text,
  },
  brandSubtitle: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 22,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 10,
    color: colors.text,
  },
  cardDescription: {
    fontSize: 15,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: 22,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  footer: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  footerText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
