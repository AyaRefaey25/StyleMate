import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../styles/theme';

export default function RestaurantCard({ restaurant, onPress }) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      <View style={styles.header}>
        <Text style={styles.name}>{restaurant.name}</Text>
        <View style={styles.ratingContainer}>
          <Ionicons name="star" size={16} color="#eadea0" />
          <Text style={styles.rating}>{restaurant.rating}</Text>
        </View>
      </View>
      
      <Text style={styles.address}>{restaurant.address}</Text>
      
      <View style={styles.footer}>
        <View style={styles.infoItem}>
          <Ionicons name="time-outline" size={14} color={colors.primary} />
          <Text style={styles.infoText}>{restaurant.deliveryTime} دقيقة</Text>
        </View>
        <View style={styles.infoItem}>
          <Ionicons name="bicycle-outline" size={14} color={colors.primary} />
          <Text style={styles.infoText}>توصيل: {restaurant.deliveryFee} ريال</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 15,
    marginHorizontal: 15,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  name: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    flex: 1,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightGray,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  rating: {
    marginLeft: 5,
    fontWeight: 'bold',
    color: colors.text,
    fontSize: 14,
  },
  address: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 10,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoText: {
    marginLeft: 6,
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
});
