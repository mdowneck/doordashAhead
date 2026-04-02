import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView,
  TextInput, Image, Switch, RefreshControl, Alert, KeyboardAvoidingView,
  Platform, ActivityIndicator, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../_layout';
import { useRouter } from 'expo-router';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

const DIETARY_OPTIONS = ['Vegetarian', 'Vegan', 'Halal', 'Kosher', 'No Peanuts', 'No Gluten', 'No Dairy', 'No Shellfish'];
const CUISINE_OPTIONS = ['American', 'Japanese', 'Italian', 'Indian', 'Mexican', 'Chinese', 'Thai', 'Korean', 'Mediterranean'];
const DEAL_OPTIONS = ['BOGO', 'Free Delivery', '20% Off', 'Loyalty Rewards', 'New Restaurant Deals'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

type SubTab = 'orders' | 'settings' | 'chat' | 'insights';

export default function AheadScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const [subTab, setSubTab] = useState<SubTab>('orders');
  const [preferences, setPreferences] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notification, setNotification] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [tiers, setTiers] = useState<any>(null);
  const scrollRef = useRef<ScrollView>(null);
  const notifAnim = useRef(new Animated.Value(-200)).current;

  const userId = user?.user_id;

  const fetchData = useCallback(async () => {
    if (!userId) return;
    try {
      const [prefsRes, ordersRes, suggestRes, chatRes, analyticsRes, subRes, tiersRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/preferences/${userId}`),
        fetch(`${BACKEND_URL}/api/orders/${userId}`),
        fetch(`${BACKEND_URL}/api/suggestions/${userId}`),
        fetch(`${BACKEND_URL}/api/chat/history/${userId}`),
        fetch(`${BACKEND_URL}/api/analytics/${userId}`),
        fetch(`${BACKEND_URL}/api/subscription/${userId}`),
        fetch(`${BACKEND_URL}/api/subscription/tiers`),
      ]);
      setPreferences(await prefsRes.json());
      setOrders(await ordersRes.json());
      setSuggestions(await suggestRes.json());
      setChatMessages(await chatRes.json());
      setAnalytics(await analyticsRes.json());
      setSubscription(await subRes.json());
      setTiers(await tiersRes.json());
    } catch (e) {}
  }, [userId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  // Show notification overlay
  const showNotification = (suggestion: any) => {
    setNotification(suggestion);
    Animated.spring(notifAnim, { toValue: 0, useNativeDriver: true, tension: 50, friction: 8 }).start();
  };

  const hideNotification = () => {
    Animated.timing(notifAnim, { toValue: -200, duration: 200, useNativeDriver: true }).start(() => setNotification(null));
  };

  // Generate AI order
  const generateOrder = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/generate/${userId}`, { method: 'POST' });
      const data = await res.json();
      if (data.status === 'auto_confirmed') {
        Alert.alert('Order Placed!', `${data.food_name} from ${data.restaurant_name} is on its way!`);
        fetchData();
      } else {
        showNotification(data);
        fetchData();
      }
    } catch (e) {
      Alert.alert('Error', 'Could not generate order');
    } finally {
      setLoading(false);
    }
  };

  // Confirm order from notification
  const confirmOrder = async (suggestionId: string) => {
    try {
      await fetch(`${BACKEND_URL}/api/orders/confirm/${suggestionId}`, { method: 'POST' });
      hideNotification();
      fetchData();
      Alert.alert('Order Confirmed!', 'Your order is being prepared.');
    } catch (e) {
      Alert.alert('Error', 'Could not confirm order');
    }
  };

  // Dismiss suggestion
  const dismissSuggestion = async (suggestionId: string) => {
    try {
      await fetch(`${BACKEND_URL}/api/orders/dismiss/${suggestionId}`, { method: 'POST' });
      hideNotification();
      fetchData();
    } catch (e) {}
  };

  // Save preferences
  const savePreferences = async (newPrefs: any) => {
    const updated = { ...preferences, ...newPrefs };
    setPreferences(updated);
    try {
      await fetch(`${BACKEND_URL}/api/preferences/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
    } catch (e) {}
  };

  // Send chat
  const sendChat = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const msg = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', content: msg, id: Date.now().toString() }]);
    setChatLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, message: msg }),
      });
      const data = await res.json();
      setChatMessages(prev => [...prev, { role: 'assistant', content: data.response, id: Date.now().toString() + 'a' }]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I had trouble responding.', id: Date.now().toString() + 'e' }]);
    } finally {
      setChatLoading(false);
    }
  };

  // Clear chat
  const clearChat = async () => {
    try {
      await fetch(`${BACKEND_URL}/api/chat/history/${userId}`, { method: 'DELETE' });
      setChatMessages([]);
    } catch (e) {}
  };

  // Upgrade subscription
  const upgradeTier = async (tier: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/subscription/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      });
      const data = await res.json();
      setSubscription(data.subscription);
      Alert.alert('Plan Updated', `You're now on the ${tier === 'free' ? 'Free' : tier === 'basic' ? 'Ahead Basic' : 'Ahead Premium'} plan!`);
    } catch (e) {
      Alert.alert('Error', 'Could not update plan');
    }
  };

  const togglePill = (list: string[], item: string, key: string) => {
    const updated = list.includes(item) ? list.filter(i => i !== item) : [...list, item];
    savePreferences({ [key]: updated });
  };

  // ========== RENDER ==========

  const renderSubTabs = () => (
    <View style={[styles.subTabBar, { borderColor: colors.border }]}>
      {(['orders', 'insights', 'settings', 'chat'] as SubTab[]).map(tab => {
        const iconName = tab === 'orders' ? 'time-outline' : tab === 'insights' ? 'analytics-outline' : tab === 'settings' ? 'settings-outline' : 'chatbubble-outline';
        const label = tab === 'orders' ? 'Orders' : tab === 'insights' ? 'Insights' : tab === 'settings' ? 'Settings' : 'Chat';
        return (
          <TouchableOpacity
            key={tab}
            testID={`ahead-subtab-${tab}`}
            style={[styles.subTab, subTab === tab && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
            onPress={() => setSubTab(tab)}
          >
            <Ionicons name={iconName as any} size={18} color={subTab === tab ? colors.primary : colors.mutedForeground} />
            <Text style={[styles.subTabText, { color: subTab === tab ? colors.primary : colors.mutedForeground }]}>
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderOrders = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* Generate Order Button */}
      <TouchableOpacity
        testID="generate-order-btn"
        style={[styles.generateBtn, { backgroundColor: colors.primary }]}
        onPress={generateOrder}
        disabled={loading}
        activeOpacity={0.8}
      >
        {loading ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <>
            <Ionicons name="sparkles" size={20} color="#FFF" />
            <Text style={styles.generateBtnText}>Generate AI Order</Text>
          </>
        )}
      </TouchableOpacity>

      {/* Active Suggestions */}
      {suggestions.length > 0 && (
        <>
          <Text style={[styles.sectionLabel, { color: colors.foreground }]}>Pending Suggestions</Text>
          {suggestions.map((s, i) => (
            <View key={s.id || i} style={[styles.suggestionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Image source={{ uri: s.food_image }} style={styles.suggestionImage} />
              <View style={styles.suggestionInfo}>
                <Text style={[styles.suggestionFood, { color: colors.foreground }]}>{s.food_name}</Text>
                <Text style={[styles.suggestionRest, { color: colors.mutedForeground }]}>{s.restaurant_name}</Text>
                <Text style={[styles.suggestionPrice, { color: colors.primary }]}>${s.total?.toFixed(2)} · {s.eta_minutes} min</Text>
              </View>
              <View style={styles.suggestionActions}>
                <TouchableOpacity
                  testID={`confirm-suggestion-${i}`}
                  style={[styles.confirmMiniBtn, { backgroundColor: colors.primary }]}
                  onPress={() => confirmOrder(s.id)}
                >
                  <Ionicons name="checkmark" size={18} color="#FFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`dismiss-suggestion-${i}`}
                  style={[styles.dismissMiniBtn, { backgroundColor: colors.muted }]}
                  onPress={() => dismissSuggestion(s.id)}
                >
                  <Ionicons name="close" size={18} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </>
      )}

      {/* Past Orders */}
      <Text style={[styles.sectionLabel, { color: colors.foreground }]}>Order History</Text>
      {orders.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="time-outline" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No orders yet</Text>
          <Text style={[styles.emptySubtext, { color: colors.mutedForeground }]}>
            Tap "Generate AI Order" to get started
          </Text>
        </View>
      ) : (
        orders.map((order, i) => (
          <TouchableOpacity
            key={order.id || i}
            testID={`ahead-order-${i}`}
            style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => router.push({ pathname: '/order-detail', params: { orderId: order.id, orderData: JSON.stringify(order) } })}
          >
            <Image source={{ uri: order.food_image }} style={styles.orderImage} />
            <View style={styles.orderInfo}>
              <Text style={[styles.orderName, { color: colors.foreground }]}>{order.restaurant_name}</Text>
              <Text style={[styles.orderItems, { color: colors.mutedForeground }]}>
                {order.items?.map((it: any) => it.name).join(', ')}
              </Text>
              <View style={styles.orderBottom}>
                <Text style={[styles.orderTotal, { color: colors.foreground }]}>${order.total?.toFixed(2)}</Text>
                {order.is_autonomous && (
                  <View style={[styles.autoBadge, { backgroundColor: '#7B61FF20' }]}>
                    <Text style={[styles.autoBadgeText, { color: '#7B61FF' }]}>Auto</Text>
                  </View>
                )}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        ))
      )}
      <View style={{ height: 120 }} />
    </ScrollView>
  );

  const renderSettings = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      {/* Autonomy Mode */}
      <Text style={[styles.settingTitle, { color: colors.foreground }]}>Autonomy Level</Text>
      <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>How much control should the AI have?</Text>
      <View style={styles.autonomyRow}>
        <TouchableOpacity
          testID="autonomy-one-tap"
          style={[
            styles.autonomyBtn,
            { borderColor: preferences?.autonomy_mode === 'one_tap' ? colors.primary : colors.border },
            preferences?.autonomy_mode === 'one_tap' && { backgroundColor: colors.primary + '15' },
          ]}
          onPress={() => savePreferences({ autonomy_mode: 'one_tap' })}
        >
          <Ionicons name="hand-left-outline" size={24} color={preferences?.autonomy_mode === 'one_tap' ? colors.primary : colors.mutedForeground} />
          <Text style={[styles.autonomyLabel, { color: preferences?.autonomy_mode === 'one_tap' ? colors.primary : colors.foreground }]}>One-Tap</Text>
          <Text style={[styles.autonomySub, { color: colors.mutedForeground }]}>Confirm before ordering</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="autonomy-auto"
          style={[
            styles.autonomyBtn,
            { borderColor: preferences?.autonomy_mode === 'auto' ? colors.primary : colors.border },
            preferences?.autonomy_mode === 'auto' && { backgroundColor: colors.primary + '15' },
          ]}
          onPress={() => savePreferences({ autonomy_mode: 'auto' })}
        >
          <Ionicons name="flash-outline" size={24} color={preferences?.autonomy_mode === 'auto' ? colors.primary : colors.mutedForeground} />
          <Text style={[styles.autonomyLabel, { color: preferences?.autonomy_mode === 'auto' ? colors.primary : colors.foreground }]}>Autonomous</Text>
          <Text style={[styles.autonomySub, { color: colors.mutedForeground }]}>Auto-order for me</Text>
        </TouchableOpacity>
      </View>

      {/* Active Toggle */}
      <View style={[styles.settingRow, { borderColor: colors.border }]}>
        <View>
          <Text style={[styles.settingTitle, { color: colors.foreground }]}>Ahead Active</Text>
          <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>Enable AI ordering agent</Text>
        </View>
        <Switch
          testID="ahead-active-switch"
          value={preferences?.is_active ?? true}
          onValueChange={(v) => savePreferences({ is_active: v })}
          trackColor={{ false: colors.border, true: colors.primary + '60' }}
          thumbColor={preferences?.is_active ? colors.primary : colors.mutedForeground}
        />
      </View>

      {/* Budget */}
      <Text style={[styles.settingTitle, { color: colors.foreground, marginTop: 20 }]}>Budget per Meal</Text>
      <View style={styles.budgetRow}>
        <View style={[styles.budgetInput, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Text style={[styles.budgetLabel, { color: colors.mutedForeground }]}>Min $</Text>
          <TextInput
            testID="budget-min-input"
            style={[styles.budgetValue, { color: colors.foreground }]}
            value={String(preferences?.budget_min ?? 10)}
            onChangeText={(v) => savePreferences({ budget_min: parseFloat(v) || 0 })}
            keyboardType="numeric"
          />
        </View>
        <Text style={[styles.budgetDash, { color: colors.mutedForeground }]}>—</Text>
        <View style={[styles.budgetInput, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Text style={[styles.budgetLabel, { color: colors.mutedForeground }]}>Max $</Text>
          <TextInput
            testID="budget-max-input"
            style={[styles.budgetValue, { color: colors.foreground }]}
            value={String(preferences?.budget_max ?? 30)}
            onChangeText={(v) => savePreferences({ budget_max: parseFloat(v) || 0 })}
            keyboardType="numeric"
          />
        </View>
      </View>

      {/* Exploration Level */}
      <Text style={[styles.settingTitle, { color: colors.foreground, marginTop: 20 }]}>Exploration Level</Text>
      <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>How adventurous should the AI be?</Text>
      <View style={styles.explorationRow}>
        {[20, 40, 60, 80, 100].map(level => (
          <TouchableOpacity
            key={level}
            testID={`exploration-${level}`}
            style={[
              styles.explorationDot,
              { borderColor: (preferences?.exploration_level ?? 50) >= level ? colors.primary : colors.border },
              (preferences?.exploration_level ?? 50) >= level && { backgroundColor: colors.primary },
            ]}
            onPress={() => savePreferences({ exploration_level: level })}
          />
        ))}
      </View>
      <View style={styles.explorationLabels}>
        <Text style={[styles.explorationLabel, { color: colors.mutedForeground }]}>Familiar</Text>
        <Text style={[styles.explorationLabel, { color: colors.mutedForeground }]}>Adventurous</Text>
      </View>

      {/* Dietary Restrictions */}
      <Text style={[styles.settingTitle, { color: colors.foreground, marginTop: 20 }]}>Dietary Restrictions</Text>
      <View style={styles.pillContainer}>
        {DIETARY_OPTIONS.map(opt => {
          const active = preferences?.dietary_restrictions?.includes(opt);
          return (
            <TouchableOpacity
              key={opt}
              testID={`dietary-${opt.toLowerCase().replace(/\s/g, '-')}`}
              style={[styles.pill, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : 'transparent' }]}
              onPress={() => togglePill(preferences?.dietary_restrictions || [], opt, 'dietary_restrictions')}
            >
              <Text style={[styles.pillText, { color: active ? '#FFF' : colors.foreground }]}>{opt}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Cuisine Preferences */}
      <Text style={[styles.settingTitle, { color: colors.foreground, marginTop: 20 }]}>Cuisine Preferences</Text>
      <View style={styles.pillContainer}>
        {CUISINE_OPTIONS.map(opt => {
          const active = preferences?.cuisine_preferences?.includes(opt);
          return (
            <TouchableOpacity
              key={opt}
              testID={`cuisine-${opt.toLowerCase()}`}
              style={[styles.pill, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : 'transparent' }]}
              onPress={() => togglePill(preferences?.cuisine_preferences || [], opt, 'cuisine_preferences')}
            >
              <Text style={[styles.pillText, { color: active ? '#FFF' : colors.foreground }]}>{opt}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Deal Preferences */}
      <Text style={[styles.settingTitle, { color: colors.foreground, marginTop: 20 }]}>Deal Preferences</Text>
      <View style={styles.pillContainer}>
        {DEAL_OPTIONS.map(opt => {
          const active = preferences?.deal_preferences?.includes(opt);
          return (
            <TouchableOpacity
              key={opt}
              testID={`deal-${opt.toLowerCase().replace(/\s/g, '-')}`}
              style={[styles.pill, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : 'transparent' }]}
              onPress={() => togglePill(preferences?.deal_preferences || [], opt, 'deal_preferences')}
            >
              <Text style={[styles.pillText, { color: active ? '#FFF' : colors.foreground }]}>{opt}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Schedule */}
      <Text style={[styles.settingTitle, { color: colors.foreground, marginTop: 20 }]}>Active Days</Text>
      <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>Which days should the agent run?</Text>
      <View style={styles.daysContainer}>
        {DAYS.map(day => {
          const active = preferences?.schedule_days?.includes(day);
          return (
            <TouchableOpacity
              key={day}
              testID={`day-${day.toLowerCase()}`}
              style={[styles.dayChip, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : 'transparent' }]}
              onPress={() => togglePill(preferences?.schedule_days || [], day, 'schedule_days')}
            >
              <Text style={[styles.dayText, { color: active ? '#FFF' : colors.foreground }]}>{day.slice(0, 3)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Location Rules */}
      <Text style={[styles.settingTitle, { color: colors.foreground, marginTop: 20 }]}>Location Rules</Text>
      <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>Order when you're at specific locations</Text>
      {['Home', 'Office', 'Gym'].map(loc => {
        const active = preferences?.location_rules?.some((r: any) => r.location === loc && r.active === 'true');
        return (
          <View key={loc} style={[styles.locationRow, { borderColor: colors.border }]}>
            <View style={styles.locationInfo}>
              <Ionicons
                name={loc === 'Home' ? 'home-outline' : loc === 'Office' ? 'business-outline' : 'barbell-outline'}
                size={20}
                color={colors.foreground}
              />
              <Text style={[styles.locationName, { color: colors.foreground }]}>{loc}</Text>
            </View>
            <Switch
              testID={`location-${loc.toLowerCase()}`}
              value={active ?? false}
              onValueChange={(v) => {
                const rules = (preferences?.location_rules || []).filter((r: any) => r.location !== loc);
                if (v) rules.push({ location: loc, active: 'true' });
                savePreferences({ location_rules: rules });
              }}
              trackColor={{ false: colors.border, true: colors.primary + '60' }}
              thumbColor={active ? colors.primary : colors.mutedForeground}
            />
          </View>
        );
      })}

      <View style={{ height: 120 }} />
    </ScrollView>
  );

  const renderChat = () => (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.chatContainer}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 180 : 100}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.chatScroll}
        contentContainerStyle={styles.chatContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {/* Welcome message */}
        {chatMessages.length === 0 && (
          <View style={styles.chatWelcome}>
            <View style={[styles.chatAiIcon, { backgroundColor: colors.primary + '20' }]}>
              <Ionicons name="sparkles" size={28} color={colors.primary} />
            </View>
            <Text style={[styles.chatWelcomeTitle, { color: colors.foreground }]}>DoorDash Ahead Chat</Text>
            <Text style={[styles.chatWelcomeText, { color: colors.mutedForeground }]}>
              Ask me about food recommendations, discuss options, or let me know what you're in the mood for!
            </Text>
          </View>
        )}
        {chatMessages.map((msg, i) => (
          <View
            key={msg.id || i}
            style={[
              styles.chatBubble,
              msg.role === 'user' ? styles.userBubble : styles.aiBubble,
              { backgroundColor: msg.role === 'user' ? colors.primary : colors.muted },
            ]}
          >
            <Text style={[styles.chatBubbleText, { color: msg.role === 'user' ? '#FFF' : colors.foreground }]}>
              {msg.content}
            </Text>
          </View>
        ))}
        {chatLoading && (
          <View style={[styles.chatBubble, styles.aiBubble, { backgroundColor: colors.muted }]}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        )}
      </ScrollView>

      {/* Chat Input */}
      <View style={[styles.chatInputBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <TouchableOpacity testID="clear-chat-btn" onPress={clearChat} style={styles.chatClearBtn}>
          <Ionicons name="trash-outline" size={18} color={colors.mutedForeground} />
        </TouchableOpacity>
        <TextInput
          testID="chat-input"
          style={[styles.chatTextInput, { color: colors.foreground, backgroundColor: colors.muted }]}
          value={chatInput}
          onChangeText={setChatInput}
          placeholder="What are you in the mood for?"
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="send"
          onSubmitEditing={sendChat}
        />
        <TouchableOpacity testID="send-chat-btn" onPress={sendChat} style={[styles.chatSendBtn, { backgroundColor: colors.primary }]} disabled={chatLoading}>
          <Ionicons name="arrow-up" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );

  const renderInsights = () => {
    const maxSpend = analytics?.spending_by_restaurant?.length > 0
      ? Math.max(...analytics.spending_by_restaurant.map((r: any) => r.total))
      : 1;

    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Subscription Banner */}
        <View style={[styles.subBanner, { backgroundColor: subscription?.tier === 'premium' ? '#7B61FF' : subscription?.tier === 'basic' ? colors.primary : colors.muted, borderColor: colors.border }]}>
          <View style={styles.subBannerLeft}>
            <Ionicons name={subscription?.tier === 'free' ? 'sparkles-outline' : 'sparkles'} size={22} color={subscription?.tier === 'free' ? colors.foreground : '#FFF'} />
            <View>
              <Text style={[styles.subBannerTitle, { color: subscription?.tier === 'free' ? colors.foreground : '#FFF' }]}>
                {subscription?.tier_info?.name || 'Free'}
              </Text>
              <Text style={[styles.subBannerPrice, { color: subscription?.tier === 'free' ? colors.mutedForeground : 'rgba(255,255,255,0.8)' }]}>
                {subscription?.tier_info?.price === 0 ? 'Free Plan' : `$${subscription?.tier_info?.price}/mo`}
              </Text>
            </View>
          </View>
          {subscription?.tier !== 'premium' && (
            <TouchableOpacity
              testID="upgrade-btn"
              style={[styles.upgradeBtn, { backgroundColor: subscription?.tier === 'free' ? colors.primary : '#FFF' }]}
              onPress={() => upgradeTier(subscription?.tier === 'free' ? 'basic' : 'premium')}
            >
              <Text style={[styles.upgradeBtnText, { color: subscription?.tier === 'free' ? '#FFF' : '#7B61FF' }]}>
                Upgrade
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Subscription Tiers */}
        {tiers && (
          <View style={styles.tiersContainer}>
            {Object.entries(tiers).map(([key, tier]: [string, any]) => {
              const isActive = subscription?.tier === key;
              const tierColor = key === 'premium' ? '#7B61FF' : key === 'basic' ? colors.primary : colors.mutedForeground;
              return (
                <TouchableOpacity
                  key={key}
                  testID={`tier-${key}`}
                  style={[styles.tierCard, { borderColor: isActive ? tierColor : colors.border, backgroundColor: isActive ? tierColor + '10' : colors.card }]}
                  onPress={() => upgradeTier(key)}
                >
                  <View style={styles.tierHeader}>
                    <Text style={[styles.tierName, { color: isActive ? tierColor : colors.foreground }]}>{tier.name}</Text>
                    {isActive && <View style={[styles.activeBadge, { backgroundColor: tierColor }]}><Text style={styles.activeBadgeText}>Current</Text></View>}
                  </View>
                  <Text style={[styles.tierPrice, { color: tierColor }]}>
                    {tier.price === 0 ? 'Free' : `$${tier.price}/mo`}
                  </Text>
                  {tier.features.map((f: string, i: number) => (
                    <View key={i} style={styles.tierFeatureRow}>
                      <Ionicons name="checkmark-circle" size={14} color={tierColor} />
                      <Text style={[styles.tierFeatureText, { color: colors.foreground }]}>{f}</Text>
                    </View>
                  ))}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Spending Overview */}
        <Text style={[styles.sectionLabel, { color: colors.foreground }]}>Spending Overview</Text>
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statValue, { color: colors.primary }]}>${analytics?.total_spent?.toFixed(2) || '0'}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Total Spent</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statValue, { color: colors.foreground }]}>{analytics?.order_count || 0}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Orders</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statValue, { color: colors.foreground }]}>${analytics?.avg_order_value?.toFixed(2) || '0'}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Avg. Order</Text>
          </View>
        </View>

        {/* Spending by Restaurant (bar chart) */}
        {analytics?.spending_by_restaurant?.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { color: colors.foreground, marginTop: 20 }]}>By Restaurant</Text>
            {analytics.spending_by_restaurant.map((r: any, i: number) => (
              <View key={i} testID={`restaurant-spend-${i}`} style={styles.barRow}>
                <View style={styles.barLabel}>
                  <Image source={{ uri: r.image }} style={styles.barAvatar} />
                  <View style={styles.barLabelInfo}>
                    <Text style={[styles.barName, { color: colors.foreground }]} numberOfLines={1}>{r.name}</Text>
                    <Text style={[styles.barCount, { color: colors.mutedForeground }]}>{r.count} orders</Text>
                  </View>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${Math.max((r.total / maxSpend) * 100, 8)}%`, backgroundColor: colors.primary }]} />
                </View>
                <Text style={[styles.barValue, { color: colors.foreground }]}>${r.total.toFixed(2)}</Text>
              </View>
            ))}
          </>
        )}

        {/* Top Items */}
        {analytics?.top_items?.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { color: colors.foreground, marginTop: 20 }]}>Most Ordered</Text>
            {analytics.top_items.map((item: any, i: number) => (
              <View key={i} testID={`top-item-${i}`} style={[styles.topItemRow, { borderColor: colors.border }]}>
                <View style={[styles.topItemRank, { backgroundColor: i === 0 ? colors.primary + '20' : colors.muted }]}>
                  <Text style={[styles.topItemRankText, { color: i === 0 ? colors.primary : colors.mutedForeground }]}>#{i + 1}</Text>
                </View>
                <View style={styles.topItemInfo}>
                  <Text style={[styles.topItemName, { color: colors.foreground }]}>{item.name}</Text>
                  <Text style={[styles.topItemSub, { color: colors.mutedForeground }]}>{item.count}x ordered · ${item.total_spent.toFixed(2)} spent</Text>
                </View>
              </View>
            ))}
          </>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="sparkles" size={24} color={colors.primary} />
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Ahead</Text>
        </View>
        <View style={[styles.statusDot, { backgroundColor: preferences?.is_active ? '#22C55E' : colors.mutedForeground }]} />
      </View>

      {renderSubTabs()}

      {subTab === 'orders' && renderOrders()}
      {subTab === 'insights' && renderInsights()}
      {subTab === 'settings' && renderSettings()}
      {subTab === 'chat' && renderChat()}

      {/* Notification Overlay */}
      {notification && (
        <Animated.View
          style={[
            styles.notifOverlay,
            { backgroundColor: colors.card, borderColor: colors.border, transform: [{ translateY: notifAnim }] },
          ]}
        >
          <View style={styles.notifHandle} />
          <View style={styles.notifHeader}>
            <View style={[styles.notifDDIcon, { backgroundColor: colors.primary }]}>
              <Text style={styles.notifDDText}>DD</Text>
            </View>
            <View style={styles.notifHeaderInfo}>
              <Text style={[styles.notifHeaderTitle, { color: colors.foreground }]}>DoorDash Ahead</Text>
              <Text style={[styles.notifHeaderTime, { color: colors.mutedForeground }]}>now</Text>
            </View>
            <TouchableOpacity testID="notif-close-btn" onPress={() => dismissSuggestion(notification.id)}>
              <Ionicons name="close" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
          <Image source={{ uri: notification.food_image }} style={styles.notifImage} />
          <Text style={[styles.notifTitle, { color: colors.foreground }]}>
            Order {notification.food_name} for ${notification.total?.toFixed(2)}
          </Text>
          <Text style={[styles.notifSub, { color: colors.mutedForeground }]}>
            From {notification.restaurant_name} · Arrives in {notification.eta_minutes} min
          </Text>
          <TouchableOpacity
            testID="notif-confirm-btn"
            style={[styles.notifConfirmBtn, { backgroundColor: colors.primary }]}
            onPress={() => confirmOrder(notification.id)}
          >
            <Text style={styles.notifConfirmText}>Tap to Confirm</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="notif-view-details-btn"
            onPress={() => {
              hideNotification();
              router.push({ pathname: '/order-detail', params: { suggestionData: JSON.stringify(notification) } });
            }}
          >
            <Text style={[styles.notifViewDetails, { color: colors.primary }]}>View Details & Alternatives</Text>
          </TouchableOpacity>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 28, fontWeight: '800' },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  subTabBar: { flexDirection: 'row', borderBottomWidth: 1, marginHorizontal: 20 },
  subTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, gap: 6 },
  subTabText: { fontSize: 14, fontWeight: '600' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16 },

  // Generate button
  generateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, borderRadius: 100, gap: 8, marginBottom: 20 },
  generateBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },

  // Section
  sectionLabel: { fontSize: 18, fontWeight: '800', marginBottom: 12, marginTop: 8 },

  // Suggestion card
  suggestionCard: { flexDirection: 'row', borderRadius: 16, overflow: 'hidden', borderWidth: 1, marginBottom: 10, alignItems: 'center' },
  suggestionImage: { width: 70, height: 70, borderRadius: 12, margin: 8 },
  suggestionInfo: { flex: 1, paddingVertical: 8 },
  suggestionFood: { fontSize: 15, fontWeight: '700' },
  suggestionRest: { fontSize: 12, marginTop: 1 },
  suggestionPrice: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  suggestionActions: { paddingRight: 10, gap: 6 },
  confirmMiniBtn: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  dismissMiniBtn: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },

  // Order card
  orderCard: { flexDirection: 'row', borderRadius: 16, overflow: 'hidden', borderWidth: 1, marginBottom: 10, alignItems: 'center' },
  orderImage: { width: 70, height: 70, borderRadius: 12, margin: 8 },
  orderInfo: { flex: 1, paddingVertical: 8 },
  orderName: { fontSize: 15, fontWeight: '700' },
  orderItems: { fontSize: 12, marginTop: 1 },
  orderBottom: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  orderTotal: { fontSize: 14, fontWeight: '700' },
  autoBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 100 },
  autoBadgeText: { fontSize: 10, fontWeight: '700' },

  emptyState: { alignItems: 'center', paddingTop: 40, gap: 6 },
  emptyText: { fontSize: 16, fontWeight: '700' },
  emptySubtext: { fontSize: 13, textAlign: 'center' },

  // Settings
  settingTitle: { fontSize: 17, fontWeight: '700' },
  settingDesc: { fontSize: 13, marginTop: 2, marginBottom: 10 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1 },
  autonomyRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  autonomyBtn: { flex: 1, borderWidth: 2, borderRadius: 16, padding: 16, alignItems: 'center', gap: 6 },
  autonomyLabel: { fontSize: 15, fontWeight: '700' },
  autonomySub: { fontSize: 11, textAlign: 'center' },
  budgetRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  budgetInput: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  budgetLabel: { fontSize: 11, fontWeight: '600' },
  budgetValue: { fontSize: 18, fontWeight: '700', marginTop: 2 },
  budgetDash: { fontSize: 18 },
  explorationRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, marginBottom: 4 },
  explorationDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
  explorationLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  explorationLabel: { fontSize: 11 },
  pillContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, borderWidth: 1.5 },
  pillText: { fontSize: 13, fontWeight: '600' },
  daysContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, minWidth: 50, alignItems: 'center' },
  dayText: { fontSize: 13, fontWeight: '600' },
  locationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1 },
  locationInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locationName: { fontSize: 15, fontWeight: '600' },

  // Chat
  chatContainer: { flex: 1 },
  chatScroll: { flex: 1 },
  chatContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  chatWelcome: { alignItems: 'center', paddingVertical: 30, gap: 8 },
  chatAiIcon: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  chatWelcomeTitle: { fontSize: 18, fontWeight: '700' },
  chatWelcomeText: { fontSize: 13, textAlign: 'center', lineHeight: 18, maxWidth: 280 },
  chatBubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, marginBottom: 8, maxWidth: '80%' },
  userBubble: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  aiBubble: { alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  chatBubbleText: { fontSize: 14, lineHeight: 20 },
  chatInputBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, gap: 8 },
  chatClearBtn: { padding: 6 },
  chatTextInput: { flex: 1, fontSize: 15, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 100 },
  chatSendBtn: { width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },

  // Notification overlay
  notifOverlay: { position: 'absolute', top: 50, left: 16, right: 16, borderRadius: 20, padding: 16, borderWidth: 1, elevation: 10, zIndex: 100 },
  notifHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#666', alignSelf: 'center', marginBottom: 12 },
  notifHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  notifDDIcon: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  notifDDText: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  notifHeaderInfo: { flex: 1, marginLeft: 8 },
  notifHeaderTitle: { fontSize: 13, fontWeight: '700' },
  notifHeaderTime: { fontSize: 11 },
  notifImage: { width: '100%', height: 140, borderRadius: 12, marginBottom: 10 },
  notifTitle: { fontSize: 17, fontWeight: '700', marginBottom: 2 },
  notifSub: { fontSize: 13, marginBottom: 14 },
  notifConfirmBtn: { borderRadius: 100, paddingVertical: 14, alignItems: 'center', marginBottom: 8 },
  notifConfirmText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  notifViewDetails: { fontSize: 14, fontWeight: '600', textAlign: 'center', paddingVertical: 4 },

  // Insights & Subscription
  subBanner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1 },
  subBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  subBannerTitle: { fontSize: 16, fontWeight: '800' },
  subBannerPrice: { fontSize: 12, marginTop: 1 },
  upgradeBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 100 },
  upgradeBtnText: { fontSize: 13, fontWeight: '700' },
  tiersContainer: { gap: 10, marginBottom: 20 },
  tierCard: { borderWidth: 2, borderRadius: 16, padding: 16 },
  tierHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  tierName: { fontSize: 16, fontWeight: '800' },
  activeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 100 },
  activeBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  tierPrice: { fontSize: 22, fontWeight: '800', marginBottom: 10 },
  tierFeatureRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  tierFeatureText: { fontSize: 13 },
  statsGrid: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  statCard: { flex: 1, borderRadius: 16, padding: 14, borderWidth: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 },
  barLabel: { flexDirection: 'row', alignItems: 'center', gap: 8, width: 130 },
  barAvatar: { width: 28, height: 28, borderRadius: 6 },
  barLabelInfo: { flex: 1 },
  barName: { fontSize: 12, fontWeight: '600' },
  barCount: { fontSize: 10 },
  barTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(128,128,128,0.15)', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  barValue: { fontSize: 13, fontWeight: '700', width: 55, textAlign: 'right' },
  topItemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1 },
  topItemRank: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  topItemRankText: { fontSize: 12, fontWeight: '800' },
  topItemInfo: { flex: 1 },
  topItemName: { fontSize: 14, fontWeight: '700' },
  topItemSub: { fontSize: 12, marginTop: 1 },
});
