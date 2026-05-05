import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../styles/theme';

export default function HeroBanner({ onChatPress }) {
  return (
    <View style={styles.heroBanner}>
      <View style={styles.textContent}>
        <Text style={styles.title}>Not sure what to wear?</Text>
        <Text style={styles.subtitle}>
          Let our AI stylist choose the perfect look for you
        </Text>
        
        <TouchableOpacity
          style={styles.chatButton}
          onPress={onChatPress}
          activeOpacity={0.85}
        >
          <Text style={styles.chatButtonText}>Chat with AI</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.imageContent}>
        <Ionicons
          name="shirt"
          size={64}
          color={colors.primary}
          style={styles.fashionIcon}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroBanner: {
    backgroundColor: colors.secondary,
    borderRadius: 20,
    padding: spacing.xl,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  textContent: {
    flex: 1,
    marginRight: spacing.lg,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
    lineHeight: 28,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  chatButton: {
    backgroundColor: colors.text,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    alignSelf: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  chatButtonText: {
    color: colors.white,
    fontWeight: '600',
    fontSize: 13,
  },
  imageContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  fashionIcon: {
    opacity: 0.8,
  },
});
