import { calculateDeliveryFee } from '../config/delivery.js';
import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { fromMinor, toMinor } from '../utils/money.js';
import { withUserLock } from '../utils/userLock.js';
import { COUPON_MESSAGES, getCart } from './cart.service.js';
import { notifyOrderPlaced, notifyOrderStatus } from './notification.service.js';

// user_id, stock_deducted, coupon_id are deliberately NOT exposed to the client.
export const ORDER_COLUMNS =
  'id, reference, status, payment_status, customer_name, email, phone, delivery_address, delivery_state, ' +
  'delivery_city, postal_code, delivery_instructions, subtotal, delivery_fee, discount_amount, total_amount, ' +
  'coupon_code, carrier, tracking_number, estimated_delivery, cancelled_reason, paid_at, created_at';

export const DETAIL_SELECT =
  `${ORDER_COLUMNS}, items:order_items(id, product_id, product_name, product_image, unit_price, quantity, line_total), ` +
  'history:order_status_history(status, note, created_at), ' +
  'payments(reference, status, channel, amount, paid_at, created_at)';

const LIST_SELECT = `${ORDER_COLUMNS}, items:order_items(product_name, product_image, quantity)`;

const REUSE_WINDOW_MINUTES = 30;

// ---------- tracking timeline ----------
const STEPS = [
  ['pending_payment', 'Pending Payment'], ['processing', 'Processing'], ['confirmed', 'Confirmed'],
  ['shipped', 'Shipped'], ['out_for_delivery', 'Out for Delivery'], ['delivered', 'Delivered'],
];

export function buildTimeline(status, history) {
  const firstAt = new Map();
  for (const h of [...history].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (!firstAt.has(h.status)) firstAt.set(h.status, h.created_at);
  }
  const cancelled = status === 'cancelled';
  const currentIndex = STEPS.findIndex(([s]) => s === status);
  return {
    cancelled,
    cancelled_at: cancelled ? firstAt.get('cancelled') ?? null : null,
    steps: STEPS.map(([s, label], i) => ({
      status: s,
      label,
      // A cancelled order only shows the steps it really went through.
      reached: cancelled ? firstAt.has(s) : i <= currentIndex,
      current: !cancelled && i === currentIndex,
      at: firstAt.get(s) ?? null,
    })),
  };
}

export function shapeOrder(row) {
  const { items = [], history = [], payments = [], ...order } = row;
  return {
    ...order,
    items: [...items].sort((a, b) => a.product_name.localeCompare(b.product_name)),
    timeline: buildTimeline(order.status, history),
    payments: [...payments].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

// ---------- reading ----------
// Every read is scoped by user_id. Another customer's order is simply "not found".
export async function getOrder(userId, id) {
  const { data, error } = await supabaseAdmin
    .from('orders').select(DETAIL_SELECT).eq('id', id).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  return shapeOrder(data);
}

export async function trackOrder(userId, reference) {
  const { data, error } = await supabaseAdmin
    .from('orders').select(DETAIL_SELECT).eq('reference', reference).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('No order found with that reference', 'ORDER_NOT_FOUND');
  return shapeOrder(data);
}

export async function listOrders(userId, { page, limit, status }) {
  let q = supabaseAdmin.from('orders').select(LIST_SELECT, { count: 'exact' }).eq('user_id', userId);
  if (status) q = q.eq('status', status);
  const from = (page - 1) * limit;
  const { data, error, count } = await q.order('created_at', { ascending: false }).order('id').range(from, from + limit - 1);
  if (error) {
    if (error.code === 'PGRST103') return { items: [], pagination: { page, limit, total: 0, totalPages: 0 } };
    throw error;
  }
  return {
    items: data.map(({ items, ...order }) => ({
      ...order,
      item_count: items.reduce((n, i) => n + i.quantity, 0),
      items: items.slice(0, 3), // preview only; the detail endpoint has everything
    })),
    pagination: { page, limit, total: count ?? 0, totalPages: Math.ceil((count ?? 0) / limit) },
  };
}

// ---------- creating ----------
function mapOrderRpcError(error) {
  const [code, ...rest] = String(error.message).split(':');
  const name = rest.join(':').trim();
  switch (code.trim()) {
    case 'CART_EMPTY': return AppError.badRequest('Your cart is empty', 'CART_EMPTY');
    case 'PRODUCT_UNAVAILABLE': return AppError.conflict(`"${name}" is no longer available`, 'PRODUCT_UNAVAILABLE');
    case 'INSUFFICIENT_STOCK': return AppError.conflict(`There is not enough stock for "${name}"`, 'INSUFFICIENT_STOCK');
    default:
      return COUPON_MESSAGES[code.trim()] ? AppError.badRequest(COUPON_MESSAGES[code.trim()], 'COUPON_INVALID') : error;
  }
}

async function resolveAddress(userId, input) {
  if (!input.addressId) return input.address;
  const { data, error } = await supabaseAdmin
    .from('addresses').select('address_line, city, state, postal_code, instructions')
    .eq('id', input.addressId).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Address not found', 'ADDRESS_NOT_FOUND');
  return {
    addressLine: data.address_line, city: data.city, state: data.state,
    postalCode: data.postal_code, instructions: data.instructions,
  };
}

const norm = (v) => (v === undefined || v === null || v === '' ? null : v);

// A double-click, a refresh, or "back then place order again" should not pile up
// duplicate unpaid orders. If an identical unpaid order is only minutes old, reuse it.
async function findReusableOrder(userId, cart, input, addr) {
  const since = new Date(Date.now() - REUSE_WINDOW_MINUTES * 60_000).toISOString();
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select(`${ORDER_COLUMNS}, items:order_items(product_id, quantity)`)
    .eq('user_id', userId).eq('status', 'pending_payment').in('payment_status', ['pending', 'failed'])
    .gte('created_at', since).order('created_at', { ascending: false }).limit(5);
  if (error) throw error;

  const wanted = cart.items.map((l) => `${l.product.id}:${l.quantity}`).sort().join('|');
  const couponCode = cart.coupon?.valid ? cart.coupon.code : null;
  return data.find((o) =>
    o.items.map((i) => `${i.product_id}:${i.quantity}`).sort().join('|') === wanted &&
    toMinor(o.total_amount) === toMinor(cart.total) &&
    norm(o.coupon_code) === couponCode &&
    o.customer_name === input.customerName && o.email === input.email && o.phone === input.phone &&
    o.delivery_address === addr.addressLine && o.delivery_city === addr.city && o.delivery_state === addr.state &&
    norm(o.postal_code) === norm(addr.postalCode) && norm(o.delivery_instructions) === norm(addr.instructions)
  );
}

// Older unpaid orders that never even started a payment are just clutter. Cancel them.
async function supersedeStaleOrders(userId, keepOrderId) {
  const { data: stale } = await supabaseAdmin
    .from('orders').select('id').eq('user_id', userId).eq('status', 'pending_payment')
    .eq('payment_status', 'pending').neq('id', keepOrderId);
  if (!stale?.length) return;
  const ids = stale.map((o) => o.id);
  const { data: attempted } = await supabaseAdmin.from('payments').select('order_id').in('order_id', ids);
  const hasAttempt = new Set((attempted ?? []).map((p) => p.order_id));
  for (const id of ids.filter((i) => !hasAttempt.has(i))) {
    const { error } = await supabaseAdmin.rpc('cancel_order', { p_order_id: id, p_reason: 'Replaced by a newer checkout' });
    if (error) logger.warn('Could not cancel superseded order', { id, error: error.message });
  }
}

export async function createOrder(user, input) {
  // One checkout at a time per customer (see utils/userLock.js).
  return withUserLock(`checkout:${user.id}`, async () => {
    const addr = await resolveAddress(user.id, input);

    // 1. Price the cart server-side. Anything the browser claims about money is ignored.
    const cart = await getCart(user.id, { couponCode: input.couponCode, state: addr.state });
    if (cart.items.length === 0) throw AppError.badRequest('Your cart is empty', 'CART_EMPTY');
    if (input.couponCode && cart.coupon && !cart.coupon.valid) {
      throw AppError.badRequest(cart.coupon.message, 'COUPON_INVALID');
    }
    if (!cart.can_checkout) {
      const problems = cart.items.filter((l) => l.status !== 'ok')
        .map((l) => ({ productName: l.product.name, status: l.status, maxQuantity: l.max_quantity }));
      throw new AppError(409, 'CART_HAS_ISSUES', 'Some items in your cart are no longer available in that quantity', problems);
    }

    // 2. Same unpaid order already exists? Hand it back instead of duplicating it.
    const existing = await findReusableOrder(user.id, cart, input, addr);
    if (existing) return { order: await getOrder(user.id, existing.id), reused: true };

    // 3. Create it. The database function re-checks stock and recomputes every price itself.
    const { data, error } = await supabaseAdmin.rpc('create_order_from_cart', {
      p_user_id: user.id, p_customer_name: input.customerName, p_email: input.email, p_phone: input.phone,
      p_address: addr.addressLine, p_state: addr.state, p_city: addr.city,
      p_postal_code: addr.postalCode ?? null, p_instructions: addr.instructions ?? null,
      p_coupon_code: input.couponCode ?? null, p_delivery_fee: cart.delivery_fee,
    });
    if (error) throw mapOrderRpcError(error);

    // 4. If a price moved between our preview and the insert, make the delivery fee honest.
    const payable = toMinor(data.subtotal) - toMinor(data.discount_amount);
    const rightFee = calculateDeliveryFee(addr.state, payable);
    if (toMinor(rightFee) !== toMinor(data.delivery_fee)) {
      const { error: fixError } = await supabaseAdmin.from('orders')
        .update({ delivery_fee: rightFee, total_amount: fromMinor(payable + toMinor(rightFee)) }).eq('id', data.id);
      if (fixError) throw fixError;
    }

    await supersedeStaleOrders(user.id, data.id);
    await notifyOrderPlaced(data.id);
    return { order: await getOrder(user.id, data.id), reused: false };
  });
}

// ---------- cancelling (customers: unpaid orders only) ----------
export async function cancelOrder(userId, id) {
  const { data: order, error } = await supabaseAdmin
    .from('orders').select('id, status, payment_status').eq('id', id).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!order) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  if (order.status !== 'pending_payment' || order.payment_status === 'success') {
    throw AppError.conflict('Only unpaid orders can be cancelled here. Please contact support.', 'ORDER_NOT_CANCELLABLE');
  }
  const { error: rpcError } = await supabaseAdmin.rpc('cancel_order', { p_order_id: id, p_reason: 'Cancelled by customer' });
  if (rpcError) {
    if (rpcError.message === 'ORDER_NOT_CANCELLABLE') {
      throw AppError.conflict('This order can no longer be cancelled', 'ORDER_NOT_CANCELLABLE');
    }
    throw rpcError;
  }
  await notifyOrderStatus(id, 'cancelled');
  return getOrder(userId, id);
}
