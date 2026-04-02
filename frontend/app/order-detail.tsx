import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from './_layout';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function OrderDetailScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ orderId?: string; orderData?: string; suggestionData?: string }>();

  const [order, setOrder] = useState<any>(null);
  const [suggestion, setSuggestion] = useState<any>(null);

  useEffect(() => {
    if (params.orderData) {
      try { setOrder(JSON.parse(params.orderData)); } catch (e) {}
    }
    if (params.suggestionData) {
      try { setSuggestion(JSON.parse(params.suggestionData)); } catch (e) {}
    }
  }, [params]);

  const data = suggestion || order;
  if (!data) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.emptyState}>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No order data</Text>
        </View>
      </SafeAreaView>
    );
  }

  const confirmOrder = async () => {
    if (!suggestion?.id) return;
    try {
      await fetch(`${BACKEND_URL}/api/orders/confirm/${suggestion.id}`, { method: 'POST' });
      router.back();
    } catch (e) {}
  };

  const isSuggestion = !!suggestion;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity testID="order-detail-back-btn" onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.muted }]}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          {isSuggestion ? 'Order Suggestion' : 'Order Details'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Food Image */}
        <Image source={{ uri: data.food_image }} style={styles.heroImage} />

        {/* Order Info */}
        <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.foodName, { color: colors.foreground }]}>
            {data.food_name || data.items?.[0]?.name}
          </Text>
          <Text style={[styles.restaurantName, { color: colors.mutedForeground }]}>
            {data.restaurant_name}
          </Text>

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={18} color={colors.primary} />
              <Text style={[styles.metaText, { color: colors.foreground }]}>{data.eta_minutes} min</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="cash-outline" size={18} color={colors.primary} />
              <Text style={[styles.metaText, { color: colors.foreground }]}>${data.total?.toFixed(2)}</Text>
            </View>
            {data.status && (
              <View style={styles.metaItem}>
                <Ionicons name="checkmark-circle-outline" size={18} color="#22C55E" />
                <Text style={[styles.metaText, { color: colors.foreground }]}>{data.status}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Alternatives (for suggestions) */}
        {isSuggestion && data.alternatives?.length > 0 && (
          <View style={{ marginTop: 16 }}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Suggested Alternatives</Text>
            {data.alternatives.map((alt: any, i: number) => (
              <View key={i} style={[styles.altCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Image source={{ uri: alt.food_image }} style={styles.altImage} />
                <View style={styles.altInfo}>
                  <Text style={[styles.altName, { color: colors.foreground }]}>{alt.food_name}</Text>
                  <Text style={[styles.altRest, { color: colors.mutedForeground }]}>{alt.restaurant_name}</Text>
                  <Text style={[styles.altPrice, { color: colors.primary }]}>
                    ${alt.total?.toFixed(2)} · {alt.eta_minutes} min
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Confirm Button (for suggestions) */}
        {isSuggestion && (
          <TouchableOpacity
            testID="order-detail-confirm-btn"
            style={[styles.confirmBtn, { backgroundColor: colors.primary }]}
            onPress={confirmOrder}
          >
            <Text style={styles.confirmBtnText}>Confirm Order</Text>
          </TouchableOpacity>
        )}

        {/* Chat prompt */}
        {isSuggestion && (
          <TouchableOpacity
            testID="order-detail-chat-btn"
            style={[styles.chatPrompt, { borderColor: colors.border }]}
            onPress={() => router.back()}
          >
            <Ionicons name="chatbubble-outline" size={18} color={colors.primary} />
            <Text style={[styles.chatPromptText, { color: colors.primary }]}>
              Discuss options with AI
            </Text>
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  content: { paddingHorizontal: 20, paddingBottom: 20 },
  heroImage: { width: '100%', height: 200, borderRadius: 20, marginBottom: 16 },
  infoCard: { borderRadius: 20, padding: 20, borderWidth: 1 },
  foodName: { fontSize: 22, fontWeight: '800' },
  restaurantName: { fontSize: 15, marginTop: 4, marginBottom: 16 },
  metaRow: { flexDirection: 'row', gap: 20 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 14, fontWeight: '600' },
  sectionTitle: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
  altCard: { flexDirection: 'row', borderRadius: 16, overflow: 'hidden', borderWidth: 1, marginBottom: 10 },
  altImage: { width: 80, height: 80 },
  altInfo: { flex: 1, padding: 12, justifyContent: 'center' },
  altName: { fontSize: 15, fontWeight: '700' },
  altRest: { fontSize: 12, marginTop: 2 },
  altPrice: { fontSize: 13, fontWeight: '700', marginTop: 4 },
  confirmBtn: { borderRadius: 100, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  confirmBtnText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  chatPrompt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 100, borderWidth: 1.5, marginTop: 12 },
  chatPromptText: { fontSize: 15, fontWeight: '600' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 16 },
});
