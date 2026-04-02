import { Stack } from 'expo-router';
import { useState, createContext, useContext } from 'react';
import { StatusBar } from 'expo-status-bar';

// Theme context
type ThemeMode = 'light' | 'dark';
interface ThemeContextType {
  mode: ThemeMode;
  toggle: () => void;
  colors: typeof LIGHT_COLORS;
}

const LIGHT_COLORS = {
  background: '#FFFFFF',
  foreground: '#1A1A1A',
  primary: '#FF3008',
  primaryForeground: '#FFFFFF',
  card: '#FFFFFF',
  cardForeground: '#1A1A1A',
  border: '#E5E5E5',
  muted: '#F5F5F5',
  mutedForeground: '#737373',
  secondaryBg: '#F7F7F7',
};

const DARK_COLORS = {
  background: '#121212',
  foreground: '#FAFAFA',
  primary: '#FF3008',
  primaryForeground: '#FFFFFF',
  card: '#1A1A1A',
  cardForeground: '#FAFAFA',
  border: '#262626',
  muted: '#1E1E1E',
  mutedForeground: '#999999',
  secondaryBg: '#1A1A1A',
};

export const ThemeContext = createContext<ThemeContextType>({
  mode: 'dark',
  toggle: () => {},
  colors: DARK_COLORS,
});

export const useTheme = () => useContext(ThemeContext);

// Auth context
interface AuthContextType {
  user: any;
  setUser: (user: any) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  setUser: () => {},
  logout: () => {},
});

export const useAuth = () => useContext(AuthContext);

export default function RootLayout() {
  const [mode, setMode] = useState<ThemeMode>('dark');
  const [user, setUser] = useState<any>(null);

  const colors = mode === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  const toggle = () => setMode(m => (m === 'dark' ? 'light' : 'dark'));

  const logout = () => setUser(null);

  return (
    <ThemeContext.Provider value={{ mode, toggle, colors }}>
      <AuthContext.Provider value={{ user, setUser, logout }}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="order-detail" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
      </AuthContext.Provider>
    </ThemeContext.Provider>
  );
}
