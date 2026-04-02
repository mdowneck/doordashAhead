import { View, Text, StyleSheet, SafeAreaView, TextInput, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../_layout';

const CUISINES = ['American', 'Japanese', 'Italian', 'Indian', 'Mexican', 'Chinese', 'Thai', 'Korean'];

export default function SearchScreen() {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Search</Text>
      </View>
      <View style={[styles.searchBar, { backgroundColor: colors.muted, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.mutedForeground} />
        <TextInput
          testID="search-input"
          style={[styles.searchInput, { color: colors.foreground }]}
          placeholder="Restaurants, groceries, dishes"
          placeholderTextColor={colors.mutedForeground}
        />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Browse by Cuisine</Text>
        <View style={styles.grid}>
          {CUISINES.map(c => (
            <TouchableOpacity
              key={c}
              testID={`search-cuisine-${c.toLowerCase()}`}
              style={[styles.cuisineCard, { backgroundColor: colors.muted, borderColor: colors.border }]}
            >
              <Text style={[styles.cuisineName, { color: colors.foreground }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { fontSize: 28, fontWeight: '800' },
  searchBar: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginBottom: 16, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 100, borderWidth: 1, gap: 8 },
  searchInput: { flex: 1, fontSize: 15 },
  content: { paddingHorizontal: 20, paddingBottom: 100 },
  sectionTitle: { fontSize: 20, fontWeight: '800', marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cuisineCard: { width: '47%', borderRadius: 16, padding: 20, borderWidth: 1 },
  cuisineName: { fontSize: 15, fontWeight: '700' },
});
