import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { useTheme, ON_ACCENT } from '../context/ThemeContext';
import { FONTS } from '../theme/fonts';
import { createStyles } from '../theme/responsive';

type Props = {
  name?: string;
  logoUrl?: string | null;
  coverUrl?: string | null;
  size?: number;
  style?: any;
  bordered?: boolean;
};

/** "Shea Glow Spa" -> "SG". Words like "&" and "of" are skipped. */
export function shopInitials(name?: string): string {
  const words = (name || '')
    .replace(/['’]s\b/gi, '')
    .split(/\s+/)
    .filter((w) => /^[A-Za-z0-9]/.test(w) && !['and', 'of', 'the', 'by'].includes(w.toLowerCase()));
  const letters = words.slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('');
  return letters || 'S';
}

/**
 * A shop's small round picture. Uses the shop's logo; if the owner hasn't added one,
 * the middle of the cover photo; if there is neither, the shop's initials on green.
 */
export default function ShopAvatar({ name, logoUrl, coverUrl, size = 40, style, bordered }: Props) {
  const { theme } = useTheme();
  const uri = logoUrl || coverUrl;
  const frame = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: theme.accent,
    borderWidth: bordered ? 3 : 0,
    borderColor: theme.surface,
  };
  return (
    <View style={[styles.frame, frame, style]}>
      {uri ? (
        <Image source={{ uri }} style={styles.image} resizeMode="cover" />
      ) : (
        <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{shopInitials(name)}</Text>
      )}
    </View>
  );
}

const styles = createStyles({
  frame: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  initials: { color: ON_ACCENT, fontFamily: FONTS.heading },
});
