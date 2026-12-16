import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { notifyOrderStatus, notifyRefundIssued } from './notification.service.js';
import { DETAIL_SELECT, ORDER_COLUMNS, shapeOrder } from './order.service.js';

// Letters, numbers, spaces and . @ _ - only: safe inside PostgREST's or(...) filter string.
const sanitize = (s = '') => s.replace(/[^\p{L}\p{N}\s@._-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
const pageOf = (data, count, page, limit) => ({
  items: data ?? [], pagination: { page, limit, total: count ?? 0, totalPages: Math.ceil((count ?? 0) / limit) },
});
const nextDay = (day) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString();

export async function listOrders({ page, limit, search, status, paymentStatus, from, to }) {
  let q = supabaseAdmin.from('orders')
    .select(`${ORDER_COLUMNS}, customer:profiles(full_name, email), items:order_items(quantity)`, { count: 'exact' });
  if (status) q = q.eq('status', status);
  if (paymentStatus) q = q.eq('payment_status', paymentStatus);
  if (from) q = q.gte('created_at', `${from}T00:00:00Z`);
  if (to) q = q.lt('created_at', nextDay(to));
  const term = sanitize(search);
  if (term) q = q.or(`reference.ilike.*${term}*,email.ilike.*${term}*,customer_name.ilike.*${term}*,phone.ilike.*${term}*`);
  const start = (page - 1) * limit;
  const { data, error, count } = await q.order('created_at', { ascending: false }).order('id').range(start, start + limit - 1);
  if (error && error.code !== 'PGRST103') throw error;
  return pageOf((data ?? []).map(({ items, ...o }) => ({ ...o, item_count: items.reduce((n, i) => n + i.quantity, 0) })), count, page, limit);
}

export async function getOrder(id) {
  const { data, error } = await supabaseAdmin.from('orders')
    .select(`${DETAIL_SELECT}, customer:profiles(id, full_name, email, phone)`).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  return shapeOrder(data);
}

const FLOW = ['pending_payment', 'processing', 'confirmed', 'shipped', 'out_for_delivery', 'delivered'];

async function loadForChange(id) {
  const { data, error } = await supabaseAdmin.from('orders').select('id, status, payment_status').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  return data;
}

// Forward only, only once paid; delivered and cancelled are final. Cancelling goes through the
// database function so the stock goes back on the shelf.
export async function updateStatus(adminId, id, { status, note }) {
  const order = await loadForChange(id);
  if (order.status === 'cancelled') throw AppError.conflict('This order is cancelled and cannot be changed', 'ORDER_FINAL');
  if (order.status === 'delivered') throw AppError.conflict('This order was delivered and cannot be changed', 'ORDER_FINAL');

  if (status === 'cancelled') {
    const { error } = await supabaseAdmin.rpc('cancel_order', { p_order_id: id, p_reason: note || 'Cancelled by the shop' });
    if (error) throw error;
  } else {
    if (order.payment_status !== 'success') throw AppError.conflict('This order has not been paid yet, so it cannot move forward', 'ORDER_NOT_PAID');
    if (FLOW.indexOf(status) <= FLOW.indexOf(order.status)) {
      throw AppError.conflict(`Orders can only move forward. This one is already "${order.status}".`, 'INVALID_TRANSITION');
    }
    // Only update if the order is STILL in the state we just read: if the customer cancelled in
    // the meantime, this matches nothing instead of bringing a cancelled order back to life.
    const { data: moved, error } = await supabaseAdmin.from('orders').update({ status })
      .eq('id', id).eq('status', order.status).select('id');
    if (error) throw error;
    if (!moved?.length) throw AppError.conflict('This order was changed by someone else. Reload and try again.', 'ORDER_CHANGED');
  }
  // A database trigger already wrote the history row; attach who did it and why.
  const { data: row } = await supabaseAdmin.from('order_status_history').select('id')
    .eq('order_id', id).eq('status', status).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (row) await supabaseAdmin.from('order_status_history').update({ changed_by: adminId, note: note ?? null }).eq('id', row.id);

  await notifyOrderStatus(id, status);
  return getOrder(id);
}

export async function updateShipping(id, { carrier, trackingNumber, estimatedDelivery }) {
  const changes = {};
  if (carrier !== undefined) changes.carrier = carrier || null;
  if (trackingNumber !== undefined) changes.tracking_number = trackingNumber || null;
  if (estimatedDelivery !== undefined) changes.estimated_delivery = estimatedDelivery || null;
  const { data, error } = await supabaseAdmin.from('orders').update(changes).eq('id', id).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  return getOrder(id);
}

// After refunding a cancelled order in Paystack, record it so the books and the customer are told.
export async function recordRefund(id) {
  const order = await loadForChange(id);
  if (order.status !== 'cancelled' || order.payment_status !== 'success') {
    throw AppError.conflict('Only a cancelled order that was paid can be marked as refunded', 'NOT_REFUNDABLE');
  }
  const { error: payError } = await supabaseAdmin.from('payments').update({ status: 'refunded' }).eq('order_id', id).eq('status', 'success');
  if (payError) throw payError;
  const { error } = await supabaseAdmin.from('orders').update({ payment_status: 'refunded' }).eq('id', id);
  if (error) throw error;
  await notifyRefundIssued(id);
  return getOrder(id);
}

export async function listPayments({ page, limit, status, search, attention }) {
  let q = supabaseAdmin.from('payments')
    .select('id, reference, amount, currency, status, channel, gateway_response, paid_at, created_at, ' +
      'order:orders(id, reference, status, customer_name, email)', { count: 'exact' });
  if (status) q = q.eq('status', status);
  const term = sanitize(search);
  if (term) q = q.ilike('reference', `%${term}%`);
  if (attention) {
    // Needs a human: duplicate charge / wrong amount (written into gateway_response by the payment code),
    // or money we kept for an order that was cancelled and not yet refunded.
    const { data: cancelled } = await supabaseAdmin.from('orders').select('id').eq('status', 'cancelled').eq('payment_status', 'success').limit(500);
    const ids = (cancelled ?? []).map((o) => o.id);
    q = q.or(['gateway_response.ilike.Duplicate charge*', 'gateway_response.ilike.Amount mismatch*',
      ...(ids.length ? [`and(status.eq.success,order_id.in.(${ids.join(',')}))`] : [])].join(','));
  }
  const start = (page - 1) * limit;
  const { data, error, count } = await q.order('created_at', { ascending: false }).order('id').range(start, start + limit - 1);
  if (error && error.code !== 'PGRST103') throw error;
  return pageOf((data ?? []).map((p) => ({
    ...p, needs_attention: /^(Duplicate charge|Amount mismatch)/.test(p.gateway_response ?? '') || (p.status === 'success' && p.order?.status === 'cancelled'),
  })), count, page, limit);
}
