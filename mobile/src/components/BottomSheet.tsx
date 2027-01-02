import React, {
  createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from 'react';
import {
  Animated, BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { createStyles } from '../theme/responsive';

/**
 * Every pop-up sheet in the app (choose city, comments, edit service, reply, payment...)
 * goes through BottomSheet, so they all behave the same:
 *
 *  - Tapping the dimmed area above the sheet closes it, and so does the phone's Back button.
 *  - The sheet stays above the phone's navigation buttons (on phones that draw the app
 *    behind them), so the bottom row is never hidden or untappable.
 *  - When the keyboard opens, the sheet moves up so the box being typed in stays visible.
 *
 * The sheets are drawn in the app's own window (by SheetHost below) rather than in a
 * separate React Native <Modal> window. The keyboard tracking doesn't reach inside a Modal
 * on Android, which is why text boxes in the old pop-ups were still covered by the keyboard.
 */

type HostApi = { mount: (id: string, node: React.ReactNode) => void; unmount: (id: string) => void };
const HostContext = createContext<HostApi | null>(null);

/** Put once near the top of the app, inside the theme/language/auth providers. */
export function SheetHost({ children }: { children: React.ReactNode }) {
  const [sheets, setSheets] = useState<{ id: string; node: React.ReactNode }[]>([]);
  const api = useMemo<HostApi>(() => ({
    mount: (id, node) => setSheets((prev) => {
      const i = prev.findIndex((s) => s.id === id);
      if (i === -1) return [...prev, { id, node }];
      const next = [...prev];
      next[i] = { id, node };
      return next;
    }),
    unmount: (id) => setSheets((prev) => (prev.some((s) => s.id === id) ? prev.filter((s) => s.id !== id) : prev)),
  }), []);

  return (
    <HostContext.Provider value={api}>
      <View style={styles.fill}>
        {children}
        {sheets.map((s) => (
          <View key={s.id} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            {s.node}
          </View>
        ))}
      </View>
    </HostContext.Provider>
  );
}

let nextId = 0;

type Props = {
  visible: boolean;
  /** Called for a tap outside the sheet or the Back button. */
  onClose: () => void;
  /** False while something is saving, so the sheet can't be closed half-way. Default true. */
  dismissable?: boolean;
  /** The sheet's own look (background, padding, rounded corners). */
  sheetStyle?: any;
  /** Wrap the content in a ScrollView (default). Pass false if the content has its own list. */
  scroll?: boolean;
  children: React.ReactNode;
};

export default function BottomSheet({ visible, onClose, dismissable = true, sheetStyle, scroll = true, children }: Props) {
  const host = useContext(HostContext);
  const id = useRef(`sheet-${++nextId}`).current;
  const close = useRef(onClose);
  close.current = onClose;
  const canClose = useRef(dismissable);
  canClose.current = dismissable;

  const node = visible ? (
    <SheetView
      onBackdrop={() => canClose.current && close.current()}
      sheetStyle={sheetStyle}
      scroll={scroll}
    >
      {children}
    </SheetView>
  ) : null;

  // Hand the latest content to the host on every render, so typing and state changes show.
  useLayoutEffect(() => {
    if (!host) return;
    if (visible) host.mount(id, node);
    else host.unmount(id);
  });
  useEffect(() => () => host?.unmount(id), [host, id]);

  // Android Back closes the newest open sheet first.
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canClose.current) close.current();
      return true;
    });
    return () => sub.remove();
  }, [visible]);

  return null;
}

function SheetView({ onBackdrop, sheetStyle, scroll, children }: any) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(0)).current;
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    Animated.timing(slide, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, [slide]);

  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [400, 0] });

  return (
    <View style={styles.fill}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: slide }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onBackdrop}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={styles.wrap} pointerEvents="box-none">
        <Animated.View
          style={[styles.sheet, { backgroundColor: theme.surface }, sheetStyle, styles.limit, { transform: [{ translateY }] }]}
        >
          {scroll ? (
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} bounces={false}>
              {children}
            </ScrollView>
          ) : (
            children
          )}
          {/* Room for the phone's navigation buttons (not needed while the keyboard covers them). */}
          <View style={{ height: keyboardOpen ? 0 : insets.bottom }} />
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = createStyles({
  fill: { flex: 1 },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.5)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  limit: { maxHeight: '90%' },
});
