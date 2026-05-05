import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { colors, commonStyles } from '../styles/theme';
import CategoryFilter from '../components/CategoryFilter';
import MenuItem from '../components/MenuItem';
import CartButton from '../components/CartButton';
import { menuItems, menuCategories } from '../data/menuData';

export default function MenuScreen({ navigation }) {
  const [selectedCategory, setSelectedCategory] = useState(1);
  const [cartItems, setCartItems] = useState([]);
  const [cartCount, setCartCount] = useState(0);

  const filteredItems = menuItems.filter(
    (item) => item.category === selectedCategory
  );

  const handleAddToCart = (item) => {
    setCartItems([...cartItems, item]);
    setCartCount(cartCount + 1);
    Alert.alert('تم', `تم إضافة ${item.name} إلى السلة`);
  };

  const handleCartPress = () => {
    if (cartCount === 0) {
      Alert.alert('السلة فارغة', 'يرجى إضافة عناصر إلى السلة أولا');
      return;
    }
    navigation.navigate('Orders', { cartItems });
  };

  return (
    <View style={commonStyles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.header}>☕ قائمة الطعام</Text>
        <Text style={styles.subHeader}>اختر من أشهى الأطعمة</Text>
      </View>

      {/* Category Filter */}
      <CategoryFilter
        categories={menuCategories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      {/* Menu Items */}
      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <MenuItem item={item} onAddToCart={() => handleAddToCart(item)} />
        )}
        scrollEnabled={false}
        contentContainerStyle={styles.listContent}
      />

      {/* Cart Button */}
      {cartCount > 0 && (
        <CartButton itemCount={cartCount} onPress={handleCartPress} />
      )}

      {/* Empty State */}
      {filteredItems.length === 0 && (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>😢</Text>
          <Text style={styles.emptyText}>لا توجد عناصر في هذه الفئة</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 20,
    paddingTop: 10,
  },
  header: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.white,
    marginBottom: 5,
  },
  subHeader: {
    fontSize: 14,
    color: colors.white,
    opacity: 0.9,
  },
  listContent: {
    paddingVertical: 10,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: 15,
  },
  emptyText: {
    fontSize: 16,
    color: colors.textSecondary,
  },
});
