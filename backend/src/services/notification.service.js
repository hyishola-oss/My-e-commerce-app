import { supabaseAdmin } from '../config/supabase.js';
import { logger } from '../utils/logger.js';

// In-app notification. Never lets a notification problem break the real work
// (a payment must still succeed even if this insert fails). Emails join this in Phase 6.
export async function createNotification(userId, { type, title, message, data = {} }) {
  const { error } = await supabaseAdmin
    .from('notifications').insert({ user_id: userId, type, title, message, data });
  if (error) logger.warn('Could not create notification', { type, error: error.message });
}

export async function notifyOrderPaid(orderId) {
  const { data: order } = await supabaseAdmin
    .from('orders').select('id, user_id, reference').eq('id', orderId).maybeSingle();
  if (!order) return;
  await createNotification(order.user_id, {
    type: 'payment_success',
    title: 'Payment received',
    message: `We received your payment for order ${order.reference}. We're getting it ready.`,
    data: { orderId: order.id, reference: order.reference },
  });
}
