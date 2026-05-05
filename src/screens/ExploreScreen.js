import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, commonStyles } from '../styles/theme';
import HelperCard from '../components/HelperCard';
import helpersData from '../data/helpersData.json';

const filters = [
  { key: 'All', label: 'الكل' },
  { key: 'Stylist', label: 'ستايلست' },
  { key: 'Bargain Hunter', label: 'خبير عروض' },
  { key: 'Social Shopper', label: 'مرافق تسوق' },
];

export default function ExploreScreen({ navigation }) {
  const [activeFilter, setActiveFilter] = useState('All');

  const filteredHelpers =
    activeFilter === 'All'
      ? helpersData.helpers
      : helpersData.helpers.filter((item) => item.category === activeFilter);

  return (
    <SafeAreaView style={commonStyles.container}>
      <View style={styles.headerContainer}>
        <Text style={styles.title}>اكتشف مساعدين</Text>
        <Text style={styles.subtitle}>اختر من بين خبراء التسوق المتاحين</Text>
      </View>

      <View style={styles.filterContainer}>
        <FlatList
          data={filters}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.filterButton,
                activeFilter === item.key && styles.filterButtonActive,
              ]}
              onPress={() => setActiveFilter(item.key)}
            >
              <Text
                style={
                  activeFilter === item.key
                    ? styles.filterTextActive
                    : styles.filterText
                }
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      <FlatList
        data={filteredHelpers}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <HelperCard
            helper={item}
            onPress={() => navigation.navigate('HelperProfile', { helper: item })}
          />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    padding: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  filterContainer: {
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  filterButton: {
    backgroundColor: colors.white,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginRight: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    color: colors.text,
    fontWeight: '600',
  },
  filterTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
});
