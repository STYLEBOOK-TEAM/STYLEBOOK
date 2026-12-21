import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';

import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';
/**
 * Shops on a map.
 *
 * The map is OpenStreetMap drawn by Leaflet inside a WebView. That needs no Google Maps API
 * key (which would need a Google billing account), works the same in Expo Go and in the APK,
 * and only needs an internet connection, which the app needs anyway.
 *
 * Receives the shops already loaded on the Home screen (route param `shops`), plus the
 * user's position when "Near me" is on (`userLoc`). Tapping a shop's card in a marker popup
 * opens its profile.
 */
type MapShop = {
  id: string;
  name: string;
  category: string;
  city: string;
  latitude: number;
  longitude: number;
  avgRating?: number;
  isOpen?: boolean;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
};

function buildHtml(shops: MapShop[], userLoc: { lat: number; lng: number } | null, accent: string, openLabel: string, closedLabel: string, viewLabel: string) {
  // JSON goes inside a <script>, so "<" is escaped to keep a shop name like "</script>"
  // from ending the script early.
  const data = JSON.stringify({ shops, userLoc, accent, openLabel, closedLabel, viewLabel }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; font-family: -apple-system, Roboto, sans-serif; }
  .pin { width: 34px; height: 34px; border-radius: 17px; background: #fff; border: 3px solid var(--accent);
         display: flex; align-items: center; justify-content: center; overflow: hidden;
         box-shadow: 0 2px 6px rgba(0,0,0,.3); box-sizing: border-box; }
  .pin img { width: 100%; height: 100%; object-fit: cover; }
  .pin span { font-size: 12px; font-weight: 800; color: var(--accent); }
  .me { width: 16px; height: 16px; border-radius: 8px; background: #1E88E5; border: 3px solid #fff;
        box-shadow: 0 0 0 6px rgba(30,136,229,.25); }
  .card { min-width: 170px; }
  .card b { font-size: 15px; display: block; margin-bottom: 2px; }
  .card .meta { color: #666; font-size: 12px; margin-bottom: 8px; }
  .card button { width: 100%; border: 0; border-radius: 8px; padding: 8px; font-weight: 700;
                 color: #fff; background: var(--accent); font-size: 13px; }
  .open { color: #2E7D32; } .closed { color: #999; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  var D = ${data};
  document.documentElement.style.setProperty('--accent', D.accent);
  // The pin shows the shop's logo (or cover photo); without either, its initials.
  function pinFor(s) {
    var el = document.createElement('div'); el.className = 'pin';
    var src = s.logoUrl || s.coverImageUrl;
    if (src) {
      var img = document.createElement('img'); img.src = src; el.appendChild(img);
    } else {
      var words = (s.name || '').replace(/['\u2019]s\\b/gi, '').split(/\\s+/).filter(function (w) {
        return /^[A-Za-z0-9]/.test(w) && ['and', 'of', 'the', 'by'].indexOf(w.toLowerCase()) < 0;
      });
      var t = document.createElement('span');
      t.textContent = words.slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('') || 'S';
      el.appendChild(t);
    }
    return el;
  }
  function send(msg) { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(msg)); }

  var map = L.map('map', { zoomControl: true });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  var bounds = [];
  D.shops.forEach(function (s) {
    var icon = L.divIcon({ className: '', html: pinFor(s), iconSize: [34, 34], iconAnchor: [17, 17] });
    var card = document.createElement('div');
    card.className = 'card';
    var title = document.createElement('b'); title.textContent = s.name; card.appendChild(title);
    var meta = document.createElement('div'); meta.className = 'meta';
    var rating = s.avgRating && s.avgRating > 0 ? ' · ' + s.avgRating.toFixed(1) + ' \u2605' : '';
    meta.textContent = s.city + rating + ' · ';
    var status = document.createElement('span');
    status.className = s.isOpen ? 'open' : 'closed';
    status.textContent = s.isOpen ? D.openLabel : D.closedLabel;
    meta.appendChild(status); card.appendChild(meta);
    var btn = document.createElement('button'); btn.textContent = D.viewLabel;
    btn.onclick = function () { send({ type: 'open', shopId: s.id }); };
    card.appendChild(btn);
    L.marker([s.latitude, s.longitude], { icon: icon }).addTo(map).bindPopup(card);
    bounds.push([s.latitude, s.longitude]);
  });

  if (D.userLoc) {
    L.marker([D.userLoc.lat, D.userLoc.lng], {
      icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [16, 16], iconAnchor: [8, 8] })
    }).addTo(map);
    bounds.push([D.userLoc.lat, D.userLoc.lng]);
  }

  if (bounds.length > 1) {
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  } else if (bounds.length === 1) {
    map.setView(bounds[0], 14);
  } else {
    map.setView([7.95, -1.03], 6); // the whole of Ghana
  }
  send({ type: 'ready' });
</script>
</body>
</html>`;
}

export default function ShopMapScreen({ navigation, route }: any) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const allShops: any[] = route.params?.shops ?? [];
  const userLoc = route.params?.userLoc ?? null;

  // Only real shops with a location can go on the map.
  const shops: MapShop[] = useMemo(
    () => allShops.filter((s) => !s.isSeed && typeof s.latitude === 'number' && typeof s.longitude === 'number'),
    [allShops]
  );

  const html = useMemo(
    () => buildHtml(shops, userLoc, theme.accent, t('map.open'), t('map.closed'), t('map.viewShop')),
    [shops, userLoc, theme.accent, t]
  );

  // If the map script never reports in (no internet, map library blocked), show a message
  // instead of spinning forever.
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setFailed(true), 20000);
    return () => clearTimeout(timer);
  }, [loading]);

  const onMessage = (event: any) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'open' && msg.shopId) {
        navigation.navigate('ShopProfile', { shopId: msg.shopId });
      } else if (msg.type === 'ready') {
        setLoading(false);
      }
    } catch {
      // ignore anything that isn't ours
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: theme.surfaceSecondary }]}>
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]}>{t('map.title')}</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {t('map.count', { count: shops.length })}
          </Text>
        </View>
      </View>

      {shops.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>{t('map.none')}</Text>
        </View>
      ) : failed ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={40} color={theme.textTertiary} />
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>{t('map.failed')}</Text>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <WebView
            originWhitelist={['*']}
            source={{ html }}
            onMessage={onMessage}
            onError={() => setFailed(true)}
            javaScriptEnabled
            domStorageEnabled
            style={{ flex: 1 }}
          />
          {loading && (
            <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: theme.background }]}>
              <ActivityIndicator color={theme.accent} size="large" />
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = createStyles({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  backBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontFamily: FONTS.heading },
  subtitle: { fontSize: 12, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  emptyText: { fontSize: 14, textAlign: 'center' },
});
