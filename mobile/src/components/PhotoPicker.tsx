import React, { useRef, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, Image, ActivityIndicator, Alert, Pressable, StyleSheet } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useTheme, ON_ACCENT } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { createStyles } from '../theme/responsive';

type Options = {
  /** Crop shape, e.g. [1, 1] for square or [16, 9] for wide. Leave out to crop freely. */
  aspect?: [number, number];
  quality?: number;
  /** Show the preview in a circle (logos). */
  round?: boolean;
  title: string;
  help?: string;
  /** Text on the main button, e.g. "Save" or "Use this photo". */
  confirmLabel?: string;
  /** Runs when the person confirms. Throw (after showing your own message) to keep the preview open. */
  onConfirm: (uri: string) => Promise<void> | void;
};

/**
 * The one way the app picks a photo. After the phone's own crop screen (whose button says
 * "Crop" and used to save straight away), a preview asks "Use this photo?" with the main
 * button, "Choose another" and "Cancel". Nothing is uploaded or saved until the person confirms.
 *
 *   const cover = usePhotoPicker({ aspect: [16, 9], title: 'Use this as your cover photo?', onConfirm: upload });
 *   <Button onPress={cover.pick} />   ...   {cover.modal}
 *
 * Render `modal` once, anywhere in the screen (after any other Modal it should sit above).
 */
export function usePhotoPicker(options: Options) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Latest options without re-creating pick/confirm (onConfirm usually closes over screen state).
  const opts = useRef(options);
  opts.current = options;

  const pick = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: opts.current.aspect,
        quality: opts.current.quality ?? 0.8,
      });
      if (!result.canceled && result.assets?.[0]?.uri) setUri(result.assets[0].uri);
    } catch {
      Alert.alert('Error', 'Could not open your photos. Please try again.');
    }
  };

  const chooseAnother = async () => {
    setUri(null);
    await pick();
  };

  const confirm = async () => {
    if (!uri || busy) return;
    setBusy(true);
    try {
      await opts.current.onConfirm(uri);
      setUri(null);
    } catch {
      // onConfirm has already told the person what went wrong; keep the preview so they can retry.
    } finally {
      setBusy(false);
    }
  };

  const { aspect, round, title, help, confirmLabel } = options;
  const previewStyle = round
    ? styles.round
    : [styles.wide, { aspectRatio: aspect ? aspect[0] / aspect[1] : undefined, height: aspect ? undefined : 260 }];

  const modal = (
    <Modal visible={!!uri} animationType="fade" transparent onRequestClose={() => !busy && setUri(null)}>
      <View style={styles.overlay}>
        {/* Tapping the dimmed area around the card works like Cancel. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => !busy && setUri(null)}
          accessibilityRole="button"
          accessibilityLabel="Cancel"
        />
        <View style={[styles.card, { backgroundColor: theme.surface }]}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          {help ? <Text style={[styles.help, { color: theme.textSecondary }]}>{help}</Text> : null}
          {uri ? (
            <Image
              source={{ uri }}
              style={[previewStyle, { backgroundColor: theme.surfaceSecondary }]}
              resizeMode={aspect || round ? 'cover' : 'contain'}
            />
          ) : null}
          <TouchableOpacity
            style={[styles.confirm, { backgroundColor: theme.accent }]}
            onPress={confirm}
            disabled={busy}
            accessibilityRole="button"
          >
            {busy ? <ActivityIndicator color={ON_ACCENT} /> : <Text style={styles.confirmText}>{confirmLabel || t('photo.useThis')}</Text>}
          </TouchableOpacity>
          <View style={styles.row}>
            <TouchableOpacity
              style={[styles.secondary, { borderColor: theme.border }]}
              onPress={chooseAnother}
              disabled={busy}
              accessibilityRole="button"
            >
              <Text style={[styles.secondaryText, { color: theme.text }]}>{t('photo.chooseAnother')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondary, { borderColor: theme.border }]}
              onPress={() => setUri(null)}
              disabled={busy}
              accessibilityRole="button"
            >
              <Text style={[styles.secondaryText, { color: theme.text }]}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  return { pick, modal, busy };
}

const styles = createStyles({
  overlay: { flex: 1, backgroundColor: '#000000aa', justifyContent: 'center', padding: 20 },
  card: { borderRadius: 20, padding: 20 },
  title: { fontSize: 19, fontWeight: '800' },
  help: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  wide: { width: '100%', borderRadius: 12, marginTop: 16 },
  round: { width: 140, height: 140, borderRadius: 70, alignSelf: 'center', marginTop: 16 },
  confirm: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  confirmText: { color: ON_ACCENT, fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10, marginTop: 10 },
  secondary: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 14, fontWeight: '700' },
});
