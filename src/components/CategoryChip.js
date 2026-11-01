import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';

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
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#EDE8E3',
  },
  label: {
    fontSize: 13,
    writingDirection: 'rtl',
  },
  activeLabel: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  inactiveLabel: {
    color: '#888888',
    fontWeight: '500',
  },
});
