import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../_layout';
import { useRouter } from 'expo-router';

export default function AccountScreen() {
  const { colors, mode, toggle } = useTheme();
  const { user, logout } = useAuth();
  const router = useRouter();

  const menuItems = [
    { icon: 'card-outline' as const, title: 'Payment Methods', subtitle: 'Manage your cards' },
    { icon: 'location-outline' as const, title: 'Addresses', subtitle: 'Saved delivery addresses' },
    { icon: 'gift-outline' as const, title: 'Promotions', subtitle: 'DashPass & rewards' },
    { icon: 'help-circle-outline' as const, title: 'Help', subtitle: 'Get support' },
    { icon: 'shield-checkmark-outline' as const, title: 'Privacy', subtitle: 'Manage your data' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarText}>{user?.name?.charAt(0) || 'U'}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.foreground }]}>{user?.name || 'User'}</Text>
            <Text style={[styles.profileEmail, { color: colors.mutedForeground }]}>{user?.email || ''}</Text>
          </View>
          <TouchableOpacity testID="edit-profile-btn">
            <Ionicons name="create-outline" size={22} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        {/* Dark Mode Toggle */}
        <View style={[styles.darkModeRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.darkModeLeft}>
            <Ionicons name={mode === 'dark' ? 'moon' : 'sunny'} size={22} color={colors.primary} />
            <View>
              <Text style={[styles.darkModeTitle, { color: colors.foreground }]}>Dark Mode</Text>
              <Text style={[styles.darkModeSub, { color: colors.mutedForeground }]}>{mode === 'dark' ? 'On' : 'Off'}</Text>
            </View>
          </View>
          <Switch
            testID="dark-mode-toggle"
            value={mode === 'dark'}
            onValueChange={toggle}
            trackColor={{ false: colors.border, true: colors.primary + '60' }}
            thumbColor={mode === 'dark' ? colors.primary : colors.mutedForeground}
          />
        </View>

        {/* Menu Items */}
        <View style={[styles.menuSection, { borderColor: colors.border }]}>
          {menuItems.map((item, i) => (
            <TouchableOpacity
              key={item.title}
              testID={`account-menu-${i}`}
              style={[styles.menuItem, i < menuItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: colors.muted }]}>
                <Ionicons name={item.icon} size={20} color={colors.foreground} />
              </View>
              <View style={styles.menuInfo}>
                <Text style={[styles.menuTitle, { color: colors.foreground }]}>{item.title}</Text>
                <Text style={[styles.menuSub, { color: colors.mutedForeground }]}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity
          testID="logout-button"
          style={[styles.logoutBtn, { borderColor: '#EF4444' }]}
          onPress={() => { logout(); router.replace('/'); }}
        >
          <Ionicons name="log-out-outline" size={20} color="#EF4444" />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={[styles.version, { color: colors.mutedForeground }]}>DoorDash v2026.2 · Ahead v1.0</Text>
        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 12 },
  profileHeader: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFF', fontSize: 24, fontWeight: '800' },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 20, fontWeight: '800' },
  profileEmail: { fontSize: 14, marginTop: 2 },
  darkModeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderRadius: 16, borderWidth: 1, marginBottom: 16 },
  darkModeLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  darkModeTitle: { fontSize: 15, fontWeight: '700' },
  darkModeSub: { fontSize: 12, marginTop: 1 },
  menuSection: { borderRadius: 16, overflow: 'hidden', borderWidth: 1, marginBottom: 20 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  menuIconWrap: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  menuInfo: { flex: 1 },
  menuTitle: { fontSize: 15, fontWeight: '600' },
  menuSub: { fontSize: 12, marginTop: 1 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 100, borderWidth: 1.5, marginBottom: 16 },
  logoutText: { color: '#EF4444', fontSize: 15, fontWeight: '700' },
  version: { fontSize: 12, textAlign: 'center', marginBottom: 20 },
});
