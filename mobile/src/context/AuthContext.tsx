import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerForPush, unregisterForPush } from '../services/push';
import api from '../services/api';

interface User {
  userId: string;
  email: string;
  fullName: string;
  role: 'CUSTOMER' | 'OWNER';
  shopId?: string;
  emailVerified: boolean;
  phone?: string;
  /** App administrator: sees the shop approval screens instead of the customer app. */
  admin?: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, user: User) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * True when a saved sign-in token is past its expiry (tokens last 30 days) or can't be
 * read. An expired token would make every request fail, so the user is asked to sign in
 * again instead of landing in an app that can't load anything.
 */
function isTokenExpired(token: string): boolean {
  try {
    const payload = token.split('.')[1];
    if (!payload || typeof atob !== 'function') return true;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const { exp } = JSON.parse(atob(padded));
    // Treat it as expired a minute early so it can't run out mid-request.
    return typeof exp !== 'number' || exp * 1000 < Date.now() + 60_000;
  } catch {
    return true;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      // true: stay signed in between app restarts (until the 30-day token runs out).
      // false: always show the sign-in screen when the app opens.
      const REMEMBER_LOGIN = true;

      if (!REMEMBER_LOGIN) {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
        setIsLoading(false);
        return;
      }

      const storedToken = await AsyncStorage.getItem('token');
      const storedUser = await AsyncStorage.getItem('user');
      if (storedToken && isTokenExpired(storedToken)) {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
      } else if (storedToken && storedUser) {
        const restored: User = JSON.parse(storedUser);
        setToken(storedToken);
        setUser(restored);
        checkSessionStillValid(restored);
      }
    } catch (error) {
      console.error('Error loading auth:', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * If the server has no permanent database, it starts from fresh demo data when it restarts,
   * so an account saved on the phone may no longer exist there. Asks the server once (with a long timeout, as it
   * may still be waking) and signs out if it no longer knows this account. A network
   * problem keeps the session: only a clear "unknown account" answer ends it.
   */
  const checkSessionStillValid = async (restored: User) => {
    try {
      const path = restored.role === 'OWNER' ? '/shops/my-shop' : '/bookings/upcoming';
      await api.get(path, { timeout: 120000 });
    } catch (error: any) {
      const status = error?.response?.status;
      const message = String(error?.response?.data?.error ?? '');
      if (status === 401 || status === 403 || (status === 400 && message.includes('User not found'))) {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
        setToken(null);
        setUser(null);
      }
    }
  };

  const login = async (newToken: string, newUser: User) => {
    await AsyncStorage.setItem('token', newToken);
    await AsyncStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);

    // Claim this device's push token for the account that just signed in.
    // Deliberately not awaited — a slow or denied permission prompt shouldn't
    // hold up navigation into the app.
    registerForPush();
  };

  const logout = async () => {
    // Stop push before the auth token goes away, since the call needs it.
    await unregisterForPush();

    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};