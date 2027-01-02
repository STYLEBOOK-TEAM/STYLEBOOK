import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import ThemedScreen from '../../components/ThemedScreen';
import { PRIVACY, TERMS } from '../../legal/content';
import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';

/**
 * The privacy policy or the terms, depending on route.params.doc ('privacy' | 'terms').
 * Reachable before signing in (from the opening screen) and from Settings.
 */
export default function LegalScreen({ navigation, route }: any) {
  const { theme } = useTheme();
  const isTerms = route?.params?.doc === 'terms';
  const doc = isTerms ? TERMS : PRIVACY;

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button">
          <Text style={[styles.backText, { color: theme.accent }]}>← Back</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>{doc.title}</Text>
        <Text style={[styles.updated, { color: theme.textSecondary }]}>Last updated {doc.updated}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.paragraph, { color: theme.text }]}>{doc.intro}</Text>
        {doc.sections.map((section) => (
          <View key={section.heading}>
            <Text style={[styles.heading, { color: theme.text }]}>{section.heading}</Text>
            {section.paragraphs.map((p, i) => (
              <Text key={i} style={[styles.paragraph, { color: theme.text }]}>{p}</Text>
            ))}
          </View>
        ))}
        <TouchableOpacity
          onPress={() => navigation.replace('Legal', { doc: isTerms ? 'privacy' : 'terms' })}
          style={styles.otherLink}
          accessibilityRole="link"
        >
          <Text style={[styles.otherText, { color: theme.accent }]}>
            {isTerms ? 'Read the privacy policy' : 'Read the terms and conditions'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { padding: 20, paddingTop: 16, paddingBottom: 8 },
  backText: { fontSize: 16, marginBottom: 12 },
  title: { fontSize: 28, fontFamily: FONTS.heading },
  updated: { fontSize: 13, marginTop: 4 },
  scroll: { padding: 20, paddingTop: 8, paddingBottom: 48 },
  heading: { fontSize: 17, fontWeight: '700', marginTop: 20, marginBottom: 6 },
  paragraph: { fontSize: 15, lineHeight: 22, marginBottom: 10 },
  otherLink: { marginTop: 24, paddingVertical: 8 },
  otherText: { fontSize: 15, fontWeight: '600' },
});
