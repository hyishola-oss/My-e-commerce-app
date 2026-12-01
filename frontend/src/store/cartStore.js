import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { roundMoney } from '../lib/format';
import { hasSession } from '../lib/tokens';
import { cartService } from '../services';

const EMPTY = {
  items: [], itemCount: 0, subtotal: 0, discount: 0, coupon: null, state: null,
  deliveryFee: null, total: 0, canCheckout: false, freeDeliveryThreshold: 100000,
};
const MAX_QTY = 100;

// A background load can return OLD data if it reads the server just before one of the user's
// own changes is saved. So any load that overlaps a change (before, during or after) is
// thrown away: the change's own response is always the freshest truth.
let version = 0;
let pending = 0;

// A guest has no server cart, so their items live in the browser (kept in `guestItems`).
// We show prices from the snapshot taken when they added the item; the server re-prices
// everything the moment they log in and again at checkout.
function buildGuestCart(guestItems) {
  const items = guestItems.map(({ productId, quantity, product }) => {
    const unit = Number(product.salePrice);
    return {
      id: productId, quantity, status: 'ok', maxQuantity: Math.min(product.stockQuantity ?? MAX_QTY, MAX_QTY),
      unitPrice: unit, lineTotal: roundMoney(unit * quantity),
      product: {
        id: product.id, name: product.name, slug: product.slug, image: product.image,
        price: product.price, discountPercent: product.discountPercent, salePrice: product.salePrice,
      },
    };
  });
  const subtotal = roundMoney(items.reduce((sum, l) => sum + l.lineTotal, 0));
  return {
    ...EMPTY, items, subtotal, total: subtotal,
    itemCount: items.reduce((n, l) => n + l.quantity, 0),
    canCheckout: false, // checkout needs an account
  };
}

export const useCartStore = create(
  persist(
    (set, get) => {
      const serverParams = () => {
        const { couponCode, stateName } = get();
        return { ...(couponCode ? { coupon: couponCode } : {}), ...(stateName ? { state: stateName } : {}) };
      };
      const applyServerCart = (cart) => set({ cart, ready: true });
      const applyGuestCart = () => set({ cart: buildGuestCart(get().guestItems), ready: true });

      // Wraps every change the user makes (see the note on `version` above).
      const tracked = async (job) => {
        version++; pending++;
        try {
          return await job();
        } finally {
          pending--; version++;
          if (!get().ready) get().load().catch(() => {}); // a discarded first load must not leave us "loading" forever
        }
      };

      // Unguarded fetch, used by changes themselves (they ARE the latest intent).
      const refresh = async () => {
        if (!hasSession()) return applyGuestCart();
        const { cart } = await cartService.get(serverParams());
        // A coupon the server rejected shouldn't keep haunting every request.
        if (cart.coupon && !cart.coupon.valid) set({ couponCode: '' });
        applyServerCart(cart);
      };

      return {
        cart: EMPTY,
        ready: false,        // false until the first load finishes (avoids a flash of "empty cart")
        loading: false,
        guestItems: [],      // [{ productId, quantity, product }]  (persisted)
        couponCode: '',      // persisted so the discount survives a refresh
        stateName: '',       // persisted: the delivery state chosen for the fee estimate

        // ---- read (background; may be discarded if it overlaps a change) ----
        load: async () => {
          if (!hasSession()) return applyGuestCart();
          set({ loading: true });
          const started = version;
          try {
            const { cart } = await cartService.get(serverParams());
            if (started !== version || pending > 0 || !hasSession()) return; // stale, or logged out meanwhile
            if (cart.coupon && !cart.coupon.valid) set({ couponCode: '' });
            applyServerCart(cart);
          } finally {
            set({ loading: false });
          }
        },

        // ---- change ----
        add: (product, quantity = 1) => tracked(async () => {
          if (!hasSession()) {
            const items = get().guestItems.map((i) => ({ ...i }));
            const found = items.find((i) => i.productId === product.id);
            const wanted = (found?.quantity ?? 0) + quantity;
            const stock = product.stockQuantity ?? MAX_QTY;
            if (stock <= 0) throw new Error('This product is out of stock');
            if (wanted > Math.min(stock, MAX_QTY)) throw new Error(`Only ${stock} in stock`);
            if (found) found.quantity = wanted;
            else items.push({ productId: product.id, quantity, product });
            set({ guestItems: items });
            return applyGuestCart();
          }
          const { cart } = await cartService.add(product.id, quantity, serverParams());
          applyServerCart(cart);
        }),

        setQuantity: (line, quantity) => tracked(async () => {
          if (!hasSession()) {
            set({ guestItems: get().guestItems.map((i) => (i.productId === line.id ? { ...i, quantity } : i)) });
            return applyGuestCart();
          }
          const { cart } = await cartService.update(line.id, quantity, serverParams());
          applyServerCart(cart);
        }),

        remove: (line) => tracked(async () => {
          if (!hasSession()) {
            set({ guestItems: get().guestItems.filter((i) => i.productId !== line.id) });
            return applyGuestCart();
          }
          const { cart } = await cartService.remove(line.id, serverParams());
          applyServerCart(cart);
        }),

        clear: () => tracked(async () => {
          if (!hasSession()) {
            set({ guestItems: [] });
            return applyGuestCart();
          }
          const { cart } = await cartService.clear(serverParams());
          applyServerCart(cart);
        }),

        // ---- coupon + delivery estimate ----
        applyCoupon: (code) => tracked(async () => {
          set({ couponCode: code.trim().toUpperCase() });
          await refresh();
          return get().cart.coupon; // { valid, message?, discountAmount? }
        }),
        removeCoupon: () => tracked(async () => {
          set({ couponCode: '' });
          await refresh();
        }),
        setStateName: (name) => tracked(async () => {
          set({ stateName: name });
          await refresh();
        }),

        // ---- login / logout ----
        // After login: fold the guest's items into their saved cart, then show the server's version.
        mergeGuestAndLoad: () => tracked(async () => {
          const guest = get().guestItems;
          if (guest.length > 0) {
            try {
              await cartService.merge(guest.map((g) => ({ productId: g.productId, quantity: g.quantity })));
            } catch { /* if merging fails we still want to show their saved cart */ }
            set({ guestItems: [] });
          }
          await refresh();
        }),
        reset: () => {
          version++;
          set({ guestItems: [], couponCode: '', cart: EMPTY, ready: true });
        },
      };
    },
    {
      name: 'shop.cart',
      partialize: (s) => ({ guestItems: s.guestItems, couponCode: s.couponCode, stateName: s.stateName }),
    }
  )
);
