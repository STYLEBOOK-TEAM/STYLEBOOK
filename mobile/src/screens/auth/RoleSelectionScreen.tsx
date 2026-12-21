import React, { useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated, Easing, Dimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import ThemedScreen from '../../components/ThemedScreen';

import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';
const { width } = Dimensions.get('window');

interface RoleCardProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
  translateX: Animated.Value;
  scale: Animated.Value;
  onPress: () => void;
}

function RoleCard({ icon, title, desc, translateX, scale, onPress }: RoleCardProps) {
  const { theme } = useTheme();
  return (
    <Animated.View style={{ transform: [{ translateX }, { scale }] }}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <View style={[styles.cardIcon, { backgroundColor: theme.accentLight }]}>
          <Ionicons name={icon} size={26} color={theme.accent} />
        </View>
        <View style={styles.cardText}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{title}</Text>
          <Text style={[styles.cardDesc, { color: theme.textSecondary }]}>{desc}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.textTertiary} />
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function RoleSelectionScreen({ navigation }: any) {
  const { theme } = useTheme();

  const titleFade = useRef(new Animated.Value(0)).current;
  const titleSlide = useRef(new Animated.Value(24)).current;
  const customerX = useRef(new Animated.Value(-width)).current;
  const ownerX = useRef(new Animated.Value(width)).current;
  const customerScale = useRef(new Animated.Value(1)).current;
  const ownerScale = useRef(new Animated.Value(1)).current;
  const screenFade = useRef(new Animated.Value(1)).current;

  const playEntrance = () => {
    titleFade.setValue(0);
    titleSlide.setValue(24);
    customerX.setValue(-width);
    ownerX.setValue(width);
    customerScale.setValue(1);
    ownerScale.setValue(1);
    screenFade.setValue(1);

    Animated.sequence([
      Animated.parallel([
        Animated.timing(titleFade, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(titleSlide, {
          toValue: 0, duration: 400, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
      ]),
      Animated.stagger(150, [
        Animated.spring(customerX, { toValue: 0, friction: 9, tension: 45, useNativeDriver: true }),
        Animated.spring(ownerX, { toValue: 0, friction: 9, tension: 45, useNativeDriver: true }),
      ]),
    ]).start();
  };

  // Replays every time the screen regains focus, which is what rebuilds the screen after
  // the user backs out of a login screen. useFocusEffect is used rather than a manual
  // 'focus' listener because it also runs on first mount, so there is one code path.
  useFocusEffect(useCallback(() => { playEntrance(); }, []));

  const choose = (role: 'customer' | 'owner') => {
    const pressedScale = role === 'customer' ? customerScale : ownerScale;
    const otherX = role === 'customer' ? ownerX : customerX;
    const otherTarget = role === 'customer' ? width : -width;

    Animated.parallel([
      Animated.sequence([
        Animated.timing(pressedScale, { toValue: 1.05, duration: 160, useNativeDriver: true }),
        Animated.timing(pressedScale, { toValue: 1.02, duration: 120, useNativeDriver: true }),
      ]),
      Animated.timing(otherX, {
        toValue: otherTarget, duration: 280, easing: Easing.in(Easing.cubic), useNativeDriver: true,
      }),
      Animated.timing(titleFade, { toValue: 0, duration: 280, useNativeDriver: true }),
    ]).start(() => {
      // Deliberately no whole-screen fade before navigating. Fading the container to
      // opacity 0 left this screen invisible when the user came back to it — and an
      // invisible view still receives touches, so the only way forward was tapping blind
      // until you happened to hit a card.
      navigation.navigate(role === 'customer' ? 'CustomerLogin' : 'OwnerLogin');
    });
  };

  return (
    <ThemedScreen style={styles.screen}>
      <Animated.View style={[styles.container, { opacity: screenFade }]}>
        <Animated.View style={{ opacity: titleFade, transform: [{ translateY: titleSlide }] }}>
          <Text style={[styles.title, { color: theme.text }]}>How will you use StyleBook?</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Customers book appointments. Shop owners take them.
          </Text>
        </Animated.View>

        <View style={styles.cards}>
          <RoleCard
            icon="people"
            title="I want to book"
            desc="Find a barber, salon, spa or nail tech near you and pick a time."
            translateX={customerX}
            scale={customerScale}
            onPress={() => choose('customer')}
          />
          <RoleCard
            icon="storefront"
            title="I run a shop"
            desc="List your services and prices, take bookings and record payments."
            translateX={ownerX}
            scale={ownerScale}
            onPress={() => choose('owner')}
          />
        </View>

      </Animated.View>
    </ThemedScreen>
  );
}

const styles = createStyles({
  screen: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 48, paddingBottom: 24 },
  title: { fontSize: 28, fontFamily: FONTS.heading, alignSelf: 'flex-start' },
  subtitle: { fontSize: 15, marginTop: 8, lineHeight: 21, alignSelf: 'flex-start' },
  cards: { gap: 12, marginTop: 32 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    borderRadius: 16, borderWidth: 1, padding: 18,
  },
  cardIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 18, fontWeight: '700' },
  cardDesc: { fontSize: 14, marginTop: 4, lineHeight: 19 },
});
