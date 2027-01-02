import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Image,
  FlatList,RefreshControl, Alert,
} from 'react-native';
import { shopsAPI } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import ThemedScreen from '../../components/ThemedScreen';
import ShopAvatar from '../../components/ShopAvatar';
import Ionicons from '@expo/vector-icons/Ionicons';

import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';
import Skeleton from '../../components/Skeleton';
export default function SavedShopsScreen({ navigation }: any) {
  const { theme } = useTheme();
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { loadFavourites(); }, []);

  const loadFavourites = async () => {
    try {
      const response = await shopsAPI.getFavourites();
      setShops(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const removeFavourite = async (shopId: string) => {
    const at = shops.findIndex((s: any) => s.id === shopId);
    if (at < 0) return;
    const shop = shops[at];
    setShops((prev: any) => prev.filter((s: any) => s.id !== shopId));
    try {
      await shopsAPI.toggleFavourite(shopId);
    } catch (error) {
      // Put it back where it was.
      setShops((prev: any) => (prev.some((s: any) => s.id === shopId) ? prev : [...prev.slice(0, at), shop, ...prev.slice(at)]));
      Alert.alert('Not removed', "Couldn't update your saved shops. Check your connection and try again.");
    }
  };

  const renderShop = ({ item }: any) => (
    <View style={[styles.shopCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <TouchableOpacity
        style={styles.shopInfo}
        onPress={() => navigation.navigate('ShopProfile', { shopId: item.id })}
      >
        <ShopAvatar name={item.name} logoUrl={item.logoUrl} coverUrl={item.coverImageUrl} size={56} />
        <View style={styles.shopDetails}>
          <Text style={[styles.shopName, { color: theme.text }]}>{item.name}</Text>
          <Text style={[styles.shopCategory, { color: theme.textSecondary }]}>
            {item.category} • {item.city}
          </Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={12} color="#E0A100" />
            <Text style={[styles.shopRating, { color: theme.text }]}>
              {item.avgRating?.toFixed(1) || '0.0'}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => removeFavourite(item.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove ${item.name} from saved shops`}>
        <Ionicons name="heart" size={24} color="#D93B4A" style={styles.removeBtn} />
      </TouchableOpacity>
    </View>
  );

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={[styles.backText, { color: theme.accent }]}>← Back</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Saved Shops</Text>
      </View>

      {loading ? (
        <Skeleton kind="rows" />
      ) : (
        <FlatList
          data={shops}
          keyExtractor={(item: any) => item.id}
          renderItem={renderShop}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); loadFavourites(); }}
              tintColor={theme.accent}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="heart-outline" size={56} color={theme.textTertiary} style={styles.emptyIcon} />
              <Text style={[styles.emptyText, { color: theme.text }]}>No saved shops yet</Text>
              <Text style={[styles.emptySubtext, { color: theme.textSecondary }]}>
                Tap the heart on any shop to save it here
              </Text>
            </View>
          }
        />
      )}
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { padding: 20, paddingTop: 16 },
  backText: { fontSize: 16, marginBottom: 12 },
  title: { fontSize: 28, fontFamily: FONTS.heading },
  list: { padding: 20 },
  shopCard: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1,
  },
  shopInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  shopIcon: {
    width: 56, height: 56, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
  },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  shopDetails: { flex: 1 },
  shopName: { fontSize: 16, fontWeight: '700' },
  shopCategory: { fontSize: 13, marginTop: 2 },
  shopRating: { fontSize: 13 },
  removeBtn: { padding: 4 },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyIcon: { marginBottom: 16 },
  emptyText: { fontSize: 18, fontWeight: '700' },
  emptySubtext: { fontSize: 14, marginTop: 8, textAlign: 'center' },
});