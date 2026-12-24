import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  TextInput, Alert, ActivityIndicator, ScrollView, Image,
} from 'react-native';
import { usePhotoPicker } from '../../components/PhotoPicker';
import { postsAPI, shopsAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import Ionicons from '@expo/vector-icons/Ionicons';
import ThemedScreen from '../../components/ThemedScreen';
import FormScroll from '../../components/FormScroll';

import { FONTS } from '../../theme/fonts';
import { createStyles, fs } from '../../theme/responsive';
export default function CreatePostScreen({ navigation }: any) {
  const { user } = useAuth();
  const { theme } = useTheme();
  const [caption, setCaption] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [shopPlan, setShopPlan] = useState<string | null>(null);

  useEffect(() => {
    fetchShopPlan();
  }, []);

  const fetchShopPlan = async () => {
    try {
      const response = await shopsAPI.getMyShop();
      setShopPlan(response.data.plan);
    } catch (error) {
      console.log('Failed to fetch shop plan:', error);
    }
  };

  // Pick and crop, confirm in a preview, then upload. Nothing is uploaded until "Use this photo".
  const photoPicker = usePhotoPicker({
    aspect: [1, 1],
    title: 'Use this photo for your post?',
    help: 'It will show in the StyleBook feed.',
    onConfirm: async (uri) => {
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('file', { uri, type: 'image/jpeg', name: 'post.jpg' } as any);
        const response = await postsAPI.uploadImage(formData);
        setImageUri(uri);
        setImageUrl(response.data);
      } catch (error) {
        Alert.alert('Error', 'The photo could not be uploaded. Check your connection and try again.');
        throw error;
      } finally {
        setUploading(false);
      }
    },
  });
  const pickImage = photoPicker.pick;

  const createPost = async () => {
    if (!imageUrl) {
      Alert.alert('Error', 'Please select an image first');
      return;
    }
    setPosting(true);
    try {
      await postsAPI.create({ caption, imageUrl });
      setCaption('');
      setImageUri('');
      setImageUrl('');
      Alert.alert('Posted!', 'Your post is now live in the feed', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to create post');
    } finally {
      setPosting(false);
    }
  };

  return (
    <ThemedScreen>
      <FormScroll contentContainerStyle={styles.scroll}>
        {navigation?.canGoBack?.() && (
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={{ color: theme.accent, fontSize: fs(16), marginBottom: 8 }}>← Back</Text>
          </TouchableOpacity>
        )}
        <Text style={[styles.title, { color: theme.text }]}>Create Post</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Share your work with the StyleBook community
        </Text>

        {/* Image Picker */}
        <TouchableOpacity
          style={[styles.imagePicker, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={pickImage}
        >
          {uploading ? (
            <ActivityIndicator color={theme.accent} size="large" />
          ) : imageUri ? (
            <View style={styles.imagePreview}>
              <Image source={{ uri: imageUri }} style={styles.chosenImage} />
              <View style={styles.changeBadge}>
                <Text style={styles.changeBadgeText}>Tap to change</Text>
              </View>
            </View>
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="camera-outline" size={56} color={theme.textTertiary} style={{ marginBottom: 12 }} />
              <Text style={[styles.imagePlaceholderText, { color: theme.text }]}>
                Tap to select photo
              </Text>
              <Text style={[styles.imagePlaceholderSub, { color: theme.textTertiary }]}>
                Square images work best
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Caption */}
        <Text style={[styles.label, { color: theme.textSecondary }]}>Caption</Text>
        <TextInput
          style={[styles.captionInput, {
            backgroundColor: theme.surface,
            color: theme.text,
            borderColor: theme.border,
          }]}
          placeholder="Write a caption for your post..."
          placeholderTextColor={theme.textTertiary}
          value={caption}
          onChangeText={setCaption}
          multiline
          numberOfLines={4}
          maxLength={2000}
        />
        <Text style={[styles.charCount, { color: theme.textTertiary }]}>
          {caption.length}/2000
        </Text>

        {/* Plan Notice - only shown for Free plan shops */}
        {shopPlan === 'FREE' && (
          <View style={[styles.planNotice, {
            backgroundColor: theme.accentLight,
            borderColor: theme.border,
          }]}>
            <Text style={[styles.planNoticeText, { color: theme.accent }]}>
              Free plan: 5 posts maximum. Upgrade to Pro for unlimited posts.
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.postBtn, {
            backgroundColor: (!imageUrl || posting) ? theme.surfaceSecondary : theme.accent,
          }]}
          onPress={createPost}
          disabled={!imageUrl || posting}
        >
          {posting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={[styles.postBtnText, {
              color: (!imageUrl || posting) ? theme.textTertiary : '#FFFFFF',
            }]}>
              Share Post
            </Text>
          )}
        </TouchableOpacity>
      </FormScroll>
      {photoPicker.modal}
    </ThemedScreen>
  );
}

const styles = createStyles({
  scroll: { padding: 20 },
  title: { fontSize: 28, fontFamily: FONTS.heading, marginBottom: 4 },
  subtitle: { fontSize: 14, marginBottom: 24 },
  imagePicker: {
    width: '100%', aspectRatio: 1, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderStyle: 'dashed', marginBottom: 20,
  },
  imagePreview: { ...StyleSheet.absoluteFillObject, borderRadius: 14, overflow: 'hidden' },
  chosenImage: { width: '100%', height: '100%' },
  changeBadge: {
    position: 'absolute', bottom: 12, alignSelf: 'center',
    backgroundColor: '#000000aa', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6,
  },
  changeBadgeText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  imagePreviewText: { fontSize: 16, fontWeight: '700' },
  changeText: { fontSize: 13, marginTop: 4 },
  imagePlaceholder: { alignItems: 'center' },
  imagePlaceholderText: { fontSize: 16, fontWeight: '600' },
  imagePlaceholderSub: { fontSize: 13, marginTop: 4 },
  label: { fontSize: 13, marginBottom: 8 },
  captionInput: {
    borderRadius: 12, padding: 14, fontSize: 15,
    borderWidth: 1, minHeight: 100, textAlignVertical: 'top',
  },
  charCount: { fontSize: 12, textAlign: 'right', marginTop: 4, marginBottom: 16 },
  planNotice: { borderRadius: 12, padding: 14, marginBottom: 20, borderWidth: 1 },
  planNoticeText: { fontSize: 13 },
  postBtn: { borderRadius: 12, padding: 18, alignItems: 'center' },
  postBtnText: { fontSize: 16, fontWeight: '700' },
});
