import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../styles/theme';
import { formatAverageRating, getRatingSummary } from '../utils/reviewUtils';
import { AppColors } from "../styles/colors";

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80';

export default function HorizontalHelperCard({
  helper,
  onPress,
  onFavoritePress,
  isFavorite = false,
}) {
  const [liked, setLiked] = useState(isFavorite);

  const handleFavoritePress = () => {
    setLiked(!liked);
    onFavoritePress?.(helper.id || helper._id, !liked);
  };

  const imageUrl =
    helper?.profileImage ||
    helper?.avatar ||
    helper?.image ||
    helper?.user?.profileImage ||
    DEFAULT_AVATAR;

  const displayLocation =
    typeof helper?.location === 'string'
      ? helper.location
      : helper?.city || helper?.governorate || 'سوهاج';

  const rating = getRatingSummary(helper || {});

  const hourlyPrice = helper?.hourlyRate || helper?.price || 150;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {/* حاوية الصورة */}
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: imageUrl }}
          style={styles.image}
          resizeMode="cover"
        />

        {/* زر الإعجاب */}
        <TouchableOpacity
          style={styles.favoriteButton}
          onPress={handleFavoritePress}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={18}
            color={liked ? AppColors.rose : colors.white}
          />
        </TouchableOpacity>

        {/* شارة التقييم */}
        <View style={styles.ratingBadge}>
          <Ionicons name="star" size={13} color="#EAA122" />
          <Text style={styles.ratingText}>
            {formatAverageRating(rating.averageRating)}
          </Text>
        </View>
      </View>

      {/* تفاصيل المرافق */}
      <View style={styles.infoContainer}>
        <Text style={styles.name} numberOfLines={1}>
          {helper?.name || 'مرافق مظهر'}
        </Text>

        {helper?.category && (
          <Text style={styles.role} numberOfLines={1}>
            {helper.category}
          </Text>
        )}

        <View style={styles.reviewsContainer}>
          <Text style={styles.reviews}>({rating.totalReviews} تقييم)</Text>
        </View>

        <View style={styles.bottomInfo}>
          <Text style={styles.price}>{hourlyPrice} ج.م / ساعة</Text>

          {/* أيقونة الموقع الناعمة بدلاً من الإيموجي */}
          <View style={styles.locationRow}>
            <Text style={styles.locationText} numberOfLines={1}>
              {displayLocation}
            </Text>
            <Ionicons name="location-sharp" size={13} color="#B5A4AE" />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 160,
    marginRight: spacing.lg,
    backgroundColor: colors.white,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 140,
    backgroundColor: AppColors.primarySoft,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  favoriteButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ratingBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.white,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
  },
  infoContainer: {
    padding: spacing.md,
    alignItems: 'flex-end',
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
    textAlign: 'right',
    width: '100%',
  },
  role: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
    textAlign: 'right',
    width: '100%',
  },
  reviewsContainer: {
    marginBottom: 6,
    width: '100%',
  },
  reviews: {
    fontSize: 11,
    color: colors.textLight,
    textAlign: 'right',
  },
  bottomInfo: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
    width: '100%',
    alignItems: 'flex-end',
  },
  price: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.rose,
    marginBottom: 4,
    textAlign: 'right',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    width: '100%',
  },
  locationText: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'right',
  },
});