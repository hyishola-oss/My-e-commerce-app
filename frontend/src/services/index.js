import { api, unwrap } from '../lib/api';

export const authService = {
  register: (body) => unwrap(api.post('/auth/register', body)),
  login: (body) => unwrap(api.post('/auth/login', body)),
  logout: () => unwrap(api.post('/auth/logout')),
  me: () => unwrap(api.get('/auth/me')),
  updateMe: (body) => unwrap(api.patch('/auth/me', body)),
  changePassword: (body) => unwrap(api.post('/auth/change-password', body)),
  changeEmail: (body) => unwrap(api.post('/auth/change-email', body)),
  forgotPassword: (email) => unwrap(api.post('/auth/forgot-password', { email })),
  // The reset link gives a short-lived token; it is sent as the Bearer token for this one call.
  resetPassword: (password, token) =>
    unwrap(api.post('/auth/reset-password', { password }, { headers: { Authorization: `Bearer ${token}` } })),
};

export const productService = {
  list: (params, signal) => unwrap(api.get('/products', { params, signal })),
  get: (ref) => unwrap(api.get(`/products/${encodeURIComponent(ref)}`)),
  categories: (flat = false) => unwrap(api.get('/categories', { params: flat ? { flat: true } : {} })),
};

export const cartService = {
  get: (params) => unwrap(api.get('/cart', { params })),
  add: (productId, quantity, params) => unwrap(api.post('/cart', { productId, quantity }, { params })),
  update: (itemId, quantity, params) => unwrap(api.put(`/cart/${itemId}`, { quantity }, { params })),
  remove: (itemId, params) => unwrap(api.delete(`/cart/${itemId}`, { params })),
  clear: (params) => unwrap(api.delete('/cart', { params })),
  merge: (items, params) => unwrap(api.post('/cart/merge', { items }, { params })),
};

export const wishlistService = {
  list: () => unwrap(api.get('/wishlist')),
  add: (productId) => unwrap(api.post('/wishlist', { productId })),
  remove: (ref) => unwrap(api.delete(`/wishlist/${ref}`)),
  moveToCart: (ref, quantity = 1) => unwrap(api.post(`/wishlist/${ref}/move-to-cart`, { quantity })),
};

export const deliveryService = { states: () => unwrap(api.get('/delivery/states')) };
export const newsletterService = {
  subscribe: (email) => unwrap(api.post('/newsletter/subscribe', { email })),
  unsubscribe: (email, token) => unwrap(api.post('/newsletter/unsubscribe', { email, token })),
};
export const contactService = { send: (body) => unwrap(api.post('/contact', body)) };
export const notificationService = {
  list: (params) => unwrap(api.get('/notifications', { params })),
  markRead: (id) => unwrap(api.post(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(api.post('/notifications/read-all')),
  remove: (id) => unwrap(api.delete(`/notifications/${id}`)),
};

export const orderService = {
  create: (body) => unwrap(api.post('/orders', body)),
  list: (params) => unwrap(api.get('/orders', { params })),
  get: (id) => unwrap(api.get(`/orders/${id}`)),
  track: (reference) => unwrap(api.get(`/orders/track/${encodeURIComponent(reference)}`)),
  cancel: (id) => unwrap(api.post(`/orders/${id}/cancel`)),
};

export const paymentService = {
  initialize: (orderId) => unwrap(api.post('/payments/initialize', { orderId })),
  verify: (reference) => unwrap(api.post('/payments/verify', { reference })),
};

export const addressService = {
  list: () => unwrap(api.get('/addresses')),
  create: (body) => unwrap(api.post('/addresses', body)),
  update: (id, body) => unwrap(api.put(`/addresses/${id}`, body)),
  setDefault: (id) => unwrap(api.patch(`/addresses/${id}/default`)),
  remove: (id) => unwrap(api.delete(`/addresses/${id}`)),
};

export const reviewService = {
  list: (ref, params) => unwrap(api.get(`/products/${encodeURIComponent(ref)}/reviews`, { params })),
  save: (ref, body) => unwrap(api.post(`/products/${encodeURIComponent(ref)}/reviews`, body)),
  remove: (ref) => unwrap(api.delete(`/products/${encodeURIComponent(ref)}/reviews/mine`)),
};
