import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import ThemedScreen from '../../components/ThemedScreen';
import FormScroll from '../../components/FormScroll';
import { accountAPI } from '../../services/api';
import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';

const DANGER = '#B3261E';

/**
 * Deletes the signed-in account after the person types their password.
 * App stores require that an account made in the app can also be deleted in the app.
 */
export default function DeleteAccountScreen({ navigation }: any) {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const isOwner = user?.role === 'OWNER';
  const isDemo = !!user?.email?.toLowerCase().endsWith('@demoshops.com');

  const confirmDelete = () => {
    if (!password) {
      Alert.alert('Password needed', 'Type your password to confirm it is you.');
      return;
    }
    Alert.alert(
      'Delete your account?',
      'This cannot be undone.',
      [
        { text: 'Keep my account', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ],
    );
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await accountAPI.deleteAccount(password);
      setDeleting(false);
      Alert.alert('Account deleted', 'Your StyleBook account has been deleted.', [
        { text: 'OK', onPress: logout },
      ]);
    } catch (error: any) {
      setDeleting(false);
      Alert.alert('Could not delete', error.response?.data?.error || 'Please try again.');
    }
  };

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button">
          <Text style={[styles.backText, { color: theme.accent }]}>← Back</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Delete my account</Text>
      </View>
      <FormScroll contentContainerStyle={styles.scroll}>
        <View style={[styles.card, { backgroundColor: theme.surface }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>What happens</Text>
          <Text style={[styles.point, { color: theme.text }]}>• Your upcoming bookings are cancelled.</Text>
          <Text style={[styles.point, { color: theme.text }]}>• Your reviews, saved shops, likes, comments and notifications are removed.</Text>
          <Text style={[styles.point, { color: theme.text }]}>• Your name, email and phone number are wiped. Past bookings stay in the shop's records without your details.</Text>
          {isOwner && (
            <Text style={[styles.point, { color: theme.text }]}>• Your shop is taken off StyleBook and its upcoming bookings are cancelled.</Text>
          )}
          <Text style={[styles.point, { color: theme.text, fontWeight: '700' }]}>This cannot be undone.</Text>
        </View>

        {isDemo ? (
          <Text style={[styles.note, { color: theme.textSecondary }]}>
            This is a demo account, so it can't be deleted. Create your own account to try this.
          </Text>
        ) : (
          <>
            <Text style={[styles.label, { color: theme.text }]}>Your password</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.input, color: theme.text, borderColor: theme.border }]}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              placeholder="Password"
              placeholderTextColor={theme.textTertiary}
              returnKeyType="done"
              onSubmitEditing={confirmDelete}
            />
            <TouchableOpacity
              style={[styles.deleteBtn, deleting && { opacity: 0.6 }]}
              onPress={confirmDelete}
              disabled={deleting}
              accessibilityRole="button"
            >
              {deleting ? <ActivityIndicator color="#fff" /> : <Text style={styles.deleteText}>Delete my account</Text>}
            </TouchableOpacity>
          </>
        )}
      </FormScroll>
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { padding: 20, paddingTop: 16, paddingBottom: 8 },
  backText: { fontSize: 16, marginBottom: 12 },
  title: { fontSize: 28, fontFamily: FONTS.heading },
  scroll: { padding: 20, paddingTop: 8, paddingBottom: 48 },
  card: { borderRadius: 16, padding: 16, marginBottom: 20 },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  point: { fontSize: 14, lineHeight: 21, marginBottom: 6 },
  note: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  input: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, height: 50, fontSize: 16 },
  deleteBtn: {
    marginTop: 20, height: 52, borderRadius: 12, backgroundColor: DANGER,
    alignItems: 'center', justifyContent: 'center',
  },
  deleteText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
