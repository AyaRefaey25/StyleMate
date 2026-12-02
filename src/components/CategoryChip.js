import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { AppColors } from "../styles/colors";

export default function CategoryChip({ label, active, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      style={[styles.chip, active ? styles.activeChip : styles.inactiveChip]}
    >
      <Text style={[styles.label, active ? styles.activeLabel : styles.inactiveLabel]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 25,
    marginRight: 10,
    minHeight: 42,
    justifyContent: 'center',
  },
  activeChip: {
    backgroundColor: '#CF93CC',
  },
  inactiveChip: {
    backgroundColor: AppColors.white,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  label: {
    fontSize: 13,
    writingDirection: 'rtl',
  },
  activeLabel: {
    color: AppColors.white,
    fontWeight: '700',
  },
  inactiveLabel: {
    color: AppColors.textSubtle,
    fontWeight: '500',
  },
});
