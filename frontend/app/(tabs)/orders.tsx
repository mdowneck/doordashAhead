import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, SafeAreaView,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../_layout';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function OrdersScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = useCallback(async () => {
    if (!user?.user_id) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/${user.user_id}`);
      const data = await res.json();
      setOrders(data);
    } catch (e) {}
  }, [user]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'delivered': return '#22C55E';
      case 'confirmed': return '#3B82F6';
      case 'preparing': return '#F59E0B';
      case 'cancelled': return '#EF4444';
      default: return colors.mutedForeground;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Orders</Text>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {orders.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={48} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No orders yet</Text>
            <Text style={[styles.emptySubtext, { color: colors.mutedForeground }]}>
              Your DoorDash Ahead orders will appear here
            </Text>
          </View>
        ) : (
          orders.map((order, i) => (
            <TouchableOpacity
              key={order.id || i}
              testID={`order-card-${i}`}
              style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Image source={{ uri: order.food_image }} style={styles.orderImage} />
              <View style={styles.orderInfo}>
                <Text style={[styles.orderName, { color: colors.foreground }]}>{order.restaurant_name}</Text>
                <Text style={[styles.orderItems, { color: colors.mutedForeground }]}>
                  {order.items?.map((it: any) => it.name).join(', ')}
                </Text>
                <View style={styles.orderMeta}>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + '20' }]}>
                    <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>
                      {order.status?.charAt(0).toUpperCase() + order.status?.slice(1)}
                    </Text>
                  </View>
                  <Text style={[styles.orderTotal, { color: colors.foreground }]}>${order.total?.toFixed(2)}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { fontSize: 28, fontWeight: '800' },
  content: { paddingHorizontal: 20, paddingBottom: 20 },
  emptyState: { alignItems: 'center', paddingTop: 80, gap: 8 },
  emptyText: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  emptySubtext: { fontSize: 14, textAlign: 'center' },
  orderCard: { flexDirection: 'row', borderRadius: 16, overflow: 'hidden', borderWidth: 1, marginBottom: 12 },
  orderImage: { width: 90, height: 90 },
  orderInfo: { flex: 1, padding: 12, justifyContent: 'center' },
  orderName: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  orderItems: { fontSize: 13, marginBottom: 6 },
  orderMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 100 },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  orderTotal: { fontSize: 14, fontWeight: '700' },
});
