import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppColors } from "../styles/colors";

export default function WardrobeCard({ item, isFavorite, onToggleFavorite }) {
  return (
    <View style={styles.card}>
      <View style={styles.imageWrapper}>
        <Image source={{ uri: item.image }} style={styles.image} />
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => onToggleFavorite(item.id)}
          style={[styles.favoriteButton, isFavorite && styles.favoriteActive]}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={20}
            color={isFavorite ? '#CF93CC' : '#444'}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={styles.category}>{item.category}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 160,
    maxWidth: 190,
    backgroundColor: AppColors.white,
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 16,
    marginHorizontal: 8,
    boxShadow: '0px 8px 24px rgba(207,147,204,0.16)',
    elevation: 6,
  },
  imageWrapper: {
    position: 'relative',
    height: 180,
    backgroundColor: AppColors.primarySoft,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  favoriteButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoriteActive: {
    backgroundColor: AppColors.white,
  },
  content: {
    padding: 14,
  },
  name: {
    fontSize: 14,
    fontWeight: '800',
    color: AppColors.text,
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  category: {
    marginTop: 8,
    fontSize: 12,
    color: AppColors.placeholder,
    writingDirection: 'rtl',
    textAlign: 'right',
  },
});
