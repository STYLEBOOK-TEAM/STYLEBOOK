import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  ImageBackground,
  useWindowDimensions,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import ThemedScreen from '../components/ThemedScreen';
import { FONTS } from '../theme/fonts';

// What StyleBook actually does, in plain words. Built around a real photo rather than
// icons in circles.
const slides = [
  {
    key: 'discover',
    title: 'Barbers, salons and spas near you',
    subtitle: 'See prices, photos, reviews and opening hours before you go.',
  },
  {
    key: 'booking',
    title: 'Pick a time that is really free',
    subtitle: 'Choose the service and the stylist. Only times the shop can take are shown.',
  },
  {
    key: 'payment',
    title: 'Pay at the shop, your way',
    subtitle: 'Cash or mobile money. Afterwards, leave a review with a photo of your new look.',
  },
];

const AUTO_ADVANCE_INTERVAL = 4000;

export default function OnboardingScreen({ navigation }: any) {
  const { theme, isDark, toggleTheme } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [ready, setReady] = useState(false);
  const transition = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!ready) {
      setReady(true);
      return;
    }
    transition.setValue(0);
    Animated.timing(transition, {
      toValue: 1,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [page, ready, transition]);

  useEffect(() => {
    const timer = setInterval(() => {
      setPage((current) => (current + 1) % slides.length);
    }, AUTO_ADVANCE_INTERVAL);
    return () => clearInterval(timer);
  }, []);

  const handleGetStarted = () => {
    navigation.navigate('RoleSelection');
  };

  const slideTranslate = transition.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });

  return (
    <ThemedScreen style={styles.screen}>
      <ImageBackground
        source={require('../../assets/onboarding.jpg')}
        resizeMode="cover"
        style={styles.background}
      >
        {/* Darkens the bottom of the photo so the white text stays readable. */}
        <LinearGradient
          colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.85)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFillObject}
        />

        <View style={styles.topBar}>
          <Text style={styles.wordmark}>StyleBook</Text>
          <TouchableOpacity activeOpacity={0.7} onPress={toggleTheme} style={styles.themeToggle}>
            <Ionicons name={isDark ? 'sunny' : 'moon'} size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.bottom}>
          <Animated.View style={{ opacity: transition, transform: [{ translateY: slideTranslate }] }}>
            <Text style={styles.title}>{slides[page].title}</Text>
            <Text style={styles.subtitle}>{slides[page].subtitle}</Text>
          </Animated.View>

          <View style={styles.indicatorRow}>
            {slides.map((item, index) => (
              <TouchableOpacity key={item.key} onPress={() => setPage(index)} hitSlop={8}>
                <View
                  style={[
                    styles.indicator,
                    {
                      backgroundColor: index === page ? theme.accent : 'rgba(255,255,255,0.45)',
                      width: index === page ? 24 : 8,
                    },
                  ]}
                />
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleGetStarted}
            style={[styles.actionButton, { backgroundColor: theme.accent, width: screenWidth - 48 }]}
          >
            <Text style={styles.actionText}>Get started</Text>
          </TouchableOpacity>
          <Text style={styles.terms}>By continuing, you agree to our terms and conditions</Text>
        </View>
      </ImageBackground>
    </ThemedScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  background: { flex: 1, justifyContent: 'space-between' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 24, paddingTop: 18,
  },
  wordmark: { fontSize: 24, fontFamily: FONTS.heading, color: '#FFFFFF' },
  themeToggle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: { paddingHorizontal: 24, paddingBottom: 28 },
  title: { fontSize: 32, lineHeight: 38, fontFamily: FONTS.heading, color: '#FFFFFF' },
  subtitle: { fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.88)', marginTop: 10, minHeight: 44 },
  indicatorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 22, marginBottom: 22 },
  indicator: { height: 6, borderRadius: 3 },
  actionButton: {
    alignSelf: 'center',
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  terms: { fontSize: 11, textAlign: 'center', marginTop: 12, color: 'rgba(255,255,255,0.7)' },
});
