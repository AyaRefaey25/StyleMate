import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../styles/theme';

export default function CTABanner({ onPostRequestPress }) {
  return (
    <View style={styles.container}>
      <View style={styles.banner}>
        <View style={styles.content}>
          <Text style={styles.mainText}>
            Post a request & get offers from top stylists
          </Text>
          <Text style={styles.subText}>
            It's free and it only takes a minute!
          </Text>
        </View>

        <TouchableOpacity
          style={styles.button}
          onPress={onPostRequestPress}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>Post Request</Text>
          <Ionicons name="arrow-forward" size={16} color={colors.white} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    backgroundColor: colors.offWhite,
  },
  banner: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: spacing.xl,
    alignItems: 'center',
    boxShadow: '0px 2px 8px rgba(0,0,0,0.08)',
  },
  content: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  mainText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subText: {
    fontSize: 13,
    color: colors.primaryLight,
    textAlign: 'center',
  },
  button: {
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: 14,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.2)',
    width: '100%',
  },
  buttonText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 15,
  },
});
