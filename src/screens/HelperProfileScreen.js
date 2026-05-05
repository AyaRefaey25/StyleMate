import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { colors, commonStyles } from '../styles/theme';

const portfolioImages = [
//   'https://images.unsplash.com/photo-1521334884684-d80222895322?auto=format&fit=crop&w=700&q=60',
//   'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=700&q=60',
//   'https://images.unsplash.com/photo-1521334884684-d80222895322?auto=format&fit=crop&w=700&q=60',
//   'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=700&q=60',
];

export default function HelperProfileScreen({ route }) {
  const helper = route.params?.helper;

  if (!helper) {
    return (
      <SafeAreaView style={commonStyles.container}>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>لم يتم العثور على معلومات المساعد</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={commonStyles.container}>
      <FlatList
        data={portfolioImages}
        keyExtractor={(item) => item}
        ListHeaderComponent={
          <>
            <Image source={{ uri: helper.image }} style={styles.heroImage} />
            <View style={styles.infoCard}>
              <Text style={styles.helperName}>{helper.name}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.categoryBadge}>{helper.category}</Text>
                <Text style={styles.ratingText}>⭐ {helper.rating}</Text>
              </View>
              <Text style={styles.priceText}>{helper.price} جنيه / ساعة</Text>
              <Text style={styles.sectionTitle}>نبذة عن المساعد</Text>
              <Text style={styles.description}>
                مرحباً! أنا {helper.name} أقدم جلسات تسوق شخصية تساعدك في اختيار{'\n'}
                أفضل القطع بعناية وذوق مميز. أعمل على توفير تجربة ممتعة ومريحة.{'\n'}
                مع خبرة واسعة في مجال التسوق والأزياء.
              </Text>
              <Text style={styles.sectionTitle}>معرض الأعمال</Text>
            </View>
          </>
        }
        horizontal
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => (
          <Image source={{ uri: item }} style={styles.portfolioImage} />
        )}
        contentContainerStyle={styles.portfolioList}
      />

      <TouchableOpacity style={styles.ctaButton}>
        <Text style={styles.ctaButtonText}>احجز الآن</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  heroImage: {
    width: '80%',
    height: 350,
    resizeMode: 'cover',
  },
  infoCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: -20,
    marginHorizontal: 15,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 5,
  },
  helperName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  categoryBadge: {
    backgroundColor: colors.primary,
    color: colors.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 18,
    fontWeight: '700',
    fontSize: 12,
  },
  ratingText: {
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 14,
  },
  priceText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 10,
  },
  description: {
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: 20,
    fontSize: 14,
    textAlign: 'center',
  },
  portfolioList: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    paddingBottom: 24,
  },
  portfolioImage: {
    width: 140,
    height: 100,
    borderRadius: 12,
    marginRight: 10,
  },
  ctaButton: {
    marginHorizontal: 20,
    marginBottom: 24,
    backgroundColor: colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 16,
  },
});
