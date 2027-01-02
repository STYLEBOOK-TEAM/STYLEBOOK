import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { Language } from '../i18n/strings';
import { createStyles } from '../theme/responsive';

const OPTIONS: { id: Language; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'tw', label: 'Twi' },
];

/** Settings row to switch the app between English and Twi. The choice is saved on the phone. */
export default function LanguagePicker() {
  const { theme } = useTheme();
  const { language, setLanguage, t } = useLanguage();

  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, { color: theme.text }]}>{t('settings.language')}</Text>
        <Text style={[styles.sub, { color: theme.textSecondary }]}>{t('settings.languageSub')}</Text>
      </View>
      <View style={[styles.toggle, { backgroundColor: theme.surfaceSecondary }]}>
        {OPTIONS.map((option) => (
          <TouchableOpacity
            key={option.id}
            style={[styles.option, language === option.id && { backgroundColor: theme.accent }]}
            onPress={() => setLanguage(option.id)}
          >
            <Text style={[styles.optionText, { color: language === option.id ? '#FFFFFF' : theme.textSecondary }]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = createStyles({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  label: { fontSize: 15, fontWeight: '600' },
  sub: { fontSize: 12, marginTop: 2 },
  toggle: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  option: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  optionText: { fontSize: 13, fontWeight: '700' },
});
