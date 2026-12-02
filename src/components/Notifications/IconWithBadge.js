import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppColors } from "../../styles/colors";

export function IconWithBadge({ children, count = 0, showDotOnly = true }) {
  const hasBadge = count > 0;

  return (
    <View style={styles.badgeWrapper}>
      {children}
      {hasBadge && (
        <View style={showDotOnly ? styles.redDot : styles.countBadge}>
          {!showDotOnly && (
            <Text style={styles.countText}>{count > 99 ? "+99" : count}</Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badgeWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  redDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444', // أحمر تنبيه صريح
    borderWidth: 1.5,
    borderColor: AppColors.white,
  },
  countBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: AppColors.white,
  },
  countText: {
    color: AppColors.white,
    fontSize: 9,
    fontWeight: '900',
  },
});