import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { bookingsAPI, staffAPI, loyaltyAPI } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLanguage } from '../../context/LanguageContext';
import ThemedScreen from '../../components/ThemedScreen';

import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';
import Skeleton from '../../components/Skeleton';
export default function BookingScreen({ route, navigation }: any) {
  // preselectServiceId / preselectStaffId come from "Book again" on a past booking.
  const { shop, preselectServiceId, preselectStaffId } = route.params;
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const [step, setStep] = useState(1);
  const [selectedService, setSelectedService] = useState<any>(
    () => shop.services?.find((s: any) => s.id === preselectServiceId) ?? null
  );
  const [loyalty, setLoyalty] = useState<any>(null);
  // Stylists at this shop. Empty for shops that haven't added any, which then book as before.
  const [team, setTeam] = useState<any[]>([]);
  // null = "any stylist": the server gives the booking to the first free one.
  const [selectedStaff, setSelectedStaff] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [booking, setBooking] = useState<any>(null);

  const dayKeys = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  useEffect(() => {
    staffAPI.getForShop(shop.id)
      .then((res) => {
        const members = Array.isArray(res.data) ? res.data : [];
        setTeam(members);
        const previous = members.find((m: any) => m.id === preselectStaffId);
        if (previous) setSelectedStaff(previous);
      })
      .catch(() => setTeam([]));
    loyaltyAPI.getStatus(shop.id)
      .then((res) => setLoyalty(res.data))
      .catch(() => setLoyalty(null));
  }, [shop.id]);

  const rewardPercent: number | null = loyalty?.enabled && loyalty?.nextIsReward ? loyalty.discountPercent : null;
  const priceAfterReward = (price: any) => {
    const value = Number(price || 0);
    return rewardPercent ? (value * (100 - rewardPercent)) / 100 : value;
  };

  const parseHours = () => {
    try {
      return shop.openingHours ? JSON.parse(shop.openingHours) : {};
    } catch {
      return {};
    }
  };

  const getNext7Days = () => {
    const hours = parseHours();
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      const key = dayKeys[date.getDay()];
      const value = hours[key];
      const closed = !value || value === 'CLOSED' || !String(value).includes('-');
      days.push({
        label: i === 0 ? t('booking.today') : i === 1 ? t('booking.tomorrow') :
          date.toLocaleDateString(language === 'tw' ? 'en-GH' : 'en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        value: date.toISOString().split('T')[0],
        closed,
        hours: closed ? t('booking.closedDay') : String(value),
      });
    }
    return days;
  };

  const selectDate = async (day: any) => {
    if (day.closed) return;
    setSelectedDate(day.value);
    setSelectedTime('');
    setSlots([]);
    setSlotsLoading(true);
    try {
      const response = await bookingsAPI.getSlots(shop.id, day.value, selectedService.id, selectedStaff?.id);
      setSlots(response.data.open ? (response.data.slots || []) : []);
    } catch (error) {
      setSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  const selectService = (service: any) => {
    setSelectedService(service);
    setSelectedDate('');
    setSelectedTime('');
    setSlots([]);
  };

  const selectStaff = (member: any) => {
    setSelectedStaff(member);
    // Times depend on who is doing the appointment, so pick the date again.
    setSelectedDate('');
    setSelectedTime('');
    setSlots([]);
  };

  const confirmBooking = async () => {
    if (!selectedService || !selectedDate || !selectedTime) {
      Alert.alert(t('common.error'), t('booking.completeSteps'));
      return;
    }
    setLoading(true);
    try {
      const response = await bookingsAPI.create({
        shopId: shop.id,
        serviceId: selectedService.id,
        staffId: selectedStaff?.id,
        bookingDate: selectedDate,
        bookingTime: selectedTime + ':00',
      });
      setBooking(response.data);
      setStep(4);
      setTimeout(() => navigation.goBack(), 2000);
    } catch (error: any) {
      Alert.alert(t('common.error'), error.response?.data?.error || t('booking.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => step > 1 && step < 4 ? setStep(step - 1) : navigation.goBack()}>
          <Text style={[styles.backText, { color: theme.accent }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>{t('booking.title')}</Text>
        <Text style={[styles.shopName, { color: theme.textSecondary }]}>{shop.name}</Text>
      </View>

      {step < 4 && (
        <View style={styles.progressRow}>
          {[1, 2, 3].map((s) => (
            <View key={s} style={[
              styles.progressDot,
              { backgroundColor: s <= step ? theme.accent : theme.surfaceSecondary }
            ]} />
          ))}
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scroll}>
        {step === 1 && (
          <View>
            <Text style={[styles.stepTitle, { color: theme.text }]}>{t('booking.chooseService')}</Text>
            {shop.services?.map((service: any) => (
              <TouchableOpacity
                key={service.id}
                style={[
                  styles.serviceCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  selectedService?.id === service.id && { borderColor: theme.accent, backgroundColor: theme.accentLight },
                ]}
                onPress={() => selectService(service)}
              >
                <View>
                  <Text style={[styles.serviceName, { color: theme.text }]}>{service.name}</Text>
                  <Text style={[styles.serviceDuration, { color: theme.textSecondary }]}>⏱ {t('common.mins', { count: service.durationMinutes })}</Text>
                </View>
                <Text style={[styles.servicePrice, { color: theme.accent }]}>GHS {service.price}</Text>
              </TouchableOpacity>
            ))}

            {team.length > 0 && (
              <>
                <Text style={[styles.stepTitle, { color: theme.text, marginTop: 20 }]}>{t('booking.chooseStylist')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.staffRow}>
                  {[null, ...team].map((member: any) => {
                    const chosen = (member?.id ?? null) === (selectedStaff?.id ?? null);
                    return (
                      <TouchableOpacity
                        key={member?.id ?? 'any'}
                        style={[
                          styles.staffCard,
                          { backgroundColor: theme.surface, borderColor: theme.border },
                          chosen && { borderColor: theme.accent, backgroundColor: theme.accentLight },
                        ]}
                        onPress={() => selectStaff(member)}
                      >
                        <View style={[styles.staffAvatar, { backgroundColor: chosen ? theme.accent : theme.surfaceSecondary }]}>
                          {member ? (
                            <Text style={[styles.staffAvatarText, { color: chosen ? '#FFFFFF' : theme.text }]}>
                              {member.name.charAt(0).toUpperCase()}
                            </Text>
                          ) : (
                            <Ionicons name="people-outline" size={20} color={chosen ? '#FFFFFF' : theme.text} />
                          )}
                        </View>
                        <Text style={[styles.staffName, { color: theme.text }]} numberOfLines={1}>
                          {member ? member.name : t('booking.anyStylist')}
                        </Text>
                        <Text style={[styles.staffSub, { color: theme.textSecondary }]} numberOfLines={1}>
                          {member ? (member.specialty || ' ') : t('booking.anyStylistSub')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}

            <TouchableOpacity
              style={[styles.nextBtn, { backgroundColor: selectedService ? theme.accent : theme.surfaceSecondary }]}
              onPress={() => selectedService && setStep(2)}
              disabled={!selectedService}
            >
              <Text style={[styles.nextBtnText, { color: selectedService ? '#FFFFFF' : theme.textTertiary }]}>{t('common.next')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={[styles.stepTitle, { color: theme.text }]}>{t('booking.chooseDateTime')}</Text>
            <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>{t('booking.date')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.datesRow}>
              {getNext7Days().map((day) => (
                <TouchableOpacity
                  key={day.value}
                  style={[
                    styles.dateChip,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    day.closed && { opacity: 0.4 },
                    selectedDate === day.value && { backgroundColor: theme.accent, borderColor: theme.accent },
                  ]}
                  onPress={() => selectDate(day)}
                  disabled={day.closed}
                >
                  <Text style={[
                    styles.dateChipText,
                    { color: selectedDate === day.value ? '#FFFFFF' : theme.textSecondary }
                  ]}>
                    {day.label}
                  </Text>
                  <Text style={[
                    styles.dateChipHours,
                    { color: selectedDate === day.value ? '#FFFFFF' : day.closed ? '#f44336' : theme.textTertiary }
                  ]}>
                    {day.hours}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>{t('booking.availableTimes')}</Text>
            {!selectedDate ? (
              <Text style={[styles.slotsHint, { color: theme.textTertiary }]}>
                {t('booking.pickDate')}
              </Text>
            ) : slotsLoading ? (
              <Skeleton kind="times" />
            ) : slots.length === 0 ? (
              <Text style={[styles.slotsHint, { color: theme.textTertiary }]}>
                {t('booking.noTimes')}
              </Text>
            ) : (
              <View style={styles.timesGrid}>
                {slots.map((time) => (
                  <TouchableOpacity
                    key={time}
                    style={[
                      styles.timeChip,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                      selectedTime === time && { backgroundColor: theme.accent, borderColor: theme.accent },
                    ]}
                    onPress={() => setSelectedTime(time)}
                  >
                    <Text style={[
                      styles.timeChipText,
                      { color: selectedTime === time ? '#FFFFFF' : theme.textSecondary }
                    ]}>
                      {time}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={[styles.nextBtn, { backgroundColor: (!selectedDate || !selectedTime) ? theme.surfaceSecondary : theme.accent }]}
              onPress={() => selectedDate && selectedTime && setStep(3)}
              disabled={!selectedDate || !selectedTime}
            >
              <Text style={[styles.nextBtnText, { color: (!selectedDate || !selectedTime) ? theme.textTertiary : '#FFFFFF' }]}>
                {t('common.next')}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 3 && (
          <View>
            <Text style={[styles.stepTitle, { color: theme.text }]}>{t('booking.confirmTitle')}</Text>
            <View style={[styles.confirmCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.confirmShop, { color: theme.accent }]}>{shop.name}</Text>
              {[
                { label: t('booking.service'), value: selectedService?.name },
                ...(team.length > 0
                  ? [{ label: t('booking.stylist'), value: selectedStaff ? selectedStaff.name : t('booking.anyStylist') }]
                  : []),
                { label: t('booking.duration'), value: t('common.mins', { count: selectedService?.durationMinutes }) },
                {
                  label: t('booking.price'),
                  value: rewardPercent
                    ? `GHS ${priceAfterReward(selectedService?.price).toFixed(2)} (${t('loyalty.percentOff', { percent: rewardPercent })})`
                    : 'GHS ' + selectedService?.price,
                },
                { label: t('booking.date'), value: selectedDate },
                { label: t('booking.time'), value: selectedTime },
              ].map((row) => (
                <View key={row.label} style={[styles.confirmRow, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.confirmLabel, { color: theme.textSecondary }]}>{row.label}</Text>
                  <Text style={[styles.confirmValue, { color: theme.text }]}>{row.value}</Text>
                </View>
              ))}
            </View>
            {rewardPercent ? (
              <View style={[styles.pendingNotice, { backgroundColor: theme.accentLight, borderColor: theme.accent }]}>
                <Text style={[styles.pendingNoticeTitle, { color: theme.accent }]}>{t('loyalty.rewardTitle')}</Text>
                <Text style={[styles.pendingNoticeText, { color: theme.textSecondary }]}>
                  {t('loyalty.rewardText', { percent: rewardPercent })}
                </Text>
              </View>
            ) : null}
            <View style={[styles.pendingNotice, { backgroundColor: theme.accentLight, borderColor: theme.border }]}>
              <Text style={[styles.pendingNoticeTitle, { color: theme.accent }]}>{t('booking.howTitle')}</Text>
              <Text style={[styles.pendingNoticeText, { color: theme.textSecondary }]}>
                {t('booking.howText')}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: theme.accent }]}
              onPress={confirmBooking}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#FFFFFF" /> :
                <Text style={styles.confirmBtnText}>{t('booking.confirmBtn')}</Text>}
            </TouchableOpacity>
          </View>
        )}

        {step === 4 && booking && (
          <View style={styles.successContainer}>
            <Ionicons name="checkmark-circle" size={72} color={theme.accent} style={{ marginBottom: 16 }} />
            <Text style={[styles.successTitle, { color: theme.text }]}>{t('booking.success')}</Text>
            <Text style={[styles.successSubtitle, { color: theme.textSecondary }]}>
              {booking.serviceName} · {booking.bookingDate} · {booking.bookingTime}
              {booking.staffName ? ' · ' + t('booking.withStylist', { name: booking.staffName }) : ''}
            </Text>
            <Text style={[styles.successNote, { color: theme.textTertiary }]}>
              {t('booking.trackIt')}
            </Text>
          </View>
        )}
      </ScrollView>
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { padding: 20, paddingTop: 16 },
  backText: { fontSize: 24, marginBottom: 8 },
  headerTitle: { fontSize: 22, fontFamily: FONTS.heading },
  shopName: { fontSize: 14, marginTop: 4 },
  progressRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 16 },
  progressDot: { width: 32, height: 4, borderRadius: 2 },
  scroll: { padding: 20 },
  stepTitle: { fontSize: 20, fontFamily: FONTS.heading, marginBottom: 20 },
  serviceCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderRadius: 12, padding: 16, marginBottom: 8, borderWidth: 1,
  },
  serviceName: { fontSize: 15, fontWeight: '600' },
  serviceDuration: { fontSize: 13, marginTop: 4 },
  servicePrice: { fontSize: 16, fontWeight: '700' },
  sectionLabel: { fontSize: 13, marginBottom: 12, marginTop: 8 },
  datesRow: { marginBottom: 20 },
  dateChip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12,
    borderWidth: 1, marginRight: 8, alignItems: 'center',
  },
  dateChipText: { fontSize: 13, fontWeight: '600' },
  dateChipHours: { fontSize: 11, marginTop: 2 },
  timesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  timeChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  timeChipText: { fontSize: 13 },
  slotsHint: { fontSize: 14, textAlign: 'center', paddingVertical: 24 },
  nextBtn: { borderRadius: 12, padding: 18, alignItems: 'center', marginTop: 8 },
  nextBtnText: { fontSize: 16, fontWeight: '700' },
  confirmCard: { borderRadius: 16, padding: 20, borderWidth: 1, marginBottom: 16 },
  confirmShop: { fontSize: 18, fontWeight: '800', marginBottom: 16 },
  confirmRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1 },
  confirmLabel: { fontSize: 14 },
  confirmValue: { fontSize: 14, fontWeight: '600' },
  pendingNotice: { borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1 },
  pendingNoticeTitle: { fontSize: 14, fontWeight: '700', marginBottom: 8 },
  pendingNoticeText: { fontSize: 13, lineHeight: 22 },
  confirmBtn: { borderRadius: 12, padding: 18, alignItems: 'center' },
  confirmBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  successContainer: { alignItems: 'center', paddingTop: 60 },
  successEmoji: { fontSize: 64, marginBottom: 16 },
  successTitle: { fontSize: 28, fontFamily: FONTS.heading, marginBottom: 8 },
  successSubtitle: { fontSize: 16, marginBottom: 12, textAlign: 'center' },
  successNote: { fontSize: 13 },
  staffRow: { gap: 10, paddingBottom: 4 },
  staffCard: { width: 108, borderRadius: 14, borderWidth: 1, padding: 12, alignItems: 'center' },
  staffAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  staffAvatarText: { fontSize: 18, fontWeight: '800' },
  staffName: { fontSize: 13, fontWeight: '700' },
  staffSub: { fontSize: 11, marginTop: 2 },
});
