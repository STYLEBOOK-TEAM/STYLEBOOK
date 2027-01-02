import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Switch, ActivityIndicator, Alert } from 'react-native';
import { shopsAPI, loyaltyAPI } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import ThemedScreen from '../../components/ThemedScreen';

import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';
import Skeleton from '../../components/Skeleton';
const VISIT_CHOICES = [3, 4, 5, 6, 8, 10];
const PERCENT_CHOICES = [10, 15, 20, 25, 50, 100];

/**
 * Owner: the loyalty offer. "Every Nth visit gets X% off" — the app counts each
 * customer's visits and applies the discount to their reward booking automatically.
 */
export default function LoyaltyScreen({ navigation }: any) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [visits, setVisits] = useState(5);
  const [percent, setPercent] = useState(20);

  useEffect(() => {
    shopsAPI.getMyShop()
      .then((res) => {
        const shop = res.data;
        setEnabled(!!shop.loyaltyEnabled);
        if (shop.loyaltyVisits) setVisits(shop.loyaltyVisits);
        if (shop.loyaltyDiscountPercent) setPercent(shop.loyaltyDiscountPercent);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await loyaltyAPI.update({ enabled, visits, discountPercent: percent });
      Alert.alert('Saved', enabled ? t('loyaltyOwner.savedOn') : t('loyaltyOwner.savedOff'));
    } catch (error: any) {
      Alert.alert(t('common.error'), error.response?.data?.error || t('staff.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const Choice = ({ value, current, onPick, suffix }: { value: number; current: number; onPick: (v: number) => void; suffix: string }) => (
    <TouchableOpacity
      style={[
        styles.choice,
        { backgroundColor: theme.surfaceSecondary },
        value === current && { backgroundColor: theme.accent },
        !enabled && { opacity: 0.4 },
      ]}
      onPress={() => onPick(value)}
      disabled={!enabled}
    >
      <Text style={[styles.choiceText, { color: value === current ? '#FFFFFF' : theme.text }]}>{value}{suffix}</Text>
    </TouchableOpacity>
  );

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.backText, { color: theme.accent }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>{t('loyaltyOwner.title')}</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{t('loyaltyOwner.subtitle')}</Text>
      </View>

      {loading ? (
        <Skeleton kind="form" count={3} />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.card, styles.switchRow, { backgroundColor: theme.surface }]}>
            <Text style={[styles.cardTitle, { color: theme.text, flex: 1 }]}>{t('loyaltyOwner.enable')}</Text>
            <Switch
              value={enabled}
              onValueChange={setEnabled}
              trackColor={{ false: theme.surfaceSecondary, true: theme.accent }}
              thumbColor="#fff"
            />
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface }]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>{t('loyaltyOwner.whichVisit')}</Text>
            <View style={styles.choices}>
              {VISIT_CHOICES.map((v) => (
                <Choice key={v} value={v} current={visits} onPick={setVisits} suffix={t('loyaltyOwner.visitSuffix')} />
              ))}
            </View>
            <Text style={[styles.cardTitle, { color: theme.text, marginTop: 16 }]}>{t('loyaltyOwner.discount')}</Text>
            <View style={styles.choices}>
              {PERCENT_CHOICES.map((p) => (
                <Choice key={p} value={p} current={percent} onPick={setPercent} suffix="%" />
              ))}
            </View>
          </View>

          <View style={[styles.preview, { borderColor: theme.accent, backgroundColor: theme.accentLight }]}>
            <Text style={[styles.previewLabel, { color: theme.textSecondary }]}>{t('loyaltyOwner.preview')}</Text>
            <Text style={[styles.previewText, { color: theme.accent }]}>
              {enabled ? t('loyalty.offer', { visits, percent }) : t('loyaltyOwner.off')}
            </Text>
          </View>

          <TouchableOpacity style={[styles.saveBtn, { backgroundColor: theme.accent }]} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveBtnText}>{t('common.save')}</Text>}
          </TouchableOpacity>

          <Text style={[styles.note, { color: theme.textTertiary }]}>{t('loyaltyOwner.note')}</Text>
        </ScrollView>
      )}
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { padding: 20, paddingTop: 16 },
  backText: { fontSize: 24, marginBottom: 8 },
  title: { fontSize: 22, fontFamily: FONTS.heading },
  subtitle: { fontSize: 13, marginTop: 4 },
  scroll: { padding: 20, paddingTop: 0, paddingBottom: 40 },
  card: { borderRadius: 16, padding: 16, marginBottom: 14 },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  choice: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  choiceText: { fontSize: 14, fontWeight: '700' },
  preview: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 16 },
  previewLabel: { fontSize: 13, marginBottom: 4 },
  previewText: { fontSize: 15, fontWeight: '800' },
  saveBtn: { borderRadius: 12, padding: 16, alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  note: { fontSize: 12, marginTop: 14, lineHeight: 18 },
});
