import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Image,
  PanResponder,
  AccessibilityInfo,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FONTS } from '../theme/fonts';
import { createStyles } from '../theme/responsive';

/**
 * First screen of the app: a short animation (about 8 seconds) in three parts.
 *  1. "StyleBook" writes itself; the line under it shows each kind of work (scissors, comb,
 *     nail polish, spa leaf, makeup brush) and ends on a booking tick.
 *  2. Ghana draws itself and demo shop logos drop in as pins. Tapping a pin names the shop.
 *  3. It zooms into Kofi's in Madina and one booking plays out. Tapping a time books it.
 * It plays once and waits on the last part. People can swipe between parts or press Skip.
 * With "reduce motion" on, it shows the last part without animating.
 * Built with React Native's Animated and react-native-svg only.
 */

const BG = '#12332A';
const MINT = '#7FD3AE';
const GREEN = '#1E5B47';
const BUTTON = '#2E8A66';

// Ghana's outline (Natural Earth, public domain), projected to a 210 x 305 box.
const GHANA =
  'M202.9,242.5 L130.7,269.4 L105.2,285.2 L63.7,298.5 L22.7,285.5 L24.8,267.3 L4.9,227.7 ' +
  'L16.9,175.7 L36.2,137.1 L24.0,71.6 L17.8,37.0 L18.8,10.9 L98.7,8.7 L119.1,12.1 L133.9,4.7 ' +
  'L155.2,8.3 L151.8,22.7 L171.0,46.4 L170.9,79.8 L175.3,116.0 L186.9,132.8 L176.7,174.3 ' +
  'L180.3,197.1 L192.6,226.3 L202.9,242.5 Z';
const MAP_W = 240;
const MAP_H = 349;
const K = MAP_W / 210;

const PINS = [
  { x: 115.5, y: 82.8, name: 'Northern Kings Barbershop', town: 'Tamale', logo: require('../../assets/intro/fuseini.jpg') },
  { x: 81.9, y: 207.9, name: 'Fresh Lines Barber Studio', town: 'Ayeduase, Kumasi', logo: require('../../assets/intro/yaw.jpg') },
  { x: 175.7, y: 211.6, name: 'Volta Cutz', town: 'Ho', logo: require('../../assets/intro/selorm.jpg') },
  { x: 73.1, y: 288.4, name: 'Shea Glow Spa', town: 'Takoradi', logo: require('../../assets/intro/abena.jpg') },
  { x: 146.5, y: 253.7, name: "Kofi's Barbering Salon", town: 'Madina, Accra', logo: require('../../assets/intro/kofi.jpg') },
];
const KOFI = PINS[4];

const SLOTS: [string, boolean][] = [['09:30', false], ['10:00', true], ['10:30', false], ['11:30', false]];
const AUTO_SLOT = 2;

const CAPTIONS = [
  { title: 'Book your barber, salon or spa', sub: 'The easy way to book in Ghana.' },
  { title: 'Barbers, salons and spas near you', sub: 'See prices, photos, reviews and opening hours before you go.' },
  { title: 'Pick a time that is really free', sub: 'Choose the service and the stylist. Only times the shop can take are shown.' },
  { title: 'Pay at the shop, your way', sub: 'Cash or mobile money. Afterwards, leave a review with a photo.' },
];

// The tools that run along the line, then the booking tick.
function ToolIcon({ index }: { index: number }) {
  const p = { stroke: '#FFFFFF', strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={30} height={30} viewBox="0 0 24 24">
      {index === 0 && (<>
        <Circle cx={6} cy={6} r={3} {...p} /><Circle cx={6} cy={18} r={3} {...p} />
        <Path d="M8.5 7.6 21 18M8.5 16.4 21 6" {...p} />
      </>)}
      {index === 1 && (<>
        <Rect x={3} y={7} width={18} height={4} rx={1.5} {...p} />
        <Path d="M5 11v6M8 11v6M11 11v6M14 11v6M17 11v6M20 11v4" {...p} />
      </>)}
      {index === 2 && (<>
        <Rect x={9} y={3} width={6} height={6} rx={1} {...p} />
        <Rect x={6} y={9} width={12} height={12} rx={3.5} {...p} />
      </>)}
      {index === 3 && (<>
        <Path d="M5 19C5 10 11 5 20 4c0 9-6 15-15 15Z" {...p} /><Path d="M5 19 14 10" {...p} />
      </>)}
      {index === 4 && (<>
        <Path d="M4 20 12 12" {...p} /><Path d="M12 12c1-4 4-7 8-8-1 4-4 7-8 8Z" {...p} fill="#FFFFFF" />
      </>)}
      {index === 5 && (<>
        <Circle cx={12} cy={12} r={9} {...p} /><Path d="m8 12.5 3 3 5-6" {...p} />
      </>)}
    </Svg>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

export default function OnboardingScreen({ navigation }: any) {
  const { width: screenW } = useWindowDimensions();
  const [stageH, setStageH] = useState(0);
  const [scene, setScene] = useState(-1);
  const [caption, setCaption] = useState(0);
  const [tool, setTool] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [tip, setTip] = useState<number | null>(null);
  const [wordW, setWordW] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const userPicked = useRef(false);
  const sceneRef = useRef(-1);

  // Animated values
  const write = useRef(new Animated.Value(0)).current;    // 0..1 reveals the word
  const line = useRef(new Animated.Value(0)).current;     // 0..1 draws the line
  const toolOpacity = useRef(new Animated.Value(0)).current;
  const up = useRef(new Animated.Value(0)).current;       // 0 centre, 1 top bar
  const mapOn = useRef(new Animated.Value(0)).current;    // 0..1 outline drawn
  const zoom = useRef(new Animated.Value(0)).current;     // 0..1 zoom into Accra
  const pins = useRef(PINS.map(() => new Animated.Value(0))).current;
  const card = useRef(new Animated.Value(0)).current;
  const done = useRef(new Animated.Value(0)).current;     // booking confirmed
  const capFade = useRef(new Animated.Value(1)).current;
  const go = useRef(new Animated.Value(0)).current;

  const later = (f: () => void, ms: number) => { timers.current.push(setTimeout(f, ms)); };
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => clearTimers(), []);

  const showCaption = (i: number) => {
    Animated.timing(capFade, { toValue: 0, duration: 120, useNativeDriver: true }).start(() => {
      setCaption(i);
      Animated.timing(capFade, { toValue: 1, duration: 380, useNativeDriver: true }).start();
    });
  };

  const book = (i: number) => {
    setPicked(i);
    later(() => {
      Animated.timing(done, { toValue: 1, duration: 400, useNativeDriver: true }).start();
      Animated.timing(go, { toValue: 1, duration: 500, useNativeDriver: true }).start();
      showCaption(3);
    }, 350);
  };

  const t = (v: Animated.Value, toValue: number, duration: number, delay = 0, easing = Easing.out(Easing.cubic)) =>
    Animated.timing(v, { toValue, duration, delay, easing, useNativeDriver: false });

  const show = (s: number, instant = false) => {
    clearTimers();
    sceneRef.current = s;
    setScene(s);
    setTip(null);
    setPicked(null);
    userPicked.current = false;
    [done, card, zoom, go].forEach((v) => v.setValue(0));

    if (s === 0) {
      setCaption(0); capFade.setValue(1);
      up.setValue(0); mapOn.setValue(0); pins.forEach((p) => p.setValue(0));
      if (instant) { write.setValue(1); line.setValue(1); return; }
      write.setValue(0); line.setValue(0); toolOpacity.setValue(0); setTool(0);
      Animated.sequence([
        t(write, 1, 900, 0, Easing.linear),
        Animated.parallel([
          t(line, 1, 750),
          Animated.sequence([t(toolOpacity, 1, 120), Animated.delay(780), t(toolOpacity, 0, 220)]),
        ]),
      ]).start();
      [1, 2, 3, 4, 5].forEach((i) => later(() => setTool(i), 900 + i * 150));
      later(() => show(1), 2100);
      return;
    }

    write.setValue(1); line.setValue(1); toolOpacity.setValue(0);
    if (instant) up.setValue(1); else t(up, 1, 700).start();

    if (s === 1) {
      showCaption(1);
      if (instant) { mapOn.setValue(1); pins.forEach((p) => p.setValue(1)); return; }
      mapOn.setValue(0); pins.forEach((p) => p.setValue(0));
      t(mapOn, 1, 1300, 200).start();
      // Pins drop in once the outline is mostly drawn.
      later(() => Animated.stagger(140, pins.map((p) =>
        Animated.spring(p, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }))).start(), 900);
      later(() => show(2), 3300);
      return;
    }

    // s === 2
    mapOn.setValue(1); pins.forEach((p) => p.setValue(1));
    showCaption(2);
    if (instant) { zoom.setValue(1); card.setValue(1); return; }
    t(zoom, 1, 800).start();
    later(() => Animated.timing(card, { toValue: 1, duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(), 350);
    later(() => { if (!userPicked.current) book(AUTO_SLOT); }, 2200);
  };

  const showEnd = () => { show(2, true); book(AUTO_SLOT); };

  useEffect(() => {
    if (!wordW || !stageH || sceneRef.current !== -1) return;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => (reduce ? showEnd() : show(0)))
      .catch(() => show(0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordW, stageH]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) < 50) return;
      const next = Math.max(0, Math.min(2, sceneRef.current + (g.dx < 0 ? 1 : -1)));
      if (next !== sceneRef.current) show(next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  // Word position: centred, then small in the top bar.
  const WORD_H = 60;
  const SMALL = 0.52;
  const startLeft = (screenW - wordW) / 2;
  const endLeft = 20 - (wordW * (1 - SMALL)) / 2;
  const wordStyle = {
    left: up.interpolate({ inputRange: [0, 1], outputRange: [startLeft, endLeft] }),
    top: up.interpolate({ inputRange: [0, 1], outputRange: [stageH * 0.34, 10 - (WORD_H * (1 - SMALL)) / 2] }),
    transform: [{ scale: up.interpolate({ inputRange: [0, 1], outputRange: [1, SMALL] }) }],
  };

  // Zoom keeps Kofi's pin in place while everything grows around it.
  const S = 3.2;
  const dx = KOFI.x * K - MAP_W / 2;
  const dy = KOFI.y * K - MAP_H / 2;
  const mapTop = 70;
  const mapFit = stageH ? Math.min(1, Math.max(0.6, (stageH - mapTop - 10) / MAP_H)) : 1;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.stage} onLayout={(e) => setStageH(e.nativeEvent.layout.height)} {...pan.panHandlers}>
        {/* Map: shrunk to fit on short screens */}
        <View
          pointerEvents="box-none"
          style={[styles.map, {
            top: mapTop - (MAP_H * (1 - mapFit)) / 2,
            left: (screenW - MAP_W) / 2,
            transform: [{ scale: mapFit }],
          }]}
        >
        <Animated.View
          pointerEvents={scene === 1 ? 'auto' : 'none'}
          style={[styles.mapInner, {
            opacity: Animated.multiply(
              mapOn.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 1] }),
              zoom.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1, 0] }),
            ),
            transform: [
              { translateX: zoom.interpolate({ inputRange: [0, 1], outputRange: [0, -(S - 1) * dx] }) },
              { translateY: zoom.interpolate({ inputRange: [0, 1], outputRange: [0, -(S - 1) * dy] }) },
              { scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, S] }) },
            ],
          }]}
        >
          <Svg width={MAP_W} height={MAP_H} viewBox="0 0 210 305">
            <AnimatedPath
              d={GHANA}
              stroke={MINT}
              strokeWidth={1.6}
              strokeLinejoin="round"
              fill={MINT}
              fillOpacity={mapOn.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 0, 0.1] }) as any}
              strokeDasharray="1000"
              strokeDashoffset={mapOn.interpolate({ inputRange: [0, 1], outputRange: [1000, 0] }) as any}
            />
          </Svg>
          {PINS.map((p, i) => (
            <Animated.View
              key={p.name}
              style={[styles.pinWrap, {
                left: p.x * K - 17,
                top: p.y * K - 17,
                opacity: pins[i],
                transform: [{ translateY: pins[i].interpolate({ inputRange: [0, 1], outputRange: [-26, 0] }) }],
              }]}
            >
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => { clearTimers(); setTip(i); later(() => setTip(null), 2200); later(() => show(2), 2600); }}
                accessibilityLabel={p.name}
              >
                <Image source={p.logo} style={styles.pin} />
              </TouchableOpacity>
            </Animated.View>
          ))}
          {tip !== null && (
            <View style={[styles.tip, { left: PINS[tip].x * K - 90, top: PINS[tip].y * K - 70 }]}>
              <Text style={styles.tipName} numberOfLines={1}>{PINS[tip].name}</Text>
              <Text style={styles.tipTown}>{PINS[tip].town}</Text>
            </View>
          )}
        </Animated.View>
        </View>

        {/* Booking card */}
        <Animated.View
          pointerEvents={scene === 2 ? 'auto' : 'none'}
          style={[styles.card, {
            opacity: card,
            transform: [
              { translateY: card.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
              { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
            ],
          }]}
        >
          <View style={styles.shopRow}>
            <Image source={KOFI.logo} style={styles.shopLogo} />
            <View style={{ flex: 1 }}>
              <Text style={styles.shopName}>Kofi's Barbering Salon</Text>
              <View style={styles.openRow}>
                <Text style={styles.shopTown}>Madina, Accra</Text>
                <View style={styles.openDot} />
                <Text style={styles.shopTown}>Open now</Text>
              </View>
            </View>
          </View>
          <View style={styles.service}>
            <Text style={styles.serviceName}>Skin fade</Text>
            <Text style={styles.serviceMeta}>40 min · GHS 50</Text>
          </View>
          <Text style={styles.day}>Saturday</Text>
          <View style={styles.slots}>
            {SLOTS.map(([time, taken], i) => (
              <TouchableOpacity
                key={time}
                disabled={taken || picked !== null}
                onPress={() => { userPicked.current = true; clearTimers(); book(i); }}
                style={[styles.slot, taken && styles.slotTaken, picked === i && styles.slotPicked]}
              >
                <Text style={[styles.slotText, taken && styles.slotTakenText, picked === i && { color: '#FFFFFF' }]}>
                  {time}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Animated.View style={[styles.ok, {
            opacity: done,
            transform: [{ translateY: done.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
          }]}>
            <Ionicons name="checkmark-circle" size={30} color={GREEN} />
            <View style={{ flex: 1 }}>
              <Text style={styles.okTitle}>Booked for Sat, {SLOTS[picked ?? AUTO_SLOT][0]}</Text>
              <Text style={styles.okSub}>Skin fade · GHS 50 · pay at the shop</Text>
            </View>
          </Animated.View>
          {picked === null && <Text style={styles.hint}>Tap a free time</Text>}
        </Animated.View>

        {/* The name */}
        <Animated.View style={[styles.word, wordStyle]} pointerEvents="none">
          <Animated.View style={{
            overflow: 'hidden',
            width: wordW ? write.interpolate({ inputRange: [0, 1], outputRange: [0, wordW] }) : undefined,
          }}>
            {/* Fixed width so the word never wraps or shortens while it is being revealed */}
            <View style={{ width: wordW || undefined }}>
              <Text
                style={styles.wordText}
                onLayout={(e) => { if (!wordW) setWordW(Math.ceil(e.nativeEvent.layout.width) + 2); }}
              >
                StyleBook
              </Text>
            </View>
          </Animated.View>
          <Animated.View style={{ opacity: up.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
            <Animated.View style={[styles.line, { width: line.interpolate({ inputRange: [0, 1], outputRange: [0, wordW || 1] }) }]} />
            <Animated.View style={[styles.tool, {
              opacity: toolOpacity,
              left: line.interpolate({ inputRange: [0, 1], outputRange: [-15, (wordW || 1) - 15] }),
            }]}>
              <ToolIcon index={tool} />
            </Animated.View>
          </Animated.View>
        </Animated.View>

        <View style={styles.topBar} pointerEvents="box-none">
          <TouchableOpacity style={styles.skip} onPress={showEnd} accessibilityRole="button">
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.bottom}>
        <Animated.View style={[styles.caption, {
          opacity: capFade,
          transform: [{ translateY: capFade.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
        }]}>
          <Text style={styles.title}>{CAPTIONS[caption].title}</Text>
          <Text style={styles.subtitle}>{CAPTIONS[caption].sub}</Text>
        </Animated.View>
        <View style={styles.bars}>
          {[0, 1, 2].map((i) => (
            <TouchableOpacity key={i} onPress={() => show(i)} hitSlop={8} accessibilityLabel={`Part ${i + 1}`}>
              <View style={[styles.bar, scene === i && styles.barOn]} />
            </TouchableOpacity>
          ))}
        </View>
        <Animated.View style={{ opacity: go.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('RoleSelection')}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Get started</Text>
          </TouchableOpacity>
        </Animated.View>
        <Text style={styles.terms}>
          By continuing, you agree to our{' '}
          <Text style={styles.termsLink} onPress={() => navigation.navigate('Legal', { doc: 'terms' })} accessibilityRole="link">terms and conditions</Text>
          {' '}and{' '}
          <Text style={styles.termsLink} onPress={() => navigation.navigate('Legal', { doc: 'privacy' })} accessibilityRole="link">privacy policy</Text>
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = createStyles({
  screen: { flex: 1, backgroundColor: BG },
  topBar: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 52, zIndex: 5, elevation: 5,
    flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 18,
  },
  skip: { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 16, height: 32, paddingHorizontal: 14, justifyContent: 'center' },
  skipText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  stage: { flex: 1 },
  word: { position: 'absolute', zIndex: 4 },
  wordText: { fontFamily: FONTS.heading, fontSize: 46, lineHeight: 60, color: '#FFFFFF' },
  line: { height: 2, borderRadius: 2, backgroundColor: MINT, marginTop: 6 },
  tool: { position: 'absolute', top: -8 },
  map: { position: 'absolute', width: MAP_W, height: MAP_H },
  mapInner: { width: MAP_W, height: MAP_H },
  pinWrap: { position: 'absolute', width: 34, height: 34 },
  pin: {
    width: 34, height: 34, borderRadius: 17, borderWidth: 2.5, borderColor: '#FFFFFF',
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 5,
  },
  tip: {
    position: 'absolute', width: 180, backgroundColor: '#FFFFFF', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center', elevation: 6,
  },
  tipName: { color: '#14211B', fontSize: 13, fontWeight: '700' },
  tipTown: { color: '#14211B', fontSize: 12 },
  card: {
    position: 'absolute', left: 18, right: 18, top: 70, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16,
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 10,
  },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shopLogo: { width: 48, height: 48, borderRadius: 24 },
  shopName: { fontSize: 16, fontWeight: '700', color: '#14211B' },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  shopTown: { fontSize: 13, color: '#55615B' },
  openDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#2E9E5B', marginLeft: 4 },
  service: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 14, marginBottom: 10, padding: 12, backgroundColor: '#ECEEEB', borderRadius: 12,
  },
  serviceName: { fontSize: 15, fontWeight: '700', color: '#14211B' },
  serviceMeta: { fontSize: 14, color: '#14211B' },
  day: { fontSize: 13, color: '#55615B', marginBottom: 8 },
  slots: { flexDirection: 'row', gap: 8 },
  slot: {
    flex: 1, height: 42, borderRadius: 10, borderWidth: 1.5, borderColor: '#D5DED9',
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  slotTaken: { backgroundColor: '#F3F5F4', borderColor: '#F3F5F4' },
  slotPicked: { backgroundColor: GREEN, borderColor: GREEN },
  slotText: { fontSize: 14, fontWeight: '600', color: '#14211B' },
  slotTakenText: { color: '#A3ADA7', textDecorationLine: 'line-through' },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#E3F1EA' },
  okTitle: { fontSize: 15, fontWeight: '700', color: '#14211B' },
  okSub: { fontSize: 12.5, color: '#3B5A4C', marginTop: 2 },
  hint: { position: 'absolute', bottom: 22, left: 0, right: 0, textAlign: 'center', fontSize: 12, color: '#55615B' },
  bottom: { paddingHorizontal: 24, paddingBottom: 20 },
  caption: { minHeight: 98 },
  title: { fontSize: 28, lineHeight: 34, fontFamily: FONTS.heading, color: '#FFFFFF' },
  subtitle: { fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.85)', marginTop: 8 },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, marginBottom: 18 },
  bar: { height: 6, width: 8, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  barOn: { width: 24, backgroundColor: MINT },
  button: { height: 56, borderRadius: 14, backgroundColor: BUTTON, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  terms: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 12, color: 'rgba(255,255,255,0.75)' },
  termsLink: { color: '#FFFFFF', fontWeight: '600', textDecorationLine: 'underline' },
});
