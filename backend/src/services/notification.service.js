import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { logger } from '../utils/logger.js';
import { sendEmailInBackground } from './email.service.js';
import * as templates from './emailTemplates.js';

// Every notify* function below is wrapped so it can NEVER throw: a problem sending a
// notification must not break the payment, the order or the signup that triggered it.
const safe = (fn) => async (...args) => {
  try { return await fn(...args); } catch (err) { logger.warn('Notification failed', { error: err.message }); }
};

// In-app notification (the bell in the header).
export async function createNotification(userId, { type, title, message, data = {} }) {
  const { error } = await supabaseAdmin
    .from('notifications').insert({ user_id: userId, type, title, message, data });
  if (error) logger.warn('Could not create notification', { type, error: error.message });
}

async function loadOrder(orderId) {
  const { data, error } = await supabaseAdmin.from('orders').select(
    'id, user_id, reference, status, payment_status, email, customer_name, delivery_address, delivery_city, delivery_state, ' +
    'subtotal, delivery_fee, discount_amount, total_amount, coupon_code, tracking_number, carrier, cancelled_reason, ' +
    'items:order_items(product_name, quantity, line_total)').eq('id', orderId).maybeSingle();
  if (error) throw error;
  return data;
}
const orderData = (o) => ({ orderId: o.id, reference: o.reference });

export const notifyWelcome = safe(async ({ id, email, fullName }) => {
  await createNotification(id, { type: 'welcome', title: `Welcome to ${env.SHOP_NAME}!`, message: 'Your account is ready. Happy shopping!' });
  sendEmailInBackground({ to: email, ...templates.welcomeEmail({ name: fullName }) });
});

export const notifyOrderPlaced = safe(async (orderId) => {
  const order = await loadOrder(orderId);
  if (!order) return;
  await createNotification(order.user_id, { type: 'order_placed', title: 'Order received',
    message: `We received order ${order.reference}. Complete your payment to confirm it.`, data: orderData(order) });
  sendEmailInBackground({ to: order.email, ...templates.orderPlacedEmail(order) });
});

export const notifyOrderPaid = safe(async (orderId) => {
  const order = await loadOrder(orderId);
  if (!order) return;
  await createNotification(order.user_id, { type: 'payment_success', title: 'Payment received',
    message: `We received your payment for order ${order.reference}. We're getting it ready.`, data: orderData(order) });
  sendEmailInBackground({ to: order.email, ...templates.paymentReceivedEmail(order) });
});

// Called whenever an order moves to confirmed / shipped / out_for_delivery / delivered / cancelled.
export const notifyOrderStatus = safe(async (orderId, status) => {
  const copy = templates.statusCopy(status);
  if (!copy) return; // processing and pending_payment have their own messages
  const order = await loadOrder(orderId);
  if (!order) return;
  await createNotification(order.user_id, { type: `order_${status}`, title: copy[0],
    message: `${copy[1]} (${order.reference})`, data: orderData(order) });
  sendEmailInBackground({ to: order.email, ...templates.orderStatusEmail(order, status) });
});

export const notifyRefundNeeded = safe(async (orderId) => {
  const order = await loadOrder(orderId);
  if (!order) return;
  await createNotification(order.user_id, { type: 'payment_refund', title: 'We will refund your payment',
    message: `Order ${order.reference} had already been cancelled when your payment arrived. You will be refunded.`, data: orderData(order) });
  sendEmailInBackground({ to: order.email, ...templates.refundNeededEmail(order) });
});

export const notifyRefundIssued = safe(async (orderId) => {
  const order = await loadOrder(orderId);
  if (!order) return;
  await createNotification(order.user_id, { type: 'payment_refunded', title: 'Refund issued',
    message: `We refunded ${templates.naira(order.total_amount)} for order ${order.reference}.`, data: orderData(order) });
  sendEmailInBackground({ to: order.email, ...templates.refundIssuedEmail(order) });
});
