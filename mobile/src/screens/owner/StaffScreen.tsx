import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { staffAPI } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import ThemedScreen from '../../components/ThemedScreen';
import FormScroll from '../../components/FormScroll';

import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';
import Skeleton from '../../components/Skeleton';
/**
 * Owner: the shop's stylists. Customers choose one of these when booking, and each has
 * their own calendar, so the shop can take as many bookings at once as it has stylists.
 */
export default function StaffScreen({ navigation }: any) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [team, setTeam] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<any>(null); // null = adding a new stylist
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const res = await staffAPI.getMine();
      setTeam(Array.isArray(res.data) ? res.data : []);
    } catch (error: any) {
      Alert.alert(t('common.error'), error.response?.data?.error || t('staff.loadFailed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const resetForm = () => {
    setEditing(null);
    setName('');
    setSpecialty('');
  };

  const startEdit = (member: any) => {
    setEditing(member);
    setName(member.name);
    setSpecialty(member.specialty || '');
  };

  const save = async () => {
    if (!name.trim()) {
      Alert.alert(t('common.error'), t('staff.nameRequired'));
      return;
    }
    setSaving(true);
    try {
      const data = { name: name.trim(), specialty: specialty.trim() || undefined };
      if (editing) {
        await staffAPI.update(editing.id, data);
      } else {
        await staffAPI.add(data);
      }
      resetForm();
      await load();
    } catch (error: any) {
      Alert.alert(t('common.error'), error.response?.data?.error || t('staff.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const remove = (member: any) => {
    Alert.alert(t('staff.removeTitle'), t('staff.removeText', { name: member.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('staff.remove'),
        style: 'destructive',
        onPress: async () => {
          try {
            await staffAPI.remove(member.id);
            if (editing?.id === member.id) resetForm();
            await load();
          } catch (error: any) {
            Alert.alert(t('common.error'), error.response?.data?.error || t('staff.saveFailed'));
          }
        },
      },
    ]);
  };

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.backText, { color: theme.accent }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>{t('staff.title')}</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{t('staff.subtitle')}</Text>
      </View>

      <FormScroll
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={theme.accent} />}
      >
        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>
            {editing ? t('staff.editTitle', { name: editing.name }) : t('staff.addTitle')}
          </Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.input, color: theme.text }]}
            placeholder={t('staff.namePlaceholder')}
            placeholderTextColor={theme.textTertiary}
            value={name}
            onChangeText={setName}
            maxLength={60}
          />
          <TextInput
            style={[styles.input, { backgroundColor: theme.input, color: theme.text }]}
            placeholder={t('staff.specialtyPlaceholder')}
            placeholderTextColor={theme.textTertiary}
            value={specialty}
            onChangeText={setSpecialty}
            maxLength={100}
          />
          <View style={styles.formButtons}>
            {editing && (
              <TouchableOpacity style={[styles.secondaryBtn, { backgroundColor: theme.surfaceSecondary }]} onPress={resetForm}>
                <Text style={[styles.secondaryBtnText, { color: theme.text }]}>{t('common.cancel')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: theme.accent }]} onPress={save} disabled={saving}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : (
                <Text style={styles.primaryBtnText}>{editing ? t('common.save') : t('staff.add')}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: theme.text }]}>
          {t('staff.count', { count: team.length })}
        </Text>

        {loading ? (
          <Skeleton kind="rows" count={3} />
        ) : team.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.surface }]}>
            <Ionicons name="people-outline" size={36} color={theme.textTertiary} style={{ marginBottom: 8 }} />
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>{t('staff.empty')}</Text>
          </View>
        ) : (
          team.map((member) => (
            <View key={member.id} style={[styles.memberCard, { backgroundColor: theme.surface }]}>
              <View style={[styles.avatar, { backgroundColor: theme.accent }]}>
                <Text style={styles.avatarText}>{member.name.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.memberName, { color: theme.text }]}>{member.name}</Text>
                {member.specialty ? (
                  <Text style={[styles.memberSub, { color: theme.textSecondary }]}>{member.specialty}</Text>
                ) : null}
              </View>
              <TouchableOpacity onPress={() => startEdit(member)} hitSlop={10} style={styles.iconBtn}>
                <Ionicons name="create-outline" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => remove(member)} hitSlop={10} style={styles.iconBtn}>
                <Ionicons name="trash-outline" size={20} color="#f44336" />
              </TouchableOpacity>
            </View>
          ))
        )}

        <Text style={[styles.note, { color: theme.textTertiary }]}>{t('staff.note')}</Text>
      </FormScroll>
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { padding: 20, paddingTop: 16 },
  backText: { fontSize: 24, marginBottom: 8 },
  title: { fontSize: 22, fontFamily: FONTS.heading },
  subtitle: { fontSize: 13, marginTop: 4 },
  scroll: { padding: 20, paddingTop: 0, paddingBottom: 40 },
  formCard: { borderRadius: 16, padding: 16, marginBottom: 20, gap: 10 },
  formTitle: { fontSize: 15, fontWeight: '700' },
  input: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  formButtons: { flexDirection: 'row', gap: 10, marginTop: 4 },
  primaryBtn: { flex: 1, borderRadius: 10, padding: 14, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  secondaryBtn: { flex: 1, borderRadius: 10, padding: 14, alignItems: 'center' },
  secondaryBtnText: { fontWeight: '700', fontSize: 15 },
  sectionLabel: { fontSize: 17, fontFamily: FONTS.heading, marginBottom: 10 },
  memberCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 14, marginBottom: 8 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 17 },
  memberName: { fontSize: 15, fontWeight: '700' },
  memberSub: { fontSize: 12, marginTop: 2 },
  iconBtn: { padding: 4 },
  emptyCard: { borderRadius: 14, padding: 24, alignItems: 'center' },
  emptyEmoji: { fontSize: 36, marginBottom: 8 },
  emptyText: { fontSize: 14, textAlign: 'center' },
  note: { fontSize: 12, marginTop: 16, lineHeight: 18 },
});
