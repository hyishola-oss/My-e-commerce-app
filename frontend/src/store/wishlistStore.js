import { create } from 'zustand';
import { hasSession } from '../lib/tokens';
import { wishlistService } from '../services';

// A background load can return OLD data if it reads the server just before one of the user's
// own changes is saved. So any load that overlaps a change (before, during or after) is
// thrown away: the change's own response is always the freshest truth.
let version = 0;
let pending = 0;

export const useWishlistStore = create((set, get) => {
  const tracked = async (job) => {
    version++; pending++;
    try {
      return await job();
    } finally {
      pending--; version++;
      if (!get().loaded) get().load().catch(() => {}); // a discarded first load must not leave us "loading" forever
    }
  };

  return {
    items: [],        // [{ id, addedAt, product }]
    loaded: false,

    load: async () => {
      if (!hasSession()) return set({ items: [], loaded: true });
      const started = version;
      const { items } = await wishlistService.list();
      if (started !== version || pending > 0 || !hasSession()) return; // stale, or logged out meanwhile
      set({ items, loaded: true });
    },

    has: (productId) => get().items.some((i) => i.product.id === productId),

    // Heart button: add if missing, remove if present.
    toggle: (productId) => tracked(async () => {
      if (get().has(productId)) {
        const { items } = await wishlistService.remove(productId); // accepts a product id or an item id
        set({ items, loaded: true });
        return false;
      }
      const { items } = await wishlistService.add(productId);
      set({ items, loaded: true });
      return true;
    }),

    remove: (itemId) => tracked(async () => {
      const { items } = await wishlistService.remove(itemId);
      set({ items, loaded: true });
    }),

    moveToCart: (itemId, quantity = 1) => tracked(async () => {
      const result = await wishlistService.moveToCart(itemId, quantity);
      set({ items: result.items, loaded: true });
      return result.cart;
    }),

    reset: () => { version++; set({ items: [], loaded: true }); },
  };
});
