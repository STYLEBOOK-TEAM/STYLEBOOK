import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { usePhotoPicker } from './PhotoPicker';
import { Ionicons } from '@expo/vector-icons';
import { reviewsAPI } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { createStyles } from '../theme/responsive';

/**
 * "Add a photo of your look" for a review. The photo is uploaded as soon as it's picked,
 * and the parent gets its server URL through onChange (null when removed), ready to send
 * as imageUrl with the review.
 */
export default function ReviewPhotoPicker({
  imageUrl,
  onChange,
}: {
  imageUrl: string | null;
  onChange: (url: string | null) => void;
}) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Pick and crop, confirm in a preview, then upload. Nothing is uploaded until "Use this photo".
  const photoPicker = usePhotoPicker({
    aspect: [1, 1],
    quality: 0.7,
    title: t('review.photoConfirmTitle'),
    help: t('review.photoConfirmHelp'),
    onConfirm: async (uri) => {
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('file', { uri, type: 'image/jpeg', name: 'review.jpg' } as any);
        const response = await reviewsAPI.uploadImage(formData);
        setLocalUri(uri);
        onChange(String(response.data));
      } catch (error: any) {
        Alert.alert(t('common.error'), error.response?.data?.error || t('review.photoFailed'));
        throw error;
      } finally {
        setUploading(false);
      }
    },
  });
  const pick = photoPicker.pick;

  const remove = () => {
    setLocalUri(null);
    onChange(null);
  };

  const preview = localUri || imageUrl;

  if (!preview) {
    return (
      <>
        <TouchableOpacity style={[styles.addBtn, { borderColor: theme.border }]} onPress={pick}>
          <Ionicons name="camera-outline" size={18} color={theme.accent} />
          <Text style={[styles.addText, { color: theme.accent }]}>{t('review.addPhoto')}</Text>
        </TouchableOpacity>
        {photoPicker.modal}
      </>
    );
  }

  return (
    <View style={styles.previewRow}>
      <View>
        <Image source={{ uri: preview }} style={[styles.preview, { backgroundColor: theme.surfaceSecondary }]} />
        {uploading && (
          <View style={styles.uploading}>
            <ActivityIndicator color="#fff" />
          </View>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.previewText, { color: theme.textSecondary }]}>
          {uploading ? t('review.uploading') : t('review.photoAdded')}
        </Text>
        {!uploading && (
          <View style={styles.previewActions}>
            <TouchableOpacity onPress={pick}>
              <Text style={[styles.link, { color: theme.accent }]}>{t('review.changePhoto')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={remove}>
              <Text style={[styles.link, { color: '#f44336' }]}>{t('review.removePhoto')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
      {photoPicker.modal}
    </View>
  );
}

const styles = createStyles({
  addBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderStyle: 'dashed', borderRadius: 10, padding: 12, marginBottom: 12,
  },
  addText: { fontSize: 14, fontWeight: '700' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  preview: { width: 72, height: 72, borderRadius: 10 },
  uploading: {
    ...StyleSheet.absoluteFillObject, borderRadius: 10,
    backgroundColor: '#00000088', alignItems: 'center', justifyContent: 'center',
  },
  previewText: { fontSize: 13 },
  previewActions: { flexDirection: 'row', gap: 16, marginTop: 6 },
  link: { fontSize: 13, fontWeight: '700' },
});
