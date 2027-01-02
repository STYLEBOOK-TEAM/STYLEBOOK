import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, View, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { createStyles } from '../theme/responsive';

type Kind = 'shops' | 'posts' | 'rows' | 'cards' | 'profile' | 'form' | 'times';

/**
 * Grey shapes in the layout of the content that is still loading, so a screen looks ready
 * sooner than with a spinner (the free server can take a minute to wake up).
 *
 * They fade gently in and out, and stay still if the phone is set to reduce motion.
 */
export default function Skeleton({ kind, count }: { kind: Kind; count?: number }) {
  const { theme } = useTheme();
  const fade = useRef(new Animated.Value(1)).current;
  const [still, setStill] = useState(true);

  useEffect(() => {
    let here = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => { if (here) setStill(reduced); })
      .catch(() => {});
    return () => { here = false; };
  }, []);

  useEffect(() => {
    if (still) return;
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(fade, { toValue: 0.6, duration: 750, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 750, useNativeDriver: true }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, [still, fade]);

  const tone = { backgroundColor: theme.border };
  const card = { backgroundColor: theme.surface, borderColor: theme.border };
  const Line = ({ w, h = 12 }: { w: number | `${number}%`; h?: number }) => (
    <View style={[styles.line, tone, { width: w, height: h }]} />
  );
  const Round = ({ size }: { size: number }) => (
    <View style={[tone, { width: size, height: size, borderRadius: size / 2 }]} />
  );
  const many = (n: number, draw: () => React.ReactNode) =>
    Array.from({ length: count ?? n }, (_, i) => <React.Fragment key={i}>{draw()}</React.Fragment>);

  const row = () => (
    <View style={[styles.row, card]}>
      <Round size={52} />
      <View style={styles.lines}><Line w="62%" h={14} /><Line w="42%" /><Line w="24%" /></View>
    </View>
  );

  const shapes: Record<Kind, () => React.ReactNode> = {
    shops: () => (
      <View style={styles.pad}>
        <Line w="46%" h={18} />
        <View style={styles.side}>
          {[0, 1].map((i) => (
            <View key={i} style={[styles.shop, card]}>
              <View style={[styles.shopPhoto, tone]} />
              <View style={styles.shopText}><Line w="80%" h={14} /><Line w="50%" /></View>
            </View>
          ))}
        </View>
        <Line w="40%" h={18} />
        {many(3, row)}
      </View>
    ),
    posts: () => many(2, () => (
      <View style={styles.post}>
        <View style={styles.postTop}>
          <Round size={40} />
          <View style={styles.lines}><Line w="45%" h={14} /><Line w="25%" /></View>
        </View>
        <View style={[styles.postPhoto, tone]} />
        <View style={styles.pad}><Line w="35%" h={18} /><Line w="75%" /></View>
      </View>
    )),
    rows: () => <View style={styles.pad}>{many(5, row)}</View>,
    cards: () => (
      <View style={styles.pad}>
        {many(4, () => (
          <View style={[styles.card, card]}><Line w="55%" h={16} /><Line w="80%" /><Line w="38%" /></View>
        ))}
      </View>
    ),
    profile: () => (
      <>
        <View style={[styles.cover, tone]} />
        <View style={styles.pad}>
          <Line w="60%" h={24} /><Line w="40%" /><Line w="75%" />
          {many(3, row)}
        </View>
      </>
    ),
    form: () => (
      <View style={styles.pad}>
        <Line w="55%" h={26} />
        {many(6, () => <View style={[styles.field, card]} />)}
      </View>
    ),
    times: () => (
      <View style={styles.times}>{many(8, () => <View style={[styles.time, tone]} />)}</View>
    ),
  };

  return (
    <Animated.View style={{ opacity: fade }} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
      {shapes[kind]()}
    </Animated.View>
  );
}

const styles = createStyles<Record<string, ViewStyle>>({
  pad: { padding: 20, gap: 12 },
  lines: { flex: 1, gap: 8 },
  line: { borderRadius: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 14, borderWidth: 1 },
  side: { flexDirection: 'row', gap: 12, overflow: 'hidden', marginBottom: 8 },
  shop: { width: 220, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  shopPhoto: { height: 120 },
  shopText: { padding: 12, gap: 8 },
  post: { marginBottom: 4 },
  postTop: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  postPhoto: { width: '100%', aspectRatio: 1 },
  card: { padding: 16, gap: 10, borderRadius: 14, borderWidth: 1 },
  cover: { height: 220 },
  field: { height: 54, borderRadius: 12, borderWidth: 1 },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 8 },
  time: { width: 76, height: 40, borderRadius: 10 },
});
