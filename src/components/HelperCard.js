import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { colors } from '../styles/theme';

export default function HelperCard({ helper, onPress }) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <Image source={{ uri: helper.image }} style={styles.image} />
      <View style={styles.info}> 
        <View style={styles.topRow}>
          <Text style={styles.name}>{helper.name}</Text>
          <Text style={styles.rating}>⭐ {helper.rating}</Text>
        </View>
        <Text style={styles.category}>{helper.category}</Text>
        <View style={styles.bottomRow}>
          <Text style={styles.price}>{helper.price} جنيه / ساعة</Text>
          <Text style={styles.location}>Sohag Mall</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  image: {
    width: 80,
    height: 80,
  },
  info: {
    flex: 1,
    padding: 14,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
    marginRight: 8,
  },
  rating: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  category: {
    color: colors.textSecondary,
    marginTop: 4,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  price: {
    fontWeight: '700',
    color: colors.primary,
  },
  location: {
    color: colors.textLight,
    fontSize: 12,
  },
});
