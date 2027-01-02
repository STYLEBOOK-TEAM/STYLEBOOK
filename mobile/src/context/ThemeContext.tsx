import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
  theme: typeof darkTheme;
}

// StyleBook's own colours (see theme/brand.ts): deep green for actions and highlights, taken
// from the green in the app icon, on plain neutral backgrounds. Text on a green button is
// white (ON_ACCENT).
export const ON_ACCENT = '#FFFFFF';

export const darkTheme = {
  background: '#0F1412',
  surface: '#18201C',
  surfaceSecondary: '#212B26',
  text: '#EEF3F0',
  textSecondary: '#9DAAA3',
  textTertiary: '#69766F',
  border: '#2A3530',
  accent: '#2E8A66',
  accentLight: 'rgba(46,138,102,0.18)',
  card: '#18201C',
  input: '#1C2521',
  tabBar: '#0F1412',
  tabBarBorder: '#212B26',
};

export const lightTheme = {
  background: '#F5F6F4',
  surface: '#FFFFFF',
  surfaceSecondary: '#ECEEEB',
  text: '#14211B',
  textSecondary: '#55615B',
  textTertiary: '#8C958F',
  border: '#E1E5E2',
  accent: '#1E5B47',
  accentLight: 'rgba(30,91,71,0.10)',
  card: '#FFFFFF',
  input: '#ECEEEB',
  tabBar: '#FFFFFF',
  tabBarBorder: '#E1E5E2',
};

const THEME_KEY = 'stylebook_theme';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Light mode is the default
  const [isDark, setIsDark] = useState(false);

  // Load saved preference on startup (stays light if nothing saved)
  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((saved) => {
      if (saved === 'dark') setIsDark(true);
    });
  }, []);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      AsyncStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      return next;
    });
  };

  return (
    <ThemeContext.Provider value={{
      isDark,
      toggleTheme,
      theme: isDark ? darkTheme : lightTheme,
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};