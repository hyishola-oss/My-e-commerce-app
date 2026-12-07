import { create } from 'zustand';
import { clearTokens, getTokens, hasSession, setTokens } from '../lib/tokens';
import { setSessionExpiredHandler } from '../lib/api';
import { authService } from '../services';
import { useCartStore } from './cartStore';
import { useNotificationStore } from './notificationStore';
import { useWishlistStore } from './wishlistStore';

export const useAuthStore = create((set, get) => ({
  user: null,
  status: 'loading', // 'loading' | 'authenticated' | 'guest'

  // Runs once when the app starts: if tokens exist, ask the server who we are.
  init: async () => {
    if (!hasSession()) {
      set({ user: null, status: 'guest' });
      await useCartStore.getState().load();
      return;
    }
    try {
      const { user } = await authService.me();
      // If the person logged out while this request was still in flight, don't log them back in.
      if (!hasSession()) return;
      set({ user, status: 'authenticated' });
      await Promise.allSettled([useCartStore.getState().load(), useWishlistStore.getState().load()]);
    } catch {
      clearTokens();
      set({ user: null, status: 'guest' });
      await useCartStore.getState().load();
    }
  },

  login: async (email, password) => {
    const { user, session } = await authService.login({ email, password });
    setTokens(session);
    set({ user, status: 'authenticated' });
    await Promise.allSettled([useCartStore.getState().mergeGuestAndLoad(), useWishlistStore.getState().load()]);
    return user;
  },

  register: (body) => authService.register(body),

  logout: async () => {
    try { if (hasSession()) await authService.logout(); } catch { /* the token may already be dead; that's fine */ }
    get().clearLocal();
  },

  // Also used when the server tells us the session has expired.
  clearLocal: () => {
    clearTokens();
    set({ user: null, status: 'guest' });
    useCartStore.getState().reset();
    useWishlistStore.getState().reset();
    useNotificationStore.getState().reset();
  },

  updateProfile: async (changes) => {
    const { user } = await authService.updateMe(changes);
    set({ user });
    return user;
  },

  isAdmin: () => get().user?.role === 'admin',
}));

setSessionExpiredHandler(() => useAuthStore.getState().clearLocal());
export const hasStoredSession = () => Boolean(getTokens()?.accessToken);
