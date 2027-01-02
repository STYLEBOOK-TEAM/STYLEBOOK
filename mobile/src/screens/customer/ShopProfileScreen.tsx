import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView,Alert, Linking, Image,
  TextInput, RefreshControl, Modal, Share,
} from 'react-native';
import { shopsAPI, reviewsAPI, loyaltyAPI } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import ReviewPhotoPicker from '../../components/ReviewPhotoPicker';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import ThemedScreen from '../../components/ThemedScreen';
import FormScroll from '../../components/FormScroll';
import ShopAvatar from '../../components/ShopAvatar';
import Ionicons from '@expo/vector-icons/Ionicons';

import { createInstantToggle } from '../../utils/instantToggle';
import { FONTS } from '../../theme/fonts';
import { createStyles, fs } from '../../theme/responsive';
import Skeleton from '../../components/Skeleton';
const TABS = ['Services', 'Photos', 'Reviews', 'Hours'];

const sendFavourite = createInstantToggle(async (id) => { await shopsAPI.toggleFavourite(id); });

export default function ShopProfileScreen({ route, navigation }: any) {
  const shopId = route?.params?.shopId;
  const { user } = useAuth();
  const { theme } = useTheme();
  const [shop, setShop] = useState<any>(null);
  const [reviews, setReviews] = useState([]);
  const [breakdown, setBreakdown] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('Services');
  const [isFavourited, setIsFavourited] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewPhoto, setReviewPhoto] = useState<string | null>(null);
  const [fullPhoto, setFullPhoto] = useState<string | null>(null);
  const [loyalty, setLoyalty] = useState<any>(null);
  const { t } = useLanguage();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (shopId) {
      loadShop();
    } else {
      setLoading(false);
    }
  }, [shopId]);

  const loadShop = async () => {
    try {
      const [shopRes, reviewsRes, breakdownRes] = await Promise.all([
        shopsAPI.getById(shopId),
        reviewsAPI.getByShop(shopId),
        reviewsAPI.getBreakdown(shopId),
      ]);
      setShop(shopRes.data);
      setIsFavourited(shopRes.data.isFavourited);
      setReviews(reviewsRes.data);
      setBreakdown(breakdownRes.data);
      loyaltyAPI.getStatus(shopId)
        .then((res) => setLoyalty(res.data))
        .catch(() => setLoyalty(null));
    } catch (error) {
      Alert.alert('Error', 'Failed to load shop');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const shareShop = async () => {
    try {
      const parts = [
        `Check out ${shop?.name} on StyleBook!`,
        `${shop?.category} in ${shop?.city}`,
        shop?.locationDescription ? `Where: ${shop.locationDescription}` : null,
        shop?.avgRating > 0 ? `Rated ${shop.avgRating.toFixed(1)} out of 5 (${shop.reviewCount} reviews)` : null,
        shop?.googleMapsLink ? `Directions: ${shop.googleMapsLink}` : null,
      ].filter(Boolean);
      await Share.share({ message: parts.join('\n') });
    } catch (error) {
      // user dismissed the share sheet
    }
  };

  const toggleFavourite = async () => {
    try {
      await sendFavourite(shopId, isFavourited, setIsFavourited);
    } catch (error) {
      Alert.alert('Not saved', "Couldn't update your saved shops. Check your connection and try again.");
    }
  };

  const submitReview = async () => {
    if (!reviewText.trim()) {
      Alert.alert('Error', 'Please write a review');
      return;
    }
    try {
      await reviewsAPI.create({ shopId, rating: reviewRating, comment: reviewText, imageUrl: reviewPhoto || undefined });
      setReviewText('');
      setReviewPhoto(null);
      loadShop();
      Alert.alert('Success', 'Review submitted!');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to submit review');
    }
  };

  const getOpenStatus = () => {
    if (!shop?.openingHours) return { isOpen: false, todayHours: 'Hours not set' };
    try {
      const hours = JSON.parse(shop.openingHours);
      const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
      const today = days[new Date().getDay()];
      const todayHours = hours[today];
      if (!todayHours || todayHours === 'CLOSED') return { isOpen: false, todayHours: 'Closed today' };
      const [open, close] = todayHours.split('-');
      const now = new Date();
      const currentTime = now.getHours() * 60 + now.getMinutes();
      const [openH, openM] = open.split(':').map(Number);
      const [closeH, closeM] = close.split(':').map(Number);
      const openMins = openH * 60 + openM;
      const closeMins = closeH * 60 + closeM;
      return {
        isOpen: currentTime >= openMins && currentTime < closeMins,
        todayHours: `${open} - ${close}`,
      };
    } catch {
      return { isOpen: false, todayHours: 'Hours not available' };
    }
  };

  if (!shopId) {
    return (
      <ThemedScreen>
        <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
          <Text style={[styles.errorText, { color: theme.text }]}>Shop not found</Text>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={[styles.backLink, { color: theme.accent }]}>← Go Back</Text>
          </TouchableOpacity>
        </View>
      </ThemedScreen>
    );
  }

  if (loading) {
    return (
      <ThemedScreen>
        <Skeleton kind="profile" />
      </ThemedScreen>
    );
  }

  const { isOpen, todayHours } = getOpenStatus();

  return (
    <ThemedScreen>
      <FormScroll
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadShop(); }} tintColor={theme.accent} />}
      >
        {/* Cover Photo */}
        <View style={styles.coverPhoto}>
          {shop?.coverImageUrl ? (
            <Image source={{ uri: shop.coverImageUrl }} style={styles.coverImage} />
          ) : (
            <View style={[styles.coverPlaceholder, { backgroundColor: theme.surfaceSecondary }]} />
          )}
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.heartBtn} onPress={toggleFavourite} hitSlop={8} accessibilityRole="button" accessibilityLabel={isFavourited ? 'Remove from saved shops' : 'Save this shop'}>
            <Ionicons
              name={isFavourited ? 'heart' : 'heart-outline'}
              size={22}
              color={isFavourited ? '#FF5A6A' : '#FFFFFF'}
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.shareBtn} onPress={shareShop}>
            <Ionicons name="share-social-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          {/* The shop's logo sits on the edge of the cover, like a profile picture. */}
          {shop ? (
            <ShopAvatar
              name={shop.name}
              logoUrl={shop.logoUrl}
              coverUrl={null}
              size={84}
              bordered
              style={styles.logoBadge}
            />
          ) : null}
        </View>

        {/* Shop Info */}
        <View style={[styles.shopInfo, { backgroundColor: theme.surface }]}>
          <View style={styles.shopTitleRow}>
            <Text style={[styles.shopName, { color: theme.text }]}>{shop?.name}</Text>
            <View style={[styles.badge, { backgroundColor: shop?.plan === 'PRO' ? theme.accent : theme.surfaceSecondary }]}>
              <Text style={[styles.badgeText, { color: shop?.plan === 'PRO' ? '#fff' : theme.textSecondary }]}>
                {shop?.plan}
              </Text>
            </View>
          </View>
          <Text style={[styles.shopCategory, { color: theme.textSecondary }]}>
            {shop?.category} • {shop?.city}
          </Text>
          {shop?.locationDescription && (
            <Text style={[styles.locationDescription, { color: theme.textSecondary }]}>
              {shop.locationDescription}
            </Text>
          )}

          <View style={styles.statusRow}>
            <View style={[styles.statusDot, isOpen ? styles.openDot : styles.closedDot]} />
            <Text style={[styles.statusText, isOpen ? styles.openText : styles.closedText]}>
              {isOpen ? 'Open Now' : 'Closed'}
            </Text>
            <Text style={[styles.hoursText, { color: theme.textSecondary }]}> • {todayHours}</Text>
          </View>

          <View style={styles.ratingRow}>
            <Ionicons name="star" size={16} color="#E0A100" />
            <Text style={[styles.ratingText, { color: theme.text }]}>
              {shop?.avgRating?.toFixed(1) || '0.0'}
            </Text>
            <Text style={[styles.reviewCount, { color: theme.textSecondary }]}>
              ({shop?.reviewCount || 0} reviews)
            </Text>
          </View>

          {shop?.description && (
            <Text style={[styles.description, { color: theme.textSecondary }]}>{shop.description}</Text>
          )}

          <View style={styles.actionRow}>
            {shop?.googleMapsLink && (
              <TouchableOpacity
                style={[styles.directionsBtn, { backgroundColor: theme.surfaceSecondary, borderColor: theme.border }]}
                onPress={() => Linking.openURL(shop.googleMapsLink)}
              >
                <Ionicons name="navigate-outline" size={16} color={theme.text} />
                <Text style={[styles.directionsBtnText, { color: theme.text }]}>Get Directions</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.bookBtn, !isOpen && styles.bookBtnDisabled]}
              onPress={() => isOpen && navigation.navigate('Booking', { shop })}
              disabled={!isOpen}
            >
              <Text style={styles.bookBtnText}>
                {isOpen ? 'Book Now' : 'Closed'}
              </Text>
            </TouchableOpacity>
          </View>

        </View>

        {/* Loyalty stamp card */}
        {loyalty?.enabled ? (
          <View style={[styles.loyaltyCard, { backgroundColor: theme.surface, borderColor: theme.accent }]}>
            <Text style={[styles.loyaltyTitle, { color: theme.text }]}>
              {t('loyalty.offer', { visits: loyalty.visits, percent: loyalty.discountPercent })}
            </Text>
            <View style={styles.stampsRow}>
              {Array.from({ length: loyalty.visits }).map((_, i) => {
                const isRewardSlot = i === loyalty.visits - 1;
                const filled = i < loyalty.stamps;
                return (
                  <View
                    key={i}
                    style={[
                      styles.stamp,
                      { borderColor: theme.accent },
                      filled && { backgroundColor: theme.accent },
                    ]}
                  >
                    {isRewardSlot ? (
                      <Ionicons name="gift-outline" size={16} color={filled ? '#FFFFFF' : theme.accent} />
                    ) : filled ? (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    ) : null}
                  </View>
                );
              })}
            </View>
            <Text style={[styles.loyaltySub, { color: loyalty.nextIsReward ? theme.accent : theme.textSecondary }]}>
              {loyalty.nextIsReward
                ? t('loyalty.nextIsReward', { percent: loyalty.discountPercent })
                : t('loyalty.visitsToGo', { count: Math.max(1, loyalty.visits - 1 - loyalty.stamps) })}
            </Text>
          </View>
        ) : null}

        {/* Tabs */}
        <View style={[styles.tabRow, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
          {TABS.map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && { borderBottomColor: theme.accent, borderBottomWidth: 2 }]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, { color: activeTab === tab ? theme.accent : theme.textTertiary }]}>
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        <View style={[styles.tabContent, { backgroundColor: theme.background }]}>
          {activeTab === 'Services' && (
            <View>
              {shop?.services?.length === 0 ? (
                <Text style={[styles.emptyText, { color: theme.textTertiary }]}>No services listed yet</Text>
              ) : (
                shop?.services?.map((service: any) => (
                  <View key={service.id} style={[styles.serviceCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <View>
                      <Text style={[styles.serviceName, { color: theme.text }]}>{service.name}</Text>
                      <Text style={[styles.serviceDuration, { color: theme.textSecondary }]}>⏱ {service.durationMinutes} mins</Text>
                    </View>
                    <Text style={[styles.servicePrice, { color: theme.accent }]}>GHS {service.price}</Text>
                  </View>
                ))
              )}
            </View>
          )}

          {activeTab === 'Photos' && (
            <View style={styles.photosGrid}>
              {!shop?.photoUrls?.length ? (
                <Text style={[styles.emptyText, { color: theme.textTertiary }]}>No photos yet</Text>
              ) : (
                shop.photoUrls.map((url: string, i: number) => (
                  // The tint matters: without a background an image that fails to load is
                  // invisible, so a broken URL looks identical to an empty gallery.
                  <Image
                    key={i}
                    source={{ uri: url }}
                    style={[styles.photoImage, { backgroundColor: theme.surfaceSecondary }]}
                  />
                ))
              )}
            </View>
          )}

          {activeTab === 'Reviews' && (
            <View>
              {breakdown && (
                <View style={[styles.breakdownCard, { backgroundColor: theme.surface }]}>
                  <Text style={[styles.avgRating, { color: theme.accent }]}>
                    {breakdown.averageRating?.toFixed(1) || '0.0'}
                  </Text>
                  <Text style={[styles.totalReviews, { color: theme.textSecondary }]}>
                    {breakdown.totalReviews} reviews
                  </Text>
                  {[5, 4, 3, 2, 1].map((star) => (
                    <View key={star} style={styles.starRow}>
                      <View style={styles.starLabel}>
                        <Text style={{ fontSize: fs(12), color: theme.textSecondary }}>{star}</Text>
                        <Ionicons name="star" size={11} color="#E0A100" />
                      </View>
                      <View style={[styles.starBar, { backgroundColor: theme.surfaceSecondary }]}>
                        <View style={[styles.starFill, {
                          width: `${breakdown.totalReviews > 0 ?
                            (breakdown[`${['', 'one', 'two', 'three', 'four', 'five'][star]}Star`] / breakdown.totalReviews) * 100 : 0}%`,
                          backgroundColor: theme.accent,
                        }]} />
                      </View>
                    </View>
                  ))}
                </View>
              )}

              <View style={[styles.reviewForm, { backgroundColor: theme.surface }]}>
                <Text style={[styles.reviewFormTitle, { color: theme.text }]}>Write a Review</Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                      <Ionicons
                        name={star <= reviewRating ? 'star' : 'star-outline'}
                        size={30}
                        color={star <= reviewRating ? '#E0A100' : theme.textTertiary}
                        style={styles.starBtn}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={[styles.reviewInput, { backgroundColor: theme.background, color: theme.text, borderColor: theme.border }]}
                  placeholder="Share your experience..."
                  placeholderTextColor={theme.textTertiary}
                  multiline numberOfLines={3}
                  value={reviewText}
                  onChangeText={setReviewText}
                />
                <View style={{ marginTop: 12 }}>
                  <ReviewPhotoPicker imageUrl={reviewPhoto} onChange={setReviewPhoto} />
                </View>
                <TouchableOpacity
                  style={[styles.submitReviewBtn, { backgroundColor: theme.accent }]}
                  onPress={submitReview}
                >
                  <Text style={styles.submitReviewBtnText}>Submit Review</Text>
                </TouchableOpacity>
              </View>

              {reviews.map((review: any) => (
                <View key={review.id} style={[styles.reviewCard, { backgroundColor: theme.surface }]}>
                  <View style={styles.reviewHeader}>
                    <Text style={[styles.reviewerName, { color: theme.text }]}>{review.customerName}</Text>
                    <View style={styles.reviewRating}>
                      {Array.from({ length: review.rating }).map((_, i) => (
                        <Ionicons key={i} name="star" size={12} color="#E0A100" />
                      ))}
                    </View>
                  </View>
                  <Text style={[styles.reviewComment, { color: theme.textSecondary }]}>{review.comment}</Text>
                  {review.imageUrl ? (
                    <TouchableOpacity onPress={() => setFullPhoto(review.imageUrl)} activeOpacity={0.85}>
                      <Image source={{ uri: review.imageUrl }} style={[styles.reviewPhoto, { backgroundColor: theme.surfaceSecondary }]} />
                    </TouchableOpacity>
                  ) : null}
                  {review.ownerReply && (
                    <View style={[styles.ownerReply, { backgroundColor: theme.background }]}>
                      <Text style={[styles.ownerReplyLabel, { color: theme.accent }]}>Owner's Reply:</Text>
                      <Text style={[styles.ownerReplyText, { color: theme.textSecondary }]}>{review.ownerReply}</Text>
                    </View>
                  )}
                  <Text style={[styles.reviewDate, { color: theme.textTertiary }]}>
                    {new Date(review.createdAt).toLocaleDateString()}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {activeTab === 'Hours' && (
            <View>
              {shop?.openingHours ? (
                Object.entries(JSON.parse(shop.openingHours)).map(([day, hours]: any) => (
                  <View key={day} style={[styles.hoursRow, { borderBottomColor: theme.border }]}>
                    <Text style={[styles.hoursDay, { color: theme.text }]}>{day}</Text>
                    <Text style={[styles.hoursTime, { color: theme.accent }]}>{hours || 'Closed'}</Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.emptyText, { color: theme.textTertiary }]}>Hours not set</Text>
              )}
            </View>
          )}
        </View>
      </FormScroll>

      {/* A review photo, full screen */}
      <Modal visible={!!fullPhoto} transparent animationType="fade" onRequestClose={() => setFullPhoto(null)}>
        <TouchableOpacity style={styles.fullPhotoOverlay} activeOpacity={1} onPress={() => setFullPhoto(null)}>
          {fullPhoto ? <Image source={{ uri: fullPhoto }} style={styles.fullPhoto} /> : null}
        </TouchableOpacity>
      </Modal>
    </ThemedScreen>
  );
}

const styles = createStyles({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  backLink: { fontSize: 16, fontWeight: '600' },
  coverPhoto: { height: 250, position: 'relative' },
  coverImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  coverPlaceholder: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  logoBadge: { position: 'absolute', left: 20, bottom: -42 },
  backBtn: { position: 'absolute', top: 16, left: 16, backgroundColor: '#000a', borderRadius: 20, padding: 8 },
  heartBtn: { position: 'absolute', top: 16, right: 16, backgroundColor: '#000a', borderRadius: 20, padding: 8 },
  shareBtn: { position: 'absolute', top: 16, right: 64, backgroundColor: '#000a', borderRadius: 20, padding: 8 },
  shopInfo: { padding: 20, paddingTop: 54 },
  shopTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  shopName: { fontSize: 24, fontFamily: FONTS.heading, flex: 1 },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  shopCategory: { fontSize: 14, marginTop: 4 },
  locationDescription: { fontSize: 13, marginTop: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  openDot: { backgroundColor: '#4CAF50' },
  closedDot: { backgroundColor: '#f44336' },
  statusText: { fontSize: 14, fontWeight: '700' },
  openText: { color: '#4CAF50' },
  closedText: { color: '#f44336' },
  hoursText: { fontSize: 14 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 6 },
  ratingText: { fontSize: 16, fontWeight: '700' },
  reviewCount: { fontSize: 14 },
  loyaltyCard: { marginHorizontal: 16, marginBottom: 12, borderRadius: 14, borderWidth: 1, padding: 14 },
  loyaltyTitle: { fontSize: 14, fontWeight: '800' },
  stampsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 },
  stamp: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  loyaltySub: { fontSize: 12, fontWeight: '600' },
  reviewPhoto: { width: '100%', height: 200, borderRadius: 10, marginTop: 10, resizeMode: 'cover' },
  fullPhotoOverlay: { flex: 1, backgroundColor: '#000000ee', alignItems: 'center', justifyContent: 'center', padding: 16 },
  fullPhoto: { width: '100%', height: '80%', resizeMode: 'contain' },
  description: { fontSize: 14, marginTop: 12, lineHeight: 20 },
  actionRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  directionsBtn: { flex: 1, borderRadius: 12, padding: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, flexDirection: 'row', gap: 6 },
  directionsBtnText: { fontWeight: '600' },
  bookBtn: { flex: 1, backgroundColor: '#1E5B47', borderRadius: 12, padding: 14, alignItems: 'center' },
  bookBtnDisabled: { backgroundColor: '#888' },
  bookBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  tabRow: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: { flex: 1, padding: 14, alignItems: 'center' },
  tabText: { fontSize: 13, fontWeight: '600' },
  tabContent: { padding: 20 },
  serviceCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderRadius: 12, padding: 16, marginBottom: 8, borderWidth: 1,
  },
  serviceName: { fontSize: 15, fontWeight: '600' },
  serviceDuration: { fontSize: 13, marginTop: 4 },
  servicePrice: { fontSize: 16, fontWeight: '700' },
  photosGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoImage: { width: '31%', aspectRatio: 1, borderRadius: 8 },
  breakdownCard: { borderRadius: 12, padding: 16, marginBottom: 16 },
  avgRating: { fontSize: 48, fontWeight: '900', textAlign: 'center' },
  totalReviews: { textAlign: 'center', marginBottom: 16 },
  starRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  starLabel: { width: 40, flexDirection: 'row', alignItems: 'center', gap: 2 },
  starBar: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  starFill: { height: '100%', borderRadius: 3 },
  reviewForm: { borderRadius: 12, padding: 16, marginBottom: 16 },
  reviewFormTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  starsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  starBtn: { marginRight: 4 },
  reviewInput: {
    borderRadius: 8, padding: 12, fontSize: 14,
    borderWidth: 1, minHeight: 80, textAlignVertical: 'top',
  },
  submitReviewBtn: { borderRadius: 8, padding: 12, alignItems: 'center', marginTop: 12 },
  submitReviewBtnText: { color: '#FFFFFF', fontWeight: '700' },
  reviewCard: { borderRadius: 12, padding: 16, marginBottom: 8 },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  reviewerName: { fontWeight: '700' },
  reviewRating: { flexDirection: 'row', gap: 1 },
  reviewComment: { fontSize: 14, lineHeight: 20 },
  ownerReply: { borderRadius: 8, padding: 12, marginTop: 8 },
  ownerReplyLabel: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  ownerReplyText: { fontSize: 13 },
  reviewDate: { fontSize: 11, marginTop: 8 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1 },
  hoursDay: { fontWeight: '600' },
  hoursTime: {},
  emptyText: { textAlign: 'center', paddingVertical: 32, fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: '#000000aa', justifyContent: 'flex-end' },
  modalContent: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 40,
  },
  modalTitle: { fontSize: 20, fontFamily: FONTS.heading, marginBottom: 4 },
  modalSubtitle: { fontSize: 13, marginBottom: 16 },
  modalServiceItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 14, borderBottomWidth: 1,
  },
  modalServiceName: { fontSize: 15, fontWeight: '600' },
  modalServiceMeta: { fontSize: 12, marginTop: 2 },
  modalServiceArrow: { fontSize: 22, fontWeight: '700' },
  modalCancelBtn: { alignItems: 'center', marginTop: 16 },
  modalCancelText: { fontSize: 15, fontWeight: '600' },
});