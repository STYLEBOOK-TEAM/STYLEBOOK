import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Linking } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import ThemedScreen from '../../components/ThemedScreen';
import { PHOTO_CREDITS } from '../../legal/photoCredits';
import { FONTS } from '../../theme/fonts';
import { createStyles } from '../../theme/responsive';

/**
 * Who took the demo shop photos, and under which licence. The Creative Commons licences
 * ask for the author and licence to be named where the photo is used.
 */
export default function PhotoCreditsScreen({ navigation }: any) {
  const { theme } = useTheme();

  return (
    <ThemedScreen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button">
          <Text style={[styles.backText, { color: theme.accent }]}>← Back</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Photo credits</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.intro, { color: theme.textSecondary }]}>
          The demo shop photos come from Wikimedia Commons and are used under the Creative Commons
          licences below. The demo shops, owners and reviews are made up: the people and places in
          the photos have no connection to them. Tap a photo's name to see the original.
        </Text>
        {PHOTO_CREDITS.map((group) => (
          <View key={group.shop} style={[styles.card, { backgroundColor: theme.surface }]}>
            <Text style={[styles.shop, { color: theme.text }]}>{group.shop}</Text>
            {group.photos.map((photo) => (
              <View key={photo.url} style={styles.photo}>
                <Text
                  style={[styles.photoTitle, { color: theme.accent }]}
                  onPress={() => Linking.openURL(photo.url)}
                  accessibilityRole="link"
                >
                  {photo.title}
                </Text>
                <Text style={[styles.photoBy, { color: theme.textSecondary }]}>
                  {photo.author} ·{' '}
                  <Text style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(photo.licenceUrl)}>
                    {photo.licence}
                  </Text>
                </Text>
              </View>
            ))}
          </View>
        ))}
        <Text style={[styles.intro, { color: theme.textSecondary }]}>
          The demo shop logos were made for StyleBook. The map of Ghana in the opening animation is
          drawn from Natural Earth data, which is in the public domain.
        </Text>
      </ScrollView>
    </ThemedScreen>
  );
}

const styles = createStyles({
  header: { padding: 20, paddingTop: 16, paddingBottom: 8 },
  backText: { fontSize: 16, marginBottom: 12 },
  title: { fontSize: 28, fontFamily: FONTS.heading },
  scroll: { padding: 20, paddingTop: 8, paddingBottom: 48 },
  intro: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  card: { borderRadius: 16, padding: 16, marginBottom: 12 },
  shop: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  photo: { paddingVertical: 6 },
  photoTitle: { fontSize: 14, fontWeight: '600' },
  photoBy: { fontSize: 13, marginTop: 2 },
});
