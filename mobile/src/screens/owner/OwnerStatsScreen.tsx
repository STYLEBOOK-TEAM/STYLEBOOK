import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, RefreshControl,
} from 'react-native';
import { bookingsAPI } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLanguage } from '../../context/LanguageContext';
import ThemedScreen from '../../components/ThemedScreen';

import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';
/**
 * Owner: Business Insights.
 *
 * Everything is worked out on the phone from the shop's bookings (the same list the
 * Bookings tab loads), so no new server code is needed. Money counts bookings marked paid,
 * using the amount actually collected; activity counts every booking that wasn't cancelled.
 */
type Range = 7 | 30;

const DAY_KEYS = ['day.sun', 'day.mon', 'day.tue', 'day.wed', 'day.thu', 'day.fri', 'day.sat'] as const;

/** "2026-12-05" -> local Date at midnight, without the UTC shift new Date(string) applies. */
function parseDay(value: string): Date | null {
  const [y, m, d] = String(value || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function money(value: number) {
  return 'GHS ' + value.toFixed(value % 1 === 0 ? 0 : 2);
}

export default function OwnerStatsScreen({ navigation }: any) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [range, setRange] = useState<Range>(30);

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const res = await bookingsAPI.getShopAll();
      setBookings(Array.isArray(res.data) ? res.data : []);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const from = new Date(today);
    from.setDate(from.getDate() - (range - 1));

    const inRange = bookings.filter((b) => {
      const day = parseDay(b.bookingDate);
      return day && day >= from && day <= today;
    });
    const active = inRange.filter((b) => b.status !== 'CANCELLED');
    const paid = inRange.filter((b) => b.paymentStatus === 'PAID');
    const cancelled = inRange.length - active.length;

    const amountOf = (b: any) => Number(b.amountPaid ?? b.servicePrice ?? 0);
    const revenue = paid.reduce((sum, b) => sum + amountOf(b), 0);

    // Earnings per day, oldest first.
    const daily: { label: string; value: number }[] = [];
    for (let i = 0; i < range; i++) {
      const day = new Date(from);
      day.setDate(from.getDate() + i);
      const total = paid
        .filter((b) => parseDay(b.bookingDate)?.getTime() === day.getTime())
        .reduce((sum, b) => sum + amountOf(b), 0);
      daily.push({ label: String(day.getDate()), value: total });
    }

    // Bookings per weekday, Monday first.
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    active.forEach((b) => {
      const day = parseDay(b.bookingDate);
      if (day) weekdayCounts[day.getDay()]++;
    });
    const weekdays = [1, 2, 3, 4, 5, 6, 0].map((i) => ({ key: DAY_KEYS[i], value: weekdayCounts[i] }));

    // Bookings per hour of the day.
    const hourCounts: Record<number, number> = {};
    active.forEach((b) => {
      const hour = Number(String(b.bookingTime || '').split(':')[0]);
      if (!Number.isNaN(hour)) hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });
    const hours = Object.keys(hourCounts).map(Number).sort((a, b) => a - b)
      .map((h) => ({ hour: h, value: hourCounts[h] }));

    // Services and stylists, by number of bookings.
    const tally = (keyOf: (b: any) => string | undefined) => {
      const map: Record<string, { name: string; count: number; revenue: number }> = {};
      active.forEach((b) => {
        const name = keyOf(b);
        if (!name) return;
        map[name] = map[name] || { name, count: 0, revenue: 0 };
        map[name].count++;
        if (b.paymentStatus === 'PAID') map[name].revenue += amountOf(b);
      });
      return Object.values(map).sort((a, b) => b.count - a.count);
    };

    // Returning customers: booked more than once in the period.
    const perCustomer: Record<string, number> = {};
    active.forEach((b) => { if (b.customerId) perCustomer[b.customerId] = (perCustomer[b.customerId] || 0) + 1; });
    const customers = Object.keys(perCustomer).length;
    const returning = Object.values(perCustomer).filter((n) => n > 1).length;

    return {
      total: inRange.length,
      completed: active.length,
      revenue,
      average: paid.length ? revenue / paid.length : 0,
      cancelRate: inRange.length ? Math.round((cancelled / inRange.length) * 100) : 0,
      returningRate: customers ? Math.round((returning / customers) * 100) : 0,
      daily,
      weekdays,
      hours,
      services: tally((b) => b.serviceName).slice(0, 5),
      stylists: tally((b) => b.staffName),
    };
  }, [bookings, range]);

  const busiestDay = stats.weekdays.reduce((best, d) => (d.value > best.value ? d : best), stats.weekdays[0]);
  const busiestHour = stats.hours.reduce((best, h) => (h.value > best.value ? h : best), stats.hours[0] ?? { hour: 0, value: 0 });
  const fmtHour = (h: number) => `${h % 12 || 12}${h >= 12 ? 'pm' : 'am'}`;

  const maxDaily = Math.max(1, ...stats.daily.map((d) => d.value));
  const maxWeekday = Math.max(1, ...stats.weekdays.map((d) => d.value));
  const maxHour = Math.max(1, ...stats.hours.map((h) => h.value));
  const maxService = Math.max(1, ...stats.services.map((s) => s.count));
  const maxStylist = Math.max(1, ...stats.stylists.map((s) => s.count));

  if (loading) {
    return (
      <ThemedScreen>
        <ActivityIndicator color={theme.accent} size="large" style={{ marginTop: 80 }} />
      </ThemedScreen>
    );
  }

  const Card = ({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) => (
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <Text style={[styles.cardTitle, { color: theme.text }]}>{title}</Text>
      {subtitle ? <Text style={[styles.cardSub, { color: theme.textSecondary }]}>{subtitle}</Text> : null}
      <View style={{ marginTop: 12 }}>{children}</View>
    </View>
  );

  const HBar = ({ label, value, max, right }: { label: string; value: number; max: number; right: string }) => (
    <View style={styles.hRow}>
      <Text style={[styles.hLabel, { color: theme.text }]} numberOfLines={1}>{label}</Text>
      <View style={[styles.hTrack, { backgroundColor: theme.surfaceSecondary }]}>
        <View style={[styles.hFill, { width: `${Math.max(4, (value / max) * 100)}%`, backgroundColor: theme.accent }]} />
      </View>
      <Text style={[styles.hValue, { color: theme.textSecondary }]}>{right}</Text>
    </View>
  );

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.backText, { color: theme.accent }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>{t('stats.title')}</Text>
        <View style={[styles.rangeToggle, { backgroundColor: theme.surfaceSecondary }]}>
          {([7, 30] as Range[]).map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.rangeBtn, range === r && { backgroundColor: theme.accent }]}
              onPress={() => setRange(r)}
            >
              <Text style={[styles.rangeText, { color: range === r ? '#FFFFFF' : theme.textSecondary }]}>
                {t('stats.lastDays', { count: r })}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={theme.accent} />}
      >
        {/* Headline numbers */}
        <View style={styles.tiles}>
          {[
            { label: t('stats.revenue'), value: money(stats.revenue) },
            { label: t('stats.bookings'), value: String(stats.completed) },
            { label: t('stats.average'), value: money(stats.average) },
            { label: t('stats.returning'), value: stats.returningRate + '%' },
          ].map((tile) => (
            <View key={tile.label} style={[styles.tile, { backgroundColor: theme.surface }]}>
              <Text style={[styles.tileValue, { color: theme.accent }]}>{tile.value}</Text>
              <Text style={[styles.tileLabel, { color: theme.textSecondary }]}>{tile.label}</Text>
            </View>
          ))}
        </View>

        {stats.total === 0 ? (
          <View style={[styles.card, { backgroundColor: theme.surface, alignItems: 'center' }]}>
            <Ionicons name="stats-chart-outline" size={36} color={theme.textTertiary} style={{ marginBottom: 8 }} />
            <Text style={[styles.cardSub, { color: theme.textSecondary, textAlign: 'center' }]}>{t('stats.empty')}</Text>
          </View>
        ) : (
          <>
            {/* Earnings per day */}
            <Card title={t('stats.earningsTitle')} subtitle={t('stats.earningsSub')}>
              <View style={styles.columns}>
                {stats.daily.map((d, i) => (
                  <View key={i} style={styles.column}>
                    <View style={styles.columnTrack}>
                      <View style={[styles.columnFill, {
                        height: `${(d.value / maxDaily) * 100}%`,
                        backgroundColor: d.value > 0 ? theme.accent : 'transparent',
                      }]} />
                    </View>
                    {(range === 7 || i % 5 === 0 || i === stats.daily.length - 1) ? (
                      <Text style={[styles.columnLabel, { color: theme.textTertiary }]}>{d.label}</Text>
                    ) : <Text style={styles.columnLabel}> </Text>}
                  </View>
                ))}
              </View>
              <Text style={[styles.chartNote, { color: theme.textTertiary }]}>
                {t('stats.bestDay', { amount: money(Math.max(0, ...stats.daily.map((d) => d.value))) })}
              </Text>
            </Card>

            {/* Busiest days */}
            <Card
              title={t('stats.busiestDaysTitle')}
              subtitle={busiestDay && busiestDay.value > 0 ? t('stats.busiestDayIs', { day: t(busiestDay.key) }) : undefined}
            >
              {stats.weekdays.map((d) => (
                <HBar key={d.key} label={t(d.key)} value={d.value} max={maxWeekday} right={String(d.value)} />
              ))}
            </Card>

            {/* Busiest hours */}
            {stats.hours.length > 0 && (
              <Card
                title={t('stats.busiestHoursTitle')}
                subtitle={t('stats.busiestHourIs', { hour: fmtHour(busiestHour.hour) })}
              >
                <View style={styles.columns}>
                  {stats.hours.map((h) => (
                    <View key={h.hour} style={styles.column}>
                      <View style={styles.columnTrack}>
                        <View style={[styles.columnFill, { height: `${(h.value / maxHour) * 100}%`, backgroundColor: theme.accent }]} />
                      </View>
                      <Text style={[styles.columnLabel, { color: theme.textTertiary }]}>{fmtHour(h.hour)}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            )}

            {/* Top services */}
            {stats.services.length > 0 && (
              <Card title={t('stats.topServicesTitle')} subtitle={t('stats.topServicesSub')}>
                {stats.services.map((s) => (
                  <HBar key={s.name} label={s.name} value={s.count} max={maxService} right={`${s.count} · ${money(s.revenue)}`} />
                ))}
              </Card>
            )}

            {/* Stylists */}
            {stats.stylists.length > 0 && (
              <Card title={t('stats.stylistsTitle')} subtitle={t('stats.stylistsSub')}>
                {stats.stylists.map((s) => (
                  <HBar key={s.name} label={s.name} value={s.count} max={maxStylist} right={`${s.count} · ${money(s.revenue)}`} />
                ))}
              </Card>
            )}

            <Text style={[styles.footnote, { color: theme.textTertiary }]}>
              {t('stats.footnote', { rate: stats.cancelRate })}
            </Text>
          </>
        )}
      </ScrollView>
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { padding: 20, paddingTop: 16, paddingBottom: 8 },
  backText: { fontSize: 24, marginBottom: 8 },
  title: { fontSize: 22, fontFamily: FONTS.heading, marginBottom: 12 },
  rangeToggle: { flexDirection: 'row', borderRadius: 10, padding: 3, alignSelf: 'flex-start' },
  rangeBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  rangeText: { fontSize: 13, fontWeight: '700' },
  scroll: { padding: 20, paddingTop: 8, paddingBottom: 40 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  tile: { width: '48%', flexGrow: 1, borderRadius: 14, padding: 14 },
  tileValue: { fontSize: 20, fontWeight: '900' },
  tileLabel: { fontSize: 12, marginTop: 4 },
  card: { borderRadius: 16, padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  cardSub: { fontSize: 13, marginTop: 2 },
  columns: { flexDirection: 'row', alignItems: 'flex-end', height: 130, gap: 2 },
  column: { flex: 1, alignItems: 'center', height: '100%' },
  columnTrack: { flex: 1, width: '80%', justifyContent: 'flex-end' },
  columnFill: { width: '100%', borderTopLeftRadius: 3, borderTopRightRadius: 3, minHeight: 0 },
  columnLabel: { fontSize: 9, marginTop: 4, height: 12 },
  chartNote: { fontSize: 11, marginTop: 8 },
  hRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  hLabel: { width: 96, fontSize: 13 },
  hTrack: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden' },
  hFill: { height: '100%', borderRadius: 6 },
  hValue: { minWidth: 74, fontSize: 12, textAlign: 'right' },
  footnote: { fontSize: 12, lineHeight: 18, marginTop: 4 },
});
