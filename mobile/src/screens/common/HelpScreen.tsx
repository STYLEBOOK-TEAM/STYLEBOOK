import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Linking, Alert } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../context/AuthContext';
import { useTheme, ON_ACCENT } from '../../context/ThemeContext';
import ThemedScreen from '../../components/ThemedScreen';
import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';

export const SUPPORT_EMAIL = 'stylebookghana@gmail.com';
const APP_VERSION = '1.0.0';

/** Help & contact: a few quick answers, and a button that opens an email to StyleBook. */
export default function HelpScreen({ navigation }: any) {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isOwner = user?.role === 'OWNER';

  const answers = isOwner
    ? [
        { q: 'How do I change my opening hours or services?', a: 'Go to the Profile tab. Opening hours and your services are both edited there.' },
        { q: 'I can\'t keep a booking', a: 'Open the Bookings tab and cancel it as early as you can, so the customer is told and can book somewhere else.' },
        { q: 'How do I take my shop off StyleBook?', a: 'Settings, then "Delete my account". This removes your shop and cancels its upcoming bookings.' },
      ]
    : [
        { q: 'How do I cancel or change a booking?', a: 'Open the Bookings tab, find the booking and tap Cancel or Reschedule. Please do it as early as you can.' },
        { q: 'How do I pay?', a: 'You pay the shop directly, in cash or by mobile money.' },
        { q: 'I forgot my password', a: 'Sign out, then tap "Forgot password?" on the sign-in screen. We\'ll email you a code.' },
      ];

  const emailUs = async () => {
    const subject = encodeURIComponent('StyleBook help');
    const body = encodeURIComponent(
      `\n\n---\nAccount: ${user?.email ?? 'not signed in'}\nApp version: ${APP_VERSION}`,
    );
    const url = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('No email app found', `Send an email to ${SUPPORT_EMAIL} from any email app.`);
    }
  };

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button">
          <Text style={[styles.backText, { color: theme.accent }]}>← Back</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Help & contact</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {answers.map((item) => (
          <View key={item.q} style={[styles.card, { backgroundColor: theme.surface }]}>
            <Text style={[styles.q, { color: theme.text }]}>{item.q}</Text>
            <Text style={[styles.a, { color: theme.textSecondary }]}>{item.a}</Text>
          </View>
        ))}

        <View style={[styles.contact, { backgroundColor: theme.surface }]}>
          <Text style={[styles.q, { color: theme.text }]}>Still need help?</Text>
          <Text style={[styles.a, { color: theme.textSecondary }]}>
            Email us at {SUPPORT_EMAIL}. Tell us what happened and, for a booking, the shop and the day.
            {' '}StyleBook is a student project, so a reply can take a few days.
          </Text>
          <TouchableOpacity
            style={[styles.emailBtn, { backgroundColor: theme.accent }]}
            onPress={emailUs}
            accessibilityRole="button"
          >
            <Ionicons name="mail-outline" size={20} color={ON_ACCENT} />
            <Text style={styles.emailText}>Email StyleBook</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { padding: 20, paddingTop: 16, paddingBottom: 8 },
  backText: { fontSize: 16, marginBottom: 12 },
  title: { fontSize: 28, fontFamily: FONTS.heading },
  scroll: { padding: 20, paddingTop: 8, paddingBottom: 48 },
  card: { borderRadius: 16, padding: 16, marginBottom: 10 },
  q: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  a: { fontSize: 14, lineHeight: 20 },
  contact: { borderRadius: 16, padding: 16, marginTop: 14 },
  emailBtn: {
    marginTop: 14, height: 50, borderRadius: 12, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  emailText: { color: ON_ACCENT, fontSize: 16, fontWeight: '700' },
});
