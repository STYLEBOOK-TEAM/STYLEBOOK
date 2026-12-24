import 'react-native-gesture-handler';
import React, { useEffect, useState } from 'react';
import { LogBox } from 'react-native';

// Hide dev-only warnings (Expo Go limitations; not present in real builds)
LogBox.ignoreLogs([
  /expo-notifications/,
  /SafeAreaView has been deprecated/,
  /ImagePicker.MediaTypeOptions/,
]);
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { AuthProvider } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { LanguageProvider } from './src/context/LanguageContext';
import AppNavigator from './src/navigation/AppNavigator';
import { SheetHost } from './src/components/BottomSheet';
import { wakeServer } from './src/services/api';
import { useFonts, YoungSerif_400Regular } from '@expo-google-fonts/young-serif';

function AppContent() {
  const { isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AppNavigator />
    </>
  );
}

export default function App() {
  // Wake the backend straight away (the free host sleeps when idle).
  useEffect(() => {
    wakeServer();
  }, []);

  // Heading font. Wait briefly for it so headings don't jump from one font to another,
  // but never block the app: if it fails or is slow, carry on with the phone's font.
  const [fontsLoaded, fontError] = useFonts({ YoungSerif_400Regular });
  const [fontWaitOver, setFontWaitOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setFontWaitOver(true), 1500);
    return () => clearTimeout(timer);
  }, []);
  if (!fontsLoaded && !fontError && !fontWaitOver) {
    return null;
  }

  // SafeAreaProvider must wrap everything: it measures the device's real insets —
  // Android's status bar, the iPhone notch and home indicator — and feeds them to
  // every SafeAreaView below. Without it those insets read as zero and content
  // slides under the status bar.
  return (
    <SafeAreaProvider>
      {/* Tracks the on-screen keyboard so forms can move the box being typed in into view. */}
      <KeyboardProvider>
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              {/* Draws the app's pop-up sheets above every screen (see BottomSheet). */}
              <SheetHost>
                <AppContent />
              </SheetHost>
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}