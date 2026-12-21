import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList, Image, ActivityIndicator,
  Alert, RefreshControl, Modal, TextInput,
} from 'react-native';
import { adminAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import ThemedScreen from '../../components/ThemedScreen';
import KeyboardSheet from '../../components/KeyboardSheet';

import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';
type Status = 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN';
const TABS: Status[] = ['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN'];

/**
 * App admin: new shops wait here until approved; approved shops can be hidden later.
 * The owner gets a notification for every decision.
 */
export default function AdminShopsScreen() {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [tab, setTab] = useState<Status>('PENDING');
  const [shops, setShops] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Reject / hide need a reason, typed in a small sheet.
  const [reasonFor, setReasonFor] = useState<{ shop: any; action: 'reject' | 'hide' } | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async (status: Status) => {
    try {
      const [listRes, countsRes] = await Promise.all([adminAPI.listShops(status), adminAPI.counts()]);
      setShops(Array.isArray(listRes.data) ? listRes.data : []);
      setCounts(countsRes.data || {});
    } catch (error: any) {
      Alert.alert(t('common.error'), error.response?.data?.error || t('admin.loadFailed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    setLoading(true);
    load(tab);
  }, [tab]);

  const act = async (shopId: string, run: () => Promise<any>, done: string) => {
    setBusyId(shopId);
    try {
      await run();
      Alert.alert('Done', done);
      await load(tab);
    } catch (error: any) {
      Alert.alert(t('common.error'), error.response?.data?.error || t('admin.actionFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const approve = (item: any) =>
    act(item.shop.id, () => adminAPI.approve(item.shop.id), t('admin.approvedMsg', { name: item.shop.name }));

  const submitReason = () => {
    if (!reasonFor) return;
    const { shop, action } = reasonFor;
    if (action === 'reject' && !reason.trim()) {
      Alert.alert(t('common.error'), t('admin.reasonRequired'));
      return;
    }
    const text = reason.trim();
    setReasonFor(null);
    setReason('');
    if (action === 'reject') {
      act(shop.shop.id, () => adminAPI.reject(shop.shop.id, text), t('admin.rejectedMsg', { name: shop.shop.name }));
    } else {
      act(shop.shop.id, () => adminAPI.hide(shop.shop.id, text || undefined), t('admin.hiddenMsg', { name: shop.shop.name }));
    }
  };

  const renderShop = ({ item }: { item: any }) => {
    const shop = item.shop;
    const busy = busyId === shop.id;
    return (
      <View style={[styles.card, { backgroundColor: theme.surface }]}>
        {shop.coverImageUrl ? (
          <Image source={{ uri: shop.coverImageUrl }} style={[styles.cover, { backgroundColor: theme.surfaceSecondary }]} />
        ) : null}
        <View style={styles.cardBody}>
          <Text style={[styles.shopName, { color: theme.text }]}>{shop.name}</Text>
          <Text style={[styles.meta, { color: theme.accent }]}>
            {shop.category} · {shop.city}
          </Text>
          {shop.description ? (
            <Text style={[styles.description, { color: theme.textSecondary }]} numberOfLines={3}>{shop.description}</Text>
          ) : null}
          <View style={[styles.infoBox, { backgroundColor: theme.surfaceSecondary }]}>
            <Text style={[styles.info, { color: theme.text }]}>{shop.ownerName}</Text>
            <Text style={[styles.info, { color: theme.textSecondary }]}>{item.ownerEmail}</Text>
            <Text style={[styles.info, { color: theme.textSecondary }]}>{item.ownerPhone}</Text>
            <Text style={[styles.info, { color: theme.textSecondary }]}>
              {t('admin.details', { services: item.servicesCount, photos: item.photosCount })}
            </Text>
            {item.createdAt ? (
              <Text style={[styles.info, { color: theme.textTertiary }]}>
                {t('admin.registered', { date: String(item.createdAt).slice(0, 10) })}
              </Text>
            ) : null}
          </View>
          {shop.rejectionReason ? (
            <Text style={[styles.reason, { color: '#C62828' }]}>{t('admin.reason')}: {shop.rejectionReason}</Text>
          ) : null}

          {busy ? (
            <ActivityIndicator color={theme.accent} style={{ marginTop: 12 }} />
          ) : (
            <View style={styles.actions}>
              {tab !== 'APPROVED' && (
                <TouchableOpacity style={[styles.btn, { backgroundColor: '#2E7D32' }]} onPress={() => approve(item)}>
                  <Text style={styles.btnText}>{tab === 'PENDING' ? t('admin.approve') : t('admin.restore')}</Text>
                </TouchableOpacity>
              )}
              {tab === 'PENDING' && (
                <TouchableOpacity style={[styles.btn, { backgroundColor: '#C62828' }]} onPress={() => setReasonFor({ shop: item, action: 'reject' })}>
                  <Text style={styles.btnText}>{t('admin.reject')}</Text>
                </TouchableOpacity>
              )}
              {tab === 'APPROVED' && (
                <TouchableOpacity style={[styles.btn, { backgroundColor: '#555' }]} onPress={() => setReasonFor({ shop: item, action: 'hide' })}>
                  <Text style={styles.btnText}>{t('admin.hide')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>
    );
  };

  const countKey: Record<Status, string> = { PENDING: 'pending', APPROVED: 'approved', REJECTED: 'rejected', HIDDEN: 'hidden' };

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]}>{t('admin.title')}</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{user?.email}</Text>
        </View>
        <TouchableOpacity style={[styles.logoutBtn, { borderColor: theme.border }]} onPress={logout}>
          <Text style={[styles.logoutText, { color: theme.textSecondary }]}>{t('admin.logout')}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {TABS.map((status) => (
          <TouchableOpacity
            key={status}
            style={[styles.tab, { backgroundColor: theme.surfaceSecondary }, tab === status && { backgroundColor: theme.accent }]}
            onPress={() => setTab(status)}
          >
            <Text style={[styles.tabText, { color: tab === status ? '#FFFFFF' : theme.textSecondary }]}>
              {t(`admin.tab.${countKey[status]}` as any)} {counts[countKey[status]] != null ? `(${counts[countKey[status]]})` : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={theme.accent} size="large" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={shops}
          keyExtractor={(item) => item.shop.id}
          renderItem={renderShop}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(tab); }} tintColor={theme.accent} />}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: theme.textSecondary }]}>
              {tab === 'PENDING' ? t('admin.emptyPending') : t('admin.empty')}
            </Text>
          }
        />
      )}

      <Modal visible={!!reasonFor} transparent animationType="slide" onRequestClose={() => setReasonFor(null)}>
        <KeyboardSheet overlayStyle={styles.overlay} sheetStyle={[styles.sheet, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>
              {reasonFor?.action === 'reject'
                ? t('admin.rejectTitle', { name: reasonFor?.shop.shop.name ?? '' })
                : t('admin.hideTitle', { name: reasonFor?.shop.shop.name ?? '' })}
            </Text>
            <Text style={[styles.sheetSub, { color: theme.textSecondary }]}>
              {reasonFor?.action === 'reject' ? t('admin.rejectSub') : t('admin.hideSub')}
            </Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.input, color: theme.text }]}
              placeholder={t('admin.reasonPlaceholder')}
              placeholderTextColor={theme.textTertiary}
              value={reason}
              onChangeText={setReason}
              multiline
              maxLength={500}
            />
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: theme.surfaceSecondary }]}
                onPress={() => { setReasonFor(null); setReason(''); }}
              >
                <Text style={[styles.btnText, { color: theme.text }]}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: reasonFor?.action === 'reject' ? '#C62828' : '#555' }]}
                onPress={submitReason}
              >
                <Text style={styles.btnText}>{reasonFor?.action === 'reject' ? t('admin.reject') : t('admin.hide')}</Text>
              </TouchableOpacity>
            </View>
        </KeyboardSheet>
      </Modal>
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 16, gap: 12 },
  title: { fontSize: 22, fontFamily: FONTS.heading },
  subtitle: { fontSize: 12, marginTop: 2 },
  logoutBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  logoutText: { fontSize: 13, fontWeight: '700' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, marginBottom: 8 },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  tabText: { fontSize: 13, fontWeight: '700' },
  list: { padding: 20, paddingTop: 8, paddingBottom: 40 },
  card: { borderRadius: 16, overflow: 'hidden', marginBottom: 14 },
  cover: { width: '100%', height: 140, resizeMode: 'cover' },
  cardBody: { padding: 14 },
  shopName: { fontSize: 17, fontWeight: '800' },
  meta: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  description: { fontSize: 13, marginTop: 8, lineHeight: 18 },
  infoBox: { borderRadius: 10, padding: 10, marginTop: 10, gap: 3 },
  info: { fontSize: 13 },
  reason: { fontSize: 13, marginTop: 8, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1, borderRadius: 10, padding: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  empty: { textAlign: 'center', marginTop: 40, fontSize: 14 },
  overlay: { flex: 1, backgroundColor: '#000000aa', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 36 },
  sheetTitle: { fontSize: 18, fontFamily: FONTS.heading },
  sheetSub: { fontSize: 13, marginTop: 4, marginBottom: 12 },
  input: { borderRadius: 10, padding: 12, minHeight: 80, textAlignVertical: 'top', fontSize: 14 },
});
