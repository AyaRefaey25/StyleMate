import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  FlatList,
} from 'react-native';
import { colors, commonStyles } from '../styles/theme';

const bookings = [
  {
    id: 'BKG001',
    name: 'نور السيد',
    date: '2026-05-02',
    status: 'قادمة',
  },
  {
    id: 'BKG002',
    name: 'ليلى حسن',
    date: '2026-04-18',
    status: 'منتهية',
  },
  {
    id: 'BKG003',
    name: 'محمد عادل',
    date: '2026-05-05',
    status: 'قادمة',
  },
];

const statusStyle = (status) => ({
  backgroundColor: status === 'قادمة' ? '#E8F6FF' : '#EFF7EA',
  color: status === 'قادمة' ? colors.primary : colors.success,
});

export default function BookingsScreen() {
  return (
    <SafeAreaView style={commonStyles.container}>
      <View style={styles.headerContainer}>
        <Text style={styles.title}>الحجوزات</Text>
        <Text style={styles.subtitle}>تابع مواعيدك مع المساعدين</Text>
      </View>

      <FlatList
        data={bookings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.bookingCard}>
            <View>
              <Text style={styles.bookingName}>{item.name}</Text>
              <Text style={styles.bookingDate}>{item.date}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: statusStyle(item.status).backgroundColor }]}> 
              <Text style={[styles.statusText, { color: statusStyle(item.status).color }]}>{item.status}</Text>
            </View>
          </View>
        )}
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
    color: colors.textSecondary,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  bookingCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 20,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  bookingName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  bookingDate: {
    color: colors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  statusText: {
    fontWeight: '700',
  },
});
