import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, commonStyles } from '../styles/theme';
import { defaultOrders } from '../data/menuData';

const getStatusColor = (status) => {
  switch (status) {
    case 'delivered':
      return colors.success;
    case 'pending':
      return '#FF9800';
    case 'cancelled':
      return '#9c8a84';
    default:
      return colors.textSecondary;
  }
};

const getStatusLabel = (status) => {
  switch (status) {
    case 'delivered':
      return 'تم التسليم';
    case 'pending':
      return 'قيد التحضير';
    case 'cancelled':
      return 'تم الإلغاء';
    default:
      return 'غير معروف';
  }
};

export default function OrdersScreen({ route, navigation }) {
  const cartItems = route?.params?.cartItems || [];
  const [allOrders, setAllOrders] = useState([
    ...defaultOrders,
    ...(cartItems.length > 0
      ? [
          {
            id: 'ORD003',
            items: cartItems.map((item) => ({
              name: item.name,
              quantity: 1,
              price: item.price,
            })),
            total: cartItems.reduce((sum, item) => sum + item.price, 0),
            date: new Date().toISOString().split('T')[0],
            status: 'pending',
          },
        ]
      : []),
  ]);

  const [selectedOrder, setSelectedOrder] = useState(null);

  const handlePlaceOrder = () => {
    if (cartItems.length === 0) {
      Alert.alert('تنبيه', 'السلة فارغة. يرجى إضافة عناصر أولا.');
      return;
    }

    const newOrder = {
      id: `ORD${String(allOrders.length + 1).padStart(3, '0')}`,
      items: cartItems.map((item) => ({
        name: item.name,
        quantity: 1,
        price: item.price,
      })),
      total: cartItems.reduce((sum, item) => sum + item.price, 0),
      date: new Date().toISOString().split('T')[0],
      status: 'pending',
    };

    setAllOrders([newOrder, ...allOrders]);
    Alert.alert('تم', 'تم تقديم الطلب بنجاح!');
    navigation.navigate('Menu');
  };

  const handleCancelOrder = (orderId) => {
    Alert.alert('تأكيد', 'هل تريد إلغاء هذا الطلب؟', [
      { text: 'لا', onPress: () => {} },
      {
        text: 'نعم',
        onPress: () => {
          setAllOrders(
            allOrders.map((order) =>
              order.id === orderId ? { ...order, status: 'cancelled' } : order
            )
          );
          Alert.alert('تم', 'تم إلغاء الطلب بنجاح');
        },
      },
    ]);
  };

  const renderOrderItem = ({ item: order }) => (
    <TouchableOpacity
      style={styles.orderCard}
      onPress={() => setSelectedOrder(selectedOrder?.id === order.id ? null : order)}
    >
      <View style={styles.orderHeader}>
        <View style={styles.orderInfo}>
          <Text style={styles.orderId}>طلب #{order.id}</Text>
          <Text style={styles.orderDate}>{order.date}</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(order.status) },
          ]}
        >
          <Text style={styles.statusText}>{getStatusLabel(order.status)}</Text>
        </View>
      </View>

      {selectedOrder?.id === order.id && (
        <View style={styles.orderDetails}>
          <View style={styles.itemsContainer}>
            <Text style={styles.itemsTitle}>العناصر:</Text>
            {order.items.map((item, index) => (
              <View key={index} style={styles.item}>
                <Text style={styles.itemName}>
                  {item.name} x {item.quantity}
                </Text>
                <Text style={styles.itemPrice}>{item.price * item.quantity} ريال</Text>
              </View>
            ))}
          </View>

          <View style={styles.totalContainer}>
            <Text style={styles.totalLabel}>الإجمالي:</Text>
            <Text style={styles.totalPrice}>{order.total} ريال</Text>
          </View>

          {order.status === 'pending' && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => handleCancelOrder(order.id)}
            >
              <Ionicons name="close-circle" size={18} color={colors.white} />
              <Text style={styles.cancelButtonText}>إلغاء الطلب</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={commonStyles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.header}>🛒 طلباتي</Text>
        <Text style={styles.subHeader}>تتبع طلباتك</Text>
      </View>

      {/* Cart Items Section */}
      {cartItems.length > 0 && (
        <View style={styles.cartSection}>
          <Text style={styles.sectionTitle}>عربتك</Text>
          <View style={styles.cartItemsContainer}>
            {cartItems.map((item, index) => (
              <View key={index} style={styles.cartItem}>
                <Text style={styles.cartItemEmoji}>{item.image}</Text>
                <Text style={styles.cartItemName}>{item.name}</Text>
                <Text style={styles.cartItemPrice}>{item.price} ريال</Text>
              </View>
            ))}
          </View>
          <View style={styles.cartSummary}>
            <Text style={styles.summaryLabel}>الإجمالي:</Text>
            <Text style={styles.summaryTotal}>
              {cartItems.reduce((sum, item) => sum + item.price, 0)} ريال
            </Text>
          </View>
          <TouchableOpacity
            style={styles.placeOrderButton}
            onPress={handlePlaceOrder}
          >
            <Ionicons name="checkmark-circle" size={20} color={colors.white} />
            <Text style={styles.placeOrderButtonText}>تأكيد الطلب</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Orders List */}
      <View style={styles.ordersSection}>
        <Text style={styles.sectionTitle}>سجل الطلبات</Text>
        {allOrders.length > 0 ? (
          <FlatList
            data={allOrders}
            keyExtractor={(item) => item.id}
            renderItem={renderOrderItem}
            scrollEnabled={false}
            contentContainerStyle={styles.listContent}
          />
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={styles.emptyText}>لا توجد طلبات حالياً</Text>
          </View>
        )}
      </View>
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
  cartSection: {
    backgroundColor: colors.white,
    margin: 15,
    borderRadius: 12,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 12,
  },
  cartItemsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 15,
  },
  cartItem: {
    backgroundColor: colors.lightGray,
    borderRadius: 10,
    padding: 10,
    marginRight: 10,
    marginBottom: 10,
    width: '30%',
    alignItems: 'center',
  },
  cartItemEmoji: {
    fontSize: 24,
    marginBottom: 5,
  },
  cartItemName: {
    fontSize: 11,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 3,
    textAlign: 'center',
  },
  cartItemPrice: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: 'bold',
  },
  cartSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
  },
  summaryTotal: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.primary,
  },
  placeOrderButton: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeOrderButtonText: {
    color: colors.white,
    fontWeight: 'bold',
    fontSize: 16,
    marginLeft: 8,
  },
  ordersSection: {
    flex: 1,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  listContent: {
    paddingVertical: 5,
  },
  orderCard: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderInfo: {
    flex: 1,
  },
  orderId: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 3,
  },
  orderDate: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  orderDetails: {
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  itemsContainer: {
    marginBottom: 15,
  },
  itemsTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 10,
  },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  itemName: {
    fontSize: 13,
    color: colors.text,
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: 'bold',
    color: colors.primary,
  },
  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginBottom: 12,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
  },
  totalPrice: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.primary,
  },
  cancelButton: {
    backgroundColor: '#F44336',
    flexDirection: 'row',
    paddingVertical: 10,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: colors.white,
    fontWeight: 'bold',
    fontSize: 14,
    marginLeft: 8,
  },
  emptyContainer: {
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
