import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../_layout';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

const CATEGORIES = [
  { name: 'Pizza', icon: '🍕' },
  { name: 'Sushi', icon: '🍣' },
  { name: 'Burger', icon: '🍔' },
  { name: 'Ramen', icon: '🍜' },
  { name: 'Tacos', icon: '🌮' },
  { name: 'Indian', icon: '🍛' },
];

const PROMOS = [
  { title: '$0 delivery fees', subtitle: 'On your first order', color: '#FF3008' },
  { title: '20% off', subtitle: 'Orders over $25', color: '#7B61FF' },
];

export default function HomeScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState<any[]>([]);

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/restaurants`)
      .then(r => r.json())
      .then(setRestaurants)
      .catch(() => {});
  }, []);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.deliverTo, { color: colors.mutedForeground }]}>Deliver to</Text>
            <TouchableOpacity testID="address-selector" style={styles.addressRow}>
              <Text style={[styles.address, { color: colors.foreground }]}>Home</Text>
              <Ionicons name="chevron-down" size={16} color={colors.foreground} />
            </TouchableOpacity>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity testID="home-notifications-btn" style={[styles.iconBtn, { backgroundColor: colors.muted }]}>
              <Ionicons name="notifications-outline" size={20} color={colors.foreground} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <TouchableOpacity testID="home-search-bar" style={[styles.searchBar, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.mutedForeground} />
          <Text style={[styles.searchText, { color: colors.mutedForeground }]}>Search DoorDash</Text>
        </TouchableOpacity>

        {/* Categories */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll} contentContainerStyle={styles.catContent}>
          {CATEGORIES.map(c => (
            <TouchableOpacity key={c.name} testID={`category-${c.name.toLowerCase()}`} style={[styles.catItem, { backgroundColor: colors.muted }]}>
              <Text style={styles.catIcon}>{c.icon}</Text>
              <Text style={[styles.catName, { color: colors.foreground }]}>{c.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Promos */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.promoContent}>
          {PROMOS.map((p, i) => (
            <TouchableOpacity key={i} testID={`promo-${i}`} style={[styles.promoCard, { backgroundColor: p.color }]}>
              <Text style={styles.promoTitle}>{p.title}</Text>
              <Text style={styles.promoSub}>{p.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Nearby Restaurants */}
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Nearby Restaurants</Text>
        {restaurants.map((r, i) => (
          <TouchableOpacity key={i} testID={`restaurant-${i}`} style={[styles.restCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Image source={{ uri: r.image }} style={styles.restImage} />
            <View style={styles.restInfo}>
              <Text style={[styles.restName, { color: colors.foreground }]}>{r.name}</Text>
              <Text style={[styles.restCuisine, { color: colors.mutedForeground }]}>{r.cuisine}</Text>
              <View style={styles.restMeta}>
                <Ionicons name="star" size={14} color="#FFB800" />
                <Text style={[styles.restRating, { color: colors.foreground }]}>4.{5 + i}</Text>
                <Text style={[styles.restDot, { color: colors.mutedForeground }]}>·</Text>
                <Text style={[styles.restTime, { color: colors.mutedForeground }]}>{20 + i * 5} min</Text>
                <Text style={[styles.restDot, { color: colors.mutedForeground }]}>·</Text>
                <Text style={[styles.restFee, { color: colors.mutedForeground }]}>$1.99 delivery</Text>
              </View>
            </View>
          </TouchableOpacity>
        ))}

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  deliverTo: { fontSize: 12, fontWeight: '500' },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  address: { fontSize: 17, fontWeight: '700' },
  headerRight: { flexDirection: 'row', gap: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  searchBar: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginVertical: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 100, borderWidth: 1, gap: 8 },
  searchText: { fontSize: 15, flex: 1 },
  catScroll: { marginBottom: 16 },
  catContent: { paddingHorizontal: 20, gap: 12 },
  catItem: { alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, minWidth: 72 },
  catIcon: { fontSize: 28, marginBottom: 4 },
  catName: { fontSize: 12, fontWeight: '600' },
  promoContent: { paddingHorizontal: 20, gap: 12, marginBottom: 20 },
  promoCard: { borderRadius: 16, padding: 20, width: 220 },
  promoTitle: { color: '#FFF', fontSize: 20, fontWeight: '800' },
  promoSub: { color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 4 },
  sectionTitle: { fontSize: 20, fontWeight: '800', paddingHorizontal: 20, marginBottom: 12 },
  restCard: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 12, borderRadius: 16, overflow: 'hidden', borderWidth: 1 },
  restImage: { width: 100, height: 100 },
  restInfo: { flex: 1, padding: 12, justifyContent: 'center' },
  restName: { fontSize: 16, fontWeight: '700', marginBottom: 2 },
  restCuisine: { fontSize: 13, marginBottom: 4 },
  restMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  restRating: { fontSize: 13, fontWeight: '600' },
  restDot: { fontSize: 13 },
  restTime: { fontSize: 13 },
  restFee: { fontSize: 13 },
});
