import { create } from 'zustand';
import { hasSession } from '../lib/tokens';
import { notificationService } from '../services';

// Same idea as the cart: a background refresh that overlaps one of the user's own actions
// (mark as read, delete) could bring back OLD data, so it is thrown away.
let version = 0;
let pending = 0;

export const useNotificationStore = create((set, get) => {
  const tracked = async (job) => {
    version++; pending++;
    try { return await job(); } finally { pending--; version++; }
  };

  return {
    items: [],          // the latest few, shown in the bell dropdown
    unreadCount: 0,

    refresh: async () => {
      if (!hasSession()) return set({ items: [], unreadCount: 0 });
      const started = version;
      const data = await notificationService.list({ limit: 6 });
      if (started !== version || pending > 0 || !hasSession()) return;
      set({ items: data.items, unreadCount: data.unreadCount });
    },

    markRead: (id) => tracked(async () => {
      set((s) => ({ items: s.items.map((n) => (n.id === id ? { ...n, isRead: true } : n)) }));
      const { unreadCount } = await notificationService.markRead(id);
      set({ unreadCount });
    }),

    markAllRead: () => tracked(async () => {
      set((s) => ({ items: s.items.map((n) => ({ ...n, isRead: true })), unreadCount: 0 }));
      await notificationService.markAllRead();
    }),

    remove: (id) => tracked(async () => {
      const { unreadCount } = await notificationService.remove(id);
      set((s) => ({ items: s.items.filter((n) => n.id !== id), unreadCount }));
    }),

    reset: () => { version++; set({ items: [], unreadCount: 0 }); },
  };
});
