import { FREE_DELIVERY_THRESHOLD, calculateDeliveryFee } from '../config/delivery.js';
import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { fromMinor, toMinor } from '../utils/money.js';

const MAX_QUANTITY = 100;

export const COUPON_MESSAGES = {
  COUPON_INVALID: 'This coupon code is not valid',
  COUPON_NOT_STARTED: 'This coupon is not active yet',
  COUPON_EXPIRED: 'This coupon has expired',
  COUPON_USAGE_LIMIT: 'This coupon has reached its usage limit',
  COUPON_MIN_PURCHASE: 'Your order does not meet the minimum amount for this coupon',
  COUPON_FIRST_ORDER_ONLY: 'This code is only valid on your first order',
  COUPON_ALREADY_USED: 'You have already used this code',
};

const CART_ITEM_COLUMNS =
  'id, quantity, created_at, product:products(id, name, slug, price, discount_percent, sale_price, ' +
  'stock_quantity, is_active, images:product_images(url, is_primary, sort_order))';

// ---------- helpers ----------
export async function getCartId(userId) {
  // upsert = "create it if it doesn't exist yet" (the signup trigger normally already did)
  const { data, error } = await supabaseAdmin
    .from('carts').upsert({ user_id: userId }, { onConflict: 'user_id' }).select('id').single();
  if (error) throw error;
  return data.id;
}

function toLine(row) {
  const p = row.product;
  const cover = [...(p.images ?? [])].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
  )[0];

  // Why can't this line be bought right now? (null = fine)
  let status = 'ok';
  if (!p.is_active) status = 'unavailable';
  else if (p.stock_quantity <= 0) status = 'out_of_stock';
  else if (row.quantity > p.stock_quantity) status = 'insufficient_stock';

  const unitMinor = toMinor(p.sale_price);
  return {
    id: row.id,
    quantity: row.quantity,
    status,
    max_quantity: p.is_active ? Math.min(p.stock_quantity, MAX_QUANTITY) : 0,
    unit_price: p.sale_price,
    line_total: fromMinor(unitMinor * row.quantity),
    product: {
      id: p.id, name: p.name, slug: p.slug, image: cover?.url ?? null,
      price: p.price, discount_percent: p.discount_percent, sale_price: p.sale_price,
    },
  };
}

// ---------- the cart with live prices and totals ----------
// Prices ALWAYS come from the products table at this moment, never from the client,
// so a price change shows up immediately and checkout can't be tricked.
export async function getCart(userId, { couponCode, state } = {}) {
  const cartId = await getCartId(userId);
  const { data, error } = await supabaseAdmin
    .from('cart_items').select(CART_ITEM_COLUMNS).eq('cart_id', cartId).order('created_at');
  if (error) throw error;

  const items = data.map(toLine);
  const subtotalMinor = items.reduce((sum, l) => sum + toMinor(l.unit_price) * l.quantity, 0);

  let coupon = null;
  let discountMinor = 0;
  if (couponCode && items.length > 0) {
    const code = couponCode.trim().toUpperCase();
    const { data: rows, error: couponError } = await supabaseAdmin.rpc('validate_coupon', {
      p_code: code, p_subtotal: fromMinor(subtotalMinor), p_user_id: userId,
    });
    if (couponError) {
      const message = COUPON_MESSAGES[couponError.message];
      if (!message) throw couponError;
      coupon = { code, valid: false, message }; // a bad code never breaks the cart itself
    } else {
      discountMinor = toMinor(rows[0].discount_amount);
      coupon = { code: rows[0].coupon_code, valid: true, discount_amount: rows[0].discount_amount };
    }
  }

  const payableMinor = subtotalMinor - discountMinor;
  // null = "we don't know yet" (no state chosen), which is different from "free" (0)
  const deliveryFee = items.length === 0 ? 0 : state ? calculateDeliveryFee(state, payableMinor) : null;

  return {
    items,
    item_count: items.reduce((n, l) => n + l.quantity, 0),
    subtotal: fromMinor(subtotalMinor),
    discount: fromMinor(discountMinor),
    coupon,
    state: state ?? null,
    delivery_fee: deliveryFee,
    free_delivery_threshold: FREE_DELIVERY_THRESHOLD,
    total: fromMinor(payableMinor + toMinor(deliveryFee ?? 0)),
    can_checkout: items.length > 0 && items.every((l) => l.status === 'ok'),
  };
}

// ---------- changes ----------
async function getProductForCart(productId) {
  const { data, error } = await supabaseAdmin
    .from('products').select('id, stock_quantity, is_active').eq('id', productId).maybeSingle();
  if (error) throw error;
  if (!data || !data.is_active) throw AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
  return data;
}

