import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, RefreshControl,
  ScrollView, Image, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
// From safe-area-context, not react-native: the built-in SafeAreaView does nothing on
// Android, which let the status bar sit on top of the notification bell.
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { shopsAPI, promosAPI } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import NotificationBell from '../../components/NotificationBell';
import ShopAvatar from '../../components/ShopAvatar';
import BottomSheet from '../../components/BottomSheet';
import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';
const CATEGORIES = [
  { id: 'ALL', labelKey: 'home.catAll', icon: 'grid-outline' },
  { id: 'SALON', labelKey: 'home.catSalons', icon: 'brush-outline' },
  { id: 'BARBERSHOP', labelKey: 'home.catBarbers', icon: 'cut-outline' },
  { id: 'SPA', labelKey: 'home.catSpas', icon: 'leaf-outline' },
  { id: 'NAILS', labelKey: 'home.catNails', icon: 'hand-left-outline' },
] as const;
const CITIES = [
  { id: 'ALL', label: 'All Ghana', subtitle: 'Search nationwide', icon: 'GH' },
  { id: 'Accra', label: 'Accra', subtitle: 'Greater Accra Region', icon: 'AC' },
  { id: 'Kumasi', label: 'Kumasi', subtitle: 'Ashanti Region', icon: 'KS' },
  { id: 'Takoradi', label: 'Takoradi', subtitle: 'Western Region', icon: 'TK' },
  { id: 'Tamale', label: 'Tamale', subtitle: 'Northern Region', icon: 'TL' },
  { id: 'Cape Coast', label: 'Cape Coast', subtitle: 'Central Region', icon: 'CC' },
  { id: 'Tema', label: 'Tema', subtitle: 'Greater Accra Region', icon: 'TM' },
];
// Sample shops shown when no real shops exist yet
const SEED_SHOPS = [
  { id: 'seed-1', isSeed: true, name: "Kofi's Cuts", category: 'BARBERSHOP', city: 'Accra', avgRating: 4.8, reviewCount: 124, plan: 'FREE', isOpen: true },
  { id: 'seed-2', isSeed: true, name: 'Adjoa Beauty Lounge', category: 'SALON', city: 'Kumasi', avgRating: 4.6, reviewCount: 89, plan: 'FREE', isOpen: true },
  { id: 'seed-3', isSeed: true, name: 'Serene Spa Retreat', category: 'SPA', city: 'Accra', avgRating: 4.9, reviewCount: 56, plan: 'FREE', isOpen: false },
  { id: 'seed-4', isSeed: true, name: 'Nail Bar Ghana', category: 'NAILS', city: 'Tema', avgRating: 4.7, reviewCount: 73, plan: 'FREE', isOpen: true },
];
export default function HomeScreen({ navigation }: any) {
  const { theme, isDark } = useTheme();
  const { t } = useLanguage();
  const cityLabel = (city: typeof CITIES[number]) => (city.id === 'ALL' ? t('home.allGhana') : city.label);
  const [shops, setShops] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [selectedCity, setSelectedCity] = useState(CITIES[0]);
  const [cityModal, setCityModal] = useState(false);
  const [nearMe, setNearMe] = useState(false);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [promos, setPromos] = useState<any[]>([]);

  const scrollRef = useRef<ScrollView>(null);
  /** Y position of the Discover Shops section, captured on layout so "See all" can jump to it. */
  const discoverY = useRef(0);
  useEffect(() => {
    loadShops();
  }, [category, selectedCity, nearMe, userLoc]);
  const loadShops = async () => {
    try {
      let data;
      if (nearMe && userLoc) {
        const response = await shopsAPI.getNearby(userLoc.lat, userLoc.lng);
        data = response.data;
        if (category !== 'ALL') {
          data = data.filter((s: any) => s.category === category);
        }
        if (search) {
          data = data.filter((s: any) =>
            s.name?.toLowerCase().includes(search.toLowerCase())
          );
        }
      } else {
        const response = await shopsAPI.getAll(
          search || undefined,
          category === 'ALL' ? undefined : category
        );
        data = response.data;
        if (selectedCity.id !== 'ALL') {
          data = data.filter((s: any) =>
            s.city?.toLowerCase().includes(selectedCity.id.toLowerCase())
          );
        }
      }
      const noFilters = !search && category === 'ALL' && selectedCity.id === 'ALL' && !nearMe;
      setShops(data.length === 0 && noFilters ? SEED_SHOPS : data);
      try {
        const promoRes = await promosAPI.getAll();
        setPromos(promoRes.data);
      } catch (promoError) {
        // promos are optional decoration
      }
    } catch (error: any) {
      console.error('loadShops failed:', JSON.stringify(error.response?.data) || error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  const toggleNearMe = async () => {
    if (nearMe) {
      setNearMe(false);
      return;
    }
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('home.permissionTitle'), t('home.permissionText'));
      return;
    }
    try {
      const pos = await Location.getCurrentPositionAsync({});
      setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setNearMe(true);
    } catch (error) {
      Alert.alert(t('common.error'), t('home.locationFailed'));
    }
  };
  const featuredShops = shops.filter(s => s.plan === 'PRO' || s.plan === 'ENTERPRISE');

  /**
   * Both "See all" links land here. They were TouchableOpacity wrappers with no onPress
   * at all — they looked tappable and did nothing.
   *
   * "See all" means show everything, so this drops whatever filters are narrowing the
   * list and scrolls down to it. Tapping with no filters active still scrolls, so the
   * press always produces a visible response rather than appearing dead.
   */
  const showAllShops = () => {
    setSearch('');
    setCategory('ALL');
    setSelectedCity(CITIES[0]);
    setNearMe(false);
    scrollRef.current?.scrollTo({ y: Math.max(discoverY.current - 12, 0), animated: true });
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={[
              styles.citySelector,
              { backgroundColor: theme.surfaceSecondary },
              nearMe && { opacity: 0.4 },
            ]}
            onPress={() => setCityModal(true)}
            disabled={nearMe}
          >
            <Ionicons name="location-outline" size={15} color={theme.text} />
            <Text style={[styles.citySelectorText, { color: theme.text }]}>{cityLabel(selectedCity)}</Text>
            <Text style={[styles.citySelectorChevron, { color: theme.text }]}>▾</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.nearMeBtn,
              { backgroundColor: theme.surfaceSecondary },
              nearMe && { backgroundColor: theme.accent },
            ]}
            onPress={toggleNearMe}
          >
            <Ionicons name="navigate-outline" size={14} color={nearMe ? '#FFFFFF' : theme.textSecondary} />
            <Text style={[
              styles.nearMeText,
              { color: theme.textSecondary },
              nearMe && { color: '#FFFFFF', fontWeight: '700' },
            ]}>
              {t('home.nearMe')}
            </Text>
          </TouchableOpacity>
        </View>
        <NotificationBell navigation={navigation} />
      </View>
      <ScrollView
        ref={scrollRef}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadShops(); }} tintColor={theme.accent} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <View style={styles.titleSection}>
          <Text style={[styles.appTitle, { color: theme.text }]}>StyleBook</Text>
          <Text style={[styles.appSubtitle, { color: theme.textSecondary }]}>{t('home.subtitle')}</Text>
        </View>
        {/* Search */}
        <View style={styles.searchRow}>
          <View style={[styles.searchContainer, { backgroundColor: theme.surfaceSecondary }]}>
            <Ionicons name="search-outline" size={18} color={theme.textTertiary} style={styles.searchIcon} />
            <TextInput
              style={[styles.searchInput, { color: theme.text }]}
              placeholder={t('home.searchPlaceholder')}
              placeholderTextColor={theme.textTertiary}
              value={search}
              onChangeText={setSearch}
              onSubmitEditing={loadShops}
              returnKeyType="search"
            />
          </View>
        </View>
        {/* Categories */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryList}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.categoryChip,
                { backgroundColor: theme.surfaceSecondary },
                category === cat.id && { backgroundColor: theme.accent },
              ]}
              onPress={() => setCategory(cat.id)}
            >
              <Ionicons
                name={cat.icon as any}
                size={15}
                color={category === cat.id ? '#FFFFFF' : theme.textSecondary}
              />
              <Text style={[
                styles.categoryChipText,
                { color: theme.textSecondary },
                category === cat.id && { color: '#fff' },
              ]}>
                {t(cat.labelKey)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        {loading ? (
          <ActivityIndicator color={theme.accent} size="large" style={{ marginTop: 60 }} />
        ) : (
          <>
            {/* Promo offers */}
            {promos.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('home.promos')}</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.featuredList}>
                  {promos.map((pr: any) => (
                    <TouchableOpacity
                      key={pr.id}
                      style={[styles.promoCard, { backgroundColor: theme.card }]}
                      onPress={() => navigation.navigate('ShopProfile', { shopId: pr.shopId })}
                    >
                      <Image source={{ uri: pr.imageUrl }} style={styles.promoImage} />
                      <View style={styles.promoInfo}>
                        <Text style={[styles.promoShopName, { color: theme.accent }]} numberOfLines={1}>
                          {pr.shopName} · {pr.city}
                        </Text>
                        <Text style={[styles.promoDetails, { color: theme.text }]} numberOfLines={2}>
                          {pr.details}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Featured & Trending */}
            {featuredShops.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('home.featured')}</Text>
                  <TouchableOpacity onPress={showAllShops} hitSlop={10}>
                    <Text style={[styles.seeAll, { color: theme.accent }]}>{t('home.seeAll')}</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.featuredList}>
                  {featuredShops.map((shop) => (
                    <TouchableOpacity
                      key={shop.id}
                      style={[styles.featuredCard, { backgroundColor: theme.card }]}
                      onPress={() => navigation.navigate('ShopProfile', { shopId: shop.id })}
                    >
                      <View style={styles.featuredImageContainer}>
                        {shop.coverImageUrl ? (
                          <Image source={{ uri: shop.coverImageUrl }} style={styles.featuredImage} />
                        ) : (
                          <View style={[styles.featuredImagePlaceholder, { backgroundColor: theme.surfaceSecondary }]} />
                        )}
                        <View style={styles.featuredBadgeRow}>
                          {shop.plan === 'PRO' && (
                            <View style={styles.trendingBadge}>
                              <Text style={styles.trendingBadgeText}>{t('home.trending')}</Text>
                            </View>
                          )}
                          {shop.avgRating >= 4.5 && (
                            <View style={styles.topRatedBadge}>
                              <Text style={styles.topRatedBadgeText}>{t('home.topRated')}</Text>
                            </View>
                          )}
                        </View>
                        <ShopAvatar
                          name={shop.name}
                          logoUrl={shop.logoUrl}
                          coverUrl={shop.coverImageUrl}
                          size={40}
                          bordered
                          style={styles.featuredAvatar}
                        />
                      </View>
                      <View style={styles.featuredInfo}>
                        <Text style={[styles.featuredName, { color: theme.text }]} numberOfLines={1}>
                          {shop.name}
                        </Text>
                        <View style={[styles.featuredCategoryBadge, { backgroundColor: theme.surfaceSecondary }]}>
                          <Text style={[styles.featuredCategory, { color: theme.accent }]}>{shop.category}</Text>
                        </View>
                        <View style={styles.ratingRow}>
                          {shop.avgRating > 0 && <Ionicons name="star" size={11} color="#E0A100" />}
                          <Text style={[styles.featuredRating, { color: theme.textSecondary }]}>
                            {shop.avgRating > 0 ? shop.avgRating.toFixed(1) : t('home.new')}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
            {/* Discover Shops */}
            <View
              style={styles.section}
              onLayout={(e) => { discoverY.current = e.nativeEvent.layout.y; }}
            >
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  {nearMe ? t('home.nearYou') : t('home.discover')}
                </Text>
                <View style={styles.sectionActions}>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('ShopMap', { shops, userLoc: nearMe ? userLoc : null })}
                    hitSlop={10}
                    style={[styles.mapBtn, { backgroundColor: theme.surfaceSecondary }]}
                  >
                    <Ionicons name="map-outline" size={14} color={theme.accent} />
                    <Text style={[styles.mapBtnText, { color: theme.accent }]}>{t('home.map')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={showAllShops} hitSlop={10}>
                    <Text style={[styles.seeAll, { color: theme.accent }]}>{t('home.seeAll')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
              {shops.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={[styles.emptyText, { color: theme.text }]}>{t('home.noShops')}</Text>
                  <Text style={[styles.emptySubtext, { color: theme.textSecondary }]}>
                    {t('home.noShopsSub')}
                  </Text>
                </View>
              ) : (
                shops.map((shop) => (
                  <TouchableOpacity
                    key={shop.id}
                    style={[styles.discoverCard, { backgroundColor: theme.card }]}
                    onPress={() => shop.isSeed
                      ? Alert.alert('Sample Shop', 'This is a sample shop to show how StyleBook works. Real shops will appear here once owners register!')
                      : navigation.navigate('ShopProfile', { shopId: shop.id })}
                  >
                    <View style={styles.discoverImageContainer}>
                      {shop.coverImageUrl ? (
                        <Image source={{ uri: shop.coverImageUrl }} style={styles.discoverImage} />
                      ) : (
                        <View style={[styles.discoverImagePlaceholder, { backgroundColor: theme.surfaceSecondary }]} />
                      )}
                      {shop.isSeed && (
                        <View style={[styles.promoBadge, { backgroundColor: '#888' }]}>
                          <Text style={styles.promoBadgeText}>Sample</Text>
                        </View>
                      )}
                      {shop.plan === 'PRO' && (
                        <View style={styles.promoBadge}>
                          <Text style={styles.promoBadgeText}>Promo</Text>
                        </View>
                      )}
                      <View style={styles.discoverDistanceBadge}>
                        <Ionicons
                          name={nearMe && shop.distanceKm != null ? 'navigate' : 'location'}
                          size={11}
                          color="#FFFFFF"
                        />
                        <Text style={styles.discoverDistanceText}>
                          {nearMe && shop.distanceKm != null
                            ? t('home.kmAway', { km: shop.distanceKm })
                            : shop.city}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.discoverInfo}>
                      <ShopAvatar name={shop.name} logoUrl={shop.logoUrl} coverUrl={shop.coverImageUrl} size={44} />
                      <View style={styles.discoverText}>
                      <View style={styles.discoverHeader}>
                        <Text style={[styles.discoverName, { color: theme.text }]}>{shop.name}</Text>
                        <View style={[styles.statusDot, shop.isOpen ? styles.openDot : styles.closedDot]} />
                      </View>
                      <Text style={[styles.discoverCategory, { color: theme.textSecondary }]}>
                        {shop.category}
                      </Text>
                      <View style={styles.discoverRating}>
                        {shop.avgRating > 0 && <Ionicons name="star" size={12} color="#E0A100" />}
                        <Text style={[styles.ratingStars, { color: theme.text }]}>
                          {shop.avgRating > 0 ? shop.avgRating.toFixed(1) : ''}
                        </Text>
                        <Text style={[styles.ratingNew, { color: theme.textSecondary }]}>
                          {shop.reviewCount > 0 ? `(${shop.reviewCount})` : t('home.new')}
                        </Text>
                      </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
      {/* City Modal */}
      <BottomSheet
        visible={cityModal}
        onClose={() => setCityModal(false)}
        scroll={false}
        sheetStyle={[styles.modalContent, { backgroundColor: theme.surface }]}
      >
            <Text style={[styles.modalTitle, { color: theme.text }]}>{t('home.chooseCity')}</Text>
            <Text style={[styles.modalSubtitle, { color: theme.textSecondary }]}>
              {t('home.chooseCitySub')}
            </Text>
            <ScrollView>
              {CITIES.map((city) => (
                <TouchableOpacity
                  key={city.id}
                  style={[
                    styles.cityItem,
                    { borderBottomColor: theme.border },
                    selectedCity.id === city.id && { backgroundColor: theme.accentLight },
                  ]}
                  onPress={() => { setSelectedCity(city); setCityModal(false); }}
                >
                  <View style={[styles.cityIcon, { backgroundColor: theme.surfaceSecondary }]}>
                    {city.id === 'ALL' ? (
                      <Ionicons name="globe-outline" size={18} color={theme.accent} />
                    ) : (
                      <Text style={[styles.cityIconText, { color: theme.accent }]}>{city.icon}</Text>
                    )}
                  </View>
                  <View style={styles.cityInfo}>
                    <Text style={[
                      styles.cityLabel,
                      { color: theme.text },
                      selectedCity.id === city.id && { color: theme.accent },
                    ]}>
                      {cityLabel(city)}
                    </Text>
                    <Text style={[styles.citySubtitle, { color: theme.textSecondary }]}>
                      {city.id === 'ALL' ? t('home.nationwide') : city.subtitle}
                    </Text>
                  </View>
                  {selectedCity.id === city.id && (
                    <Ionicons name="checkmark" size={20} color={theme.accent} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
      </BottomSheet>
    </SafeAreaView>
  );
}
const styles = createStyles({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  citySelector: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
  },
  citySelectorText: { fontSize: 13, fontWeight: '600' },
  citySelectorChevron: { fontSize: 12 },
  nearMeBtn: {
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  nearMeText: { fontSize: 13, fontWeight: '600' },
  notificationBtn: {
    width: 36, height: 36, borderRadius: 18,
    justifyContent: 'center', alignItems: 'center',
  },
  notificationIcon: { fontSize: 16 },
  titleSection: { paddingHorizontal: 20, paddingBottom: 16 },
  appTitle: { fontSize: 28, fontFamily: FONTS.heading },
  appSubtitle: { fontSize: 14, marginTop: 2 },
  searchRow: { paddingHorizontal: 20, marginBottom: 16 },
  searchContainer: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, gap: 8,
  },
  searchIcon: { fontSize: 16 },
  searchInput: { flex: 1, fontSize: 14 },
  categoryList: { paddingHorizontal: 20, paddingBottom: 16, gap: 8 },
  categoryChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  categoryChipText: { fontSize: 13, fontWeight: '600' },
  section: { marginBottom: 24 },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  seeAll: { fontSize: 13, fontWeight: '600' },
  sectionActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mapBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  mapBtnText: { fontSize: 13, fontWeight: '700' },
  featuredList: { paddingHorizontal: 20, gap: 12 },
  featuredCard: {
    width: 160, borderRadius: 16, overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  featuredImageContainer: { position: 'relative', height: 120 },
  featuredImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  featuredImagePlaceholder: {
    height: 120, justifyContent: 'center', alignItems: 'center',
  },
  featuredAvatar: { position: 'absolute', left: 10, bottom: -20 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  featuredBadgeRow: { position: 'absolute', top: 8, left: 8, gap: 4 },
  trendingBadge: {
    backgroundColor: '#1E5B47', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3,
  },
  trendingBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  topRatedBadge: {
    backgroundColor: '#2E7D32', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3,
  },
  topRatedBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  featuredInfo: { padding: 10, paddingTop: 24 },
  featuredName: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  featuredCategoryBadge: {
    borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2,
    alignSelf: 'flex-start', marginBottom: 4,
  },
  featuredCategory: { fontSize: 11, fontWeight: '600' },
  featuredRating: { fontSize: 11 },
  promoCard: {
    width: 250, borderRadius: 16, overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  promoImage: { width: '100%', height: 120, resizeMode: 'cover' },
  promoInfo: { padding: 10 },
  promoShopName: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  promoDetails: { fontSize: 13, lineHeight: 18 },
  discoverCard: {
    marginHorizontal: 20, borderRadius: 16, overflow: 'hidden',
    marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  discoverImageContainer: { position: 'relative', height: 160 },
  discoverImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  discoverImagePlaceholder: {
    height: 160, justifyContent: 'center', alignItems: 'center',
  },
  promoBadge: {
    position: 'absolute', top: 10, left: 10,
    backgroundColor: '#1E5B47', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4,
  },
  promoBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  discoverDistanceBadge: {
    position: 'absolute', bottom: 10, right: 10,
    backgroundColor: '#000000aa', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4,
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  discoverDistanceText: { color: '#fff', fontSize: 11 },
  discoverInfo: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  discoverText: { flex: 1 },
  discoverHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  discoverName: { fontSize: 16, fontWeight: '700', flex: 1 },
  discoverCategory: { fontSize: 13, marginTop: 2 },
  discoverRating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  openDot: { backgroundColor: '#4CAF50' },
  closedDot: { backgroundColor: '#ccc' },
  ratingStars: { fontSize: 12 },
  ratingNew: { fontSize: 12 },
  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 20 },
  emptyText: { fontSize: 18, fontWeight: '700' },
  emptySubtext: { fontSize: 14, marginTop: 8, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: '#000000aa', justifyContent: 'flex-end' },
  modalContent: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 16, maxHeight: '80%',
  },
  modalTitle: { fontSize: 20, fontFamily: FONTS.heading, marginBottom: 4 },
  modalSubtitle: { fontSize: 13, marginBottom: 20 },
  cityItem: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14,
    borderBottomWidth: 1, gap: 12,
  },
  cityIcon: {
    width: 40, height: 40, borderRadius: 20,
    justifyContent: 'center', alignItems: 'center',
  },
  cityIconText: { fontSize: 13, fontWeight: '800' },
  cityInfo: { flex: 1 },
  cityLabel: { fontSize: 15, fontWeight: '600' },
  citySubtitle: { fontSize: 12, marginTop: 2 },
  cityCheck: { fontSize: 18, fontWeight: '700' },
});