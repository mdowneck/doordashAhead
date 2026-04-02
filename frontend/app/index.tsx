import { useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, Image, ActivityIndicator, Keyboard,
  SafeAreaView, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth, useTheme } from './_layout';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function LoginScreen() {
  const { setUser } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = useCallback(async () => {
    Keyboard.dismiss();
    if (!email.trim()) { setError('Please enter your email'); return; }
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password: password || 'demo' }),
      });
      const data = await res.json();
      if (data.user_id) {
        setUser(data);
        // Seed data for demo
        fetch(`${BACKEND_URL}/api/seed`, { method: 'POST' }).catch(() => {});
        // Navigate to tabs
        router.replace('/(tabs)/home');
      } else {
        setError('Login failed. Please try again.');
      }
    } catch (e) {
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [email, password, setUser, router]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* DoorDash Logo Area */}
          <View style={styles.logoArea}>
            <View style={[styles.logoCircle, { backgroundColor: colors.primary }]}>
              <Text style={styles.logoText}>DD</Text>
            </View>
            <Text style={[styles.brandName, { color: colors.foreground }]}>DoorDash</Text>
            <Text style={[styles.tagline, { color: colors.mutedForeground }]}>Delivery & Takeout</Text>
          </View>

          {/* Login Form */}
          <View style={styles.formArea}>
            <Text style={[styles.welcomeText, { color: colors.foreground }]}>Sign in to your account</Text>

            <View style={[styles.inputWrapper, { backgroundColor: colors.muted, borderColor: colors.border }]}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Email</Text>
              <TextInput
                testID="login-email-input"
                style={[styles.input, { color: colors.foreground }]}
                value={email}
                onChangeText={setEmail}
                placeholder="your@email.com"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={[styles.inputWrapper, { backgroundColor: colors.muted, borderColor: colors.border }]}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Password</Text>
              <TextInput
                testID="login-password-input"
                style={[styles.input, { color: colors.foreground }]}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter password"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              testID="login-submit-button"
              style={[styles.loginBtn, { backgroundColor: colors.primary }]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.loginBtnText}>Sign In</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              testID="demo-login-button"
              style={[styles.demoBtn, { borderColor: colors.border }]}
              onPress={() => { setEmail('demo@doordash.com'); setPassword('demo'); }}
              activeOpacity={0.7}
            >
              <Text style={[styles.demoBtnText, { color: colors.mutedForeground }]}>
                Use Demo Account
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
            By signing in, you agree to DoorDash's Terms & Privacy
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 40 },
  logoArea: { alignItems: 'center', marginBottom: 40 },
  logoCircle: { width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  logoText: { color: '#FFF', fontSize: 28, fontWeight: '800' },
  brandName: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  tagline: { fontSize: 15, marginTop: 4 },
  formArea: { marginBottom: 32 },
  welcomeText: { fontSize: 18, fontWeight: '600', marginBottom: 20, textAlign: 'center' },
  inputWrapper: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, marginBottom: 12 },
  inputLabel: { fontSize: 12, fontWeight: '600', marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { fontSize: 16, height: 28, padding: 0 },
  errorText: { color: '#FF3008', fontSize: 13, marginBottom: 8, textAlign: 'center' },
  loginBtn: { borderRadius: 100, height: 52, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  loginBtnText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  demoBtn: { borderRadius: 100, height: 48, justifyContent: 'center', alignItems: 'center', marginTop: 12, borderWidth: 1.5 },
  demoBtnText: { fontSize: 15, fontWeight: '600' },
  footerText: { fontSize: 12, textAlign: 'center', lineHeight: 18 },
});