function assertQuantityAvailable(product, wanted, alreadyInCart = 0) {
  if (product.stock_quantity <= 0) {
    throw new AppError(409, 'OUT_OF_STOCK', 'This product is out of stock', { available: 0 });
  }
  if (wanted > product.stock_quantity) {
    const canAdd = Math.max(0, product.stock_quantity - alreadyInCart);
    const message = alreadyInCart > 0
      ? `Only ${product.stock_quantity} in stock (you already have ${alreadyInCart} in your cart)`
      : `Only ${product.stock_quantity} in stock`;
    throw new AppError(409, 'INSUFFICIENT_STOCK', message, { available: product.stock_quantity, canAdd });
  }
}

export async function addItem(userId, productId, quantity) {
  const cartId = await getCartId(userId);
  const product = await getProductForCart(productId);

  const { data: existing, error } = await supabaseAdmin
    .from('cart_items').select('id, quantity').eq('cart_id', cartId).eq('product_id', productId).maybeSingle();
  if (error) throw error;

  const newQuantity = (existing?.quantity ?? 0) + quantity;
  if (newQuantity > MAX_QUANTITY) {
    throw AppError.badRequest(`You can buy at most ${MAX_QUANTITY} of one product`, 'QUANTITY_LIMIT');
  }
  assertQuantityAvailable(product, newQuantity, existing?.quantity ?? 0);

  const { error: saveError } = await supabaseAdmin
    .from('cart_items')
    .upsert({ cart_id: cartId, product_id: productId, quantity: newQuantity }, { onConflict: 'cart_id,product_id' });
  if (saveError) throw saveError;
}

async function getOwnedItem(userId, itemId) {
  const cartId = await getCartId(userId);
  const { data, error } = await supabaseAdmin
    .from('cart_items').select('id, product_id').eq('id', itemId).eq('cart_id', cartId).maybeSingle();
  if (error) throw error;
  // Someone else's item looks exactly like a missing one: no information leaks.
  if (!data) throw AppError.notFound('Cart item not found', 'CART_ITEM_NOT_FOUND');
  return data;
}

export async function updateItem(userId, itemId, quantity) {
  const item = await getOwnedItem(userId, itemId);
  const product = await getProductForCart(item.product_id);
  assertQuantityAvailable(product, quantity);
  const { error } = await supabaseAdmin.from('cart_items').update({ quantity }).eq('id', itemId);
  if (error) throw error;
}

export async function removeItem(userId, itemId) {
  await getOwnedItem(userId, itemId);
  const { error } = await supabaseAdmin.from('cart_items').delete().eq('id', itemId);
  if (error) throw error;
}

export async function clearCart(userId) {
  const cartId = await getCartId(userId);
  const { error } = await supabaseAdmin.from('cart_items').delete().eq('cart_id', cartId);
  if (error) throw error;
}

// A shopper who browsed as a guest (cart kept in the browser) logs in: fold those
// items into the saved cart. Quantities are clamped to stock instead of failing.
export async function mergeItems(userId, incoming) {
  const cartId = await getCartId(userId);
  const wanted = new Map();
  for (const { productId, quantity } of incoming) wanted.set(productId, (wanted.get(productId) ?? 0) + quantity);
  const report = { skipped: [], adjusted: [] };
  if (wanted.size === 0) return report;

  const ids = [...wanted.keys()];
  const [{ data: products, error: e1 }, { data: existing, error: e2 }] = await Promise.all([
    supabaseAdmin.from('products').select('id, stock_quantity, is_active').in('id', ids),
    supabaseAdmin.from('cart_items').select('product_id, quantity').eq('cart_id', cartId).in('product_id', ids),
  ]);
  if (e1 || e2) throw e1 || e2;

  const byId = new Map(products.map((p) => [p.id, p]));
  const inCart = new Map(existing.map((r) => [r.product_id, r.quantity]));
  const rows = [];

  for (const [productId, qty] of wanted) {
    const product = byId.get(productId);
    if (!product || !product.is_active) { report.skipped.push({ product_id: productId, reason: 'unavailable' }); continue; }
    if (product.stock_quantity <= 0) { report.skipped.push({ product_id: productId, reason: 'out_of_stock' }); continue; }
    const total = (inCart.get(productId) ?? 0) + qty;
    const final = Math.min(total, product.stock_quantity, MAX_QUANTITY);
    if (final < total) report.adjusted.push({ product_id: productId, quantity: final });
    rows.push({ cart_id: cartId, product_id: productId, quantity: final });
  }

  if (rows.length) {
    const { error } = await supabaseAdmin.from('cart_items').upsert(rows, { onConflict: 'cart_id,product_id' });
    if (error) throw error;
  }
  return report;
}
