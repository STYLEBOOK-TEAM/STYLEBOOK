import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Where the backend lives. The APK gets EXPO_PUBLIC_API_URL from eas.json (the Render demo);
// start-demo.bat writes it to mobile/.env.local with this computer's WiFi address. Without it the
// app uses the Render demo. Expo bakes the value in when the app is bundled, so restart Expo with
// `npx expo start --clear` after changing it.
const DEFAULT_API_URL = 'https://stylebook-demo.onrender.com/api';
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');

if (__DEV__) {
  console.log('[api] Using backend:', API_BASE_URL);
}

const api = axios.create({
  baseURL: API_BASE_URL,
  // 10s was too tight. A container that has been idle takes a few seconds to answer its
  // first request, and image uploads over mobile data are slower still — both were
  // timing out and surfacing as "Failed to save" on a request that would have succeeded.
  timeout: 25000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // No error.response means the request never reached the server or never came back:
    // a timeout, no signal, or the backend being unreachable. Screens all read
    // error.response.data.error, so fill that in centrally rather than leaving each one
    // to show its own vague fallback — "Failed to save" gave no hint it was the network.
    // The server answers 401/403 when it doesn't accept the saved sign-in at all: the token
    // ran out, or the demo database was reset so the account no longer exists. Business-rule
    // refusals come back as 400, so this message never hides a real error.
    const status = error.response?.status;
    if ((status === 401 || status === 403) && error.config?.headers?.Authorization) {
      error.response.data = {
        ...(typeof error.response.data === 'object' ? error.response.data : {}),
        error: 'Your session has ended. Please sign out and sign in again.',
      };
    }

    if (!error.response) {
      error.response = {
        status: 0,
        data: {
          error: error.code === 'ECONNABORTED'
            ? 'The server is taking a while. If the app has not been used for a while it can need up to a minute to wake up, so please try again shortly.'
            : 'Could not reach the server. Check your connection and try again.',
        },
      };
    }
    return Promise.reject(error);
  }
);

/**
 * Sends one request with a long timeout as soon as the app opens. The free demo server
 * sleeps after 15 quiet minutes and needs about a minute to wake; starting that now means
 * it is usually awake by the time someone has typed their email and password.
 */
export async function wakeServer(): Promise<void> {
  try {
    await api.get('/shops', { timeout: 120000 });
  } catch {
    // Best effort only; the screens show their own errors if the server stays down.
  }
}

/** Deleting your own account (Settings > Delete my account). */
export const accountAPI = {
  deleteAccount: (password: string) => api.delete('/account', { data: { password } }),
};

export const authAPI = {
  registerCustomer: (data: any) => api.post('/auth/register/customer', data),
  registerOwner: (data: any) => api.post('/auth/register/owner', data),
  login: (data: any) => api.post('/auth/login', data),
  verifyOtp: (data: any) => api.post('/auth/verify-otp', data),
  resendOtp: (data: any) => api.post('/auth/resend-otp', data),
  forgotPassword: (data: any) => api.post('/auth/forgot-password', data),
  resetPassword: (data: any) => api.post('/auth/reset-password', data),
};

export const shopsAPI = {
  getAll: (query?: string, category?: string) => api.get('/shops', { params: { query, category } }),
  getNearby: (lat: number, lng: number) => api.get('/shops/nearby', { params: { lat, lng } }),
  getById: (id: string) => api.get(`/shops/${id}`),
  getMyShop: () => api.get('/shops/my-shop'),
  update: (data: any) => api.put('/shops/my-shop', data),
  uploadCover: (formData: FormData) => api.post('/shops/my-shop/cover-photo', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  uploadLogo: (formData: FormData) => api.post('/shops/my-shop/logo', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  addGalleryPhoto: (formData: FormData) => api.post('/shops/my-shop/gallery', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteGalleryPhoto: (photoId: string) => api.delete(`/shops/my-shop/gallery/${photoId}`),
  addService: (data: any) => api.post('/shops/my-shop/services', data),
  updateService: (serviceId: string, data: any) => api.put(`/shops/my-shop/services/${serviceId}`, data),
  removeService: (serviceId: string) => api.delete(`/shops/my-shop/services/${serviceId}`),
  updatePlan: (data: any) => api.put('/shops/my-shop/plan', data),
  toggleFavourite: (shopId: string) => api.post(`/shops/${shopId}/favourite`),
  getFavourites: () => api.get('/shops/favourites'),
};

export const bookingsAPI = {
  create: (data: any) => api.post('/bookings', data),
  // staffId is optional: left out, the times shown are those when any stylist is free.
  getSlots: (shopId: string, date: string, serviceId: string, staffId?: string) =>
    api.get(`/bookings/shop/${shopId}/slots`, { params: { date, serviceId, staffId } }),
  getUpcoming: () => api.get('/bookings/upcoming'),
  getPast: () => api.get('/bookings/past'),
  getShopUpcoming: () => api.get('/bookings/shop/upcoming'),
  getShopAll: () => api.get('/bookings/shop/all'),
  confirm: (id: string) => api.put(`/bookings/${id}/confirm`),
  cancel: (id: string) => api.put(`/bookings/${id}/cancel`),
  reschedule: (id: string, data: any) => api.put(`/bookings/${id}/reschedule`, data),
  // Owner records payment taken at the shop; omit fields to use listed price + cash
  recordPayment: (id: string, data?: { method?: string; amount?: number }) =>
    api.put(`/bookings/${id}/payment`, data ?? {}),
  deleteCancelled: (id: string) => api.delete(`/bookings/${id}`),
  deleteAllCancelled: () => api.delete('/bookings/shop/cancelled'),
};

export const reviewsAPI = {
  create: (data: any) => api.post('/reviews', data),
  getByShop: (shopId: string) => api.get(`/reviews/shop/${shopId}`),
  getBreakdown: (shopId: string) => api.get(`/reviews/shop/${shopId}/breakdown`),
  getMyReviews: () => api.get('/reviews/my-reviews'),
  // Returns the photo's URL as plain text; send it as imageUrl when creating the review.
  uploadImage: (formData: FormData) => api.post('/reviews/upload-image', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  addReply: (reviewId: string, data: any) => api.post(`/reviews/${reviewId}/reply`, data),
  deleteReply: (reviewId: string) => api.delete(`/reviews/${reviewId}/reply`),
};

export const staffAPI = {
  getForShop: (shopId: string) => api.get(`/shops/${shopId}/staff`),
  getMine: () => api.get('/staff/my'),
  add: (data: { name: string; specialty?: string }) => api.post('/staff', data),
  update: (staffId: string, data: { name: string; specialty?: string }) => api.put(`/staff/${staffId}`, data),
  remove: (staffId: string) => api.delete(`/staff/${staffId}`),
};

export const loyaltyAPI = {
  // Public; when signed in it also returns this customer's stamps.
  getStatus: (shopId: string) => api.get(`/shops/${shopId}/loyalty`),
  update: (data: { enabled: boolean; visits?: number; discountPercent?: number }) => api.put('/loyalty/my-shop', data),
};

export const adminAPI = {
  counts: () => api.get('/admin/counts'),
  listShops: (status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN') => api.get('/admin/shops', { params: { status } }),
  approve: (shopId: string) => api.post(`/admin/shops/${shopId}/approve`),
  reject: (shopId: string, reason: string) => api.post(`/admin/shops/${shopId}/reject`, { reason }),
  hide: (shopId: string, reason?: string) => api.post(`/admin/shops/${shopId}/hide`, { reason }),
};

export const postsAPI = {
  getFeed: () => api.get('/posts/feed'),
  getTrending: () => api.get('/posts/trending'),
  getByShop: (shopId: string) => api.get(`/posts/shop/${shopId}`),
  create: (data: any) => api.post('/posts', data),
  uploadImage: (formData: FormData) => api.post('/posts/upload-image', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  toggleLike: (postId: string) => api.post(`/posts/${postId}/like`),
  addComment: (postId: string, data: any) => api.post(`/posts/${postId}/comments`, data),
  getComments: (postId: string) => api.get(`/posts/${postId}/comments`),
  delete: (postId: string) => api.delete(`/posts/${postId}`),
};

export const promosAPI = {
  getAll: () => api.get('/promos'),
  getMine: () => api.get('/promos/my'),
  uploadImage: (formData: FormData) => api.post('/promos/upload-image', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  create: (data: any) => api.post('/promos', data),
  remove: (promoId: string) => api.delete(`/promos/${promoId}`),
};

export const notificationsAPI = {
  list: (userId: string, params?: { page?: number; size?: number; unread?: boolean }) =>
    api.get('/notifications', { params: { userId, ...params } }),
  unreadCount: (userId: string) => api.get('/notifications/unread-count', { params: { userId } }),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllRead: (userId: string) => api.patch('/notifications/mark-all-read', null, { params: { userId } }),

  // Server-side notification settings (shared across all the user's devices)
  getPreferences: () => api.get('/notifications/preferences'),
  updatePreferences: (data: Partial<NotificationPreferences>) =>
    api.put('/notifications/preferences', data),

  // Push token registration
  registerDevice: (data: { token: string; platform: string }) =>
    api.post('/notifications/devices', data),
  unregisterDevice: (token: string) =>
    api.delete('/notifications/devices', { params: { token } }),
};

export interface NotificationPreferences {
  pushEnabled: boolean;
  bookingEnabled: boolean;
  messageEnabled: boolean;
  reviewEnabled: boolean;
  socialEnabled: boolean;
  paymentEnabled: boolean;
}

export default api;