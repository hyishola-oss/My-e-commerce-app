import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { fromMinor, toMinor } from '../utils/money.js';
import { randomSuffix } from '../utils/slugify.js';
import { notifyOrderPaid, notifyRefundNeeded } from './notification.service.js';
import * as paystack from './paystack.service.js';

const frontendUrl = env.allowedOrigins[0];

// ---------- 1. start a payment ----------
export async function initializePayment(user, orderId) {
  const { data: order, error } = await supabaseAdmin
    .from('orders')
    .select('id, reference, status, payment_status, email, total_amount, items:order_items(product_id, product_name, quantity)')
    .eq('id', orderId).eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  if (!order) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  if (order.status === 'cancelled') throw AppError.conflict('This order was cancelled', 'ORDER_CANCELLED');
  if (order.payment_status === 'success') throw AppError.conflict('This order is already paid', 'ALREADY_PAID');

  // Stock may have changed since the order was created: don't take money for what we can't ship.
  const ids = order.items.map((i) => i.product_id).filter(Boolean);
  const { data: products, error: stockError } = await supabaseAdmin
    .from('products').select('id, stock_quantity, is_active').in('id', ids);
  if (stockError) throw stockError;
  const byId = new Map(products.map((p) => [p.id, p]));
  for (const item of order.items) {
    const p = byId.get(item.product_id);
    if (!p || !p.is_active || p.stock_quantity < item.quantity) {
      throw AppError.conflict(`"${item.product_name}" is no longer available in the quantity you ordered`, 'INSUFFICIENT_STOCK');
    }
  }

  // The amount comes from OUR order row, never from the request.
  const amountKobo = toMinor(order.total_amount);
  if (amountKobo <= 0) throw AppError.badRequest('This order has nothing to pay', 'NOTHING_TO_PAY');

  // A fresh reference per attempt (Paystack refuses to reuse one).
  const reference = `PSK-${order.reference.slice(4)}-${randomSuffix()}`;
  const { data: payment, error: insertError } = await supabaseAdmin.from('payments')
    .insert({ order_id: order.id, user_id: user.id, reference, amount: order.total_amount, currency: 'NGN' })
    .select('id').single();
  if (insertError) throw insertError;

  try {
    const tx = await paystack.initializeTransaction({
      email: order.email,
      amountKobo,
      reference,
      callbackUrl: `${frontendUrl}/checkout/verify`,
      metadata: { order_id: order.id, order_reference: order.reference },
    });
    await supabaseAdmin.from('payments')
      .update({ access_code: tx.access_code, authorization_url: tx.authorization_url }).eq('id', payment.id);
    return {
      reference,
      authorization_url: tx.authorization_url,
      access_code: tx.access_code,
      public_key: env.PAYSTACK_PUBLIC_KEY ?? null,
      amount: order.total_amount,
    };
  } catch (err) {
    // No dangling "pending" row for a payment that never started.
    await supabaseAdmin.from('payments').delete().eq('id', payment.id);
    throw err;
  }
}

// ---------- 2. decide what really happened (shared by verify AND webhook) ----------
async function markFailed(payment, tx, note) {
  await supabaseAdmin.from('payments')
    .update({ status: 'failed', gateway_response: note ?? tx.gateway_response ?? 'Payment failed', channel: tx.channel ?? null, raw_response: tx })
    .eq('id', payment.id).not('status', 'in', '(success,refunded)');
  await supabaseAdmin.from('orders')
    .update({ payment_status: 'failed' }).eq('id', payment.order_id).not('payment_status', 'in', '(success,refunded)');
}

export async function processTransaction(reference) {
  const { data: payment, error } = await supabaseAdmin
    .from('payments')
    .select('id, order_id, user_id, status, order:orders(total_amount)')
    .eq('reference', reference).maybeSingle();
  if (error) throw error;
  if (!payment) return { status: 'unknown_reference' };
  if (payment.status === 'success') return { status: 'success', order_id: payment.order_id, already_processed: true };
  // A refund is final: never re-verify it, or a repeated confirmation could undo the refund record.
  if (payment.status === 'refunded') return { status: 'refunded', order_id: payment.order_id, already_processed: true };

  // Never trust the browser or the webhook body about money: ask Paystack's server.
  const tx = await paystack.verifyTransaction(reference);

  if (tx.status === 'success') {
    // The amount Paystack really charged must equal what OUR order says it costs.
    if (tx.amount !== toMinor(payment.order.total_amount) || tx.currency !== 'NGN') {
      logger.error('PAYMENT_AMOUNT_MISMATCH', { reference, paidKobo: tx.amount, expected: payment.order.total_amount, currency: tx.currency });
      await markFailed(payment, tx, `Amount mismatch: paid ${tx.amount} kobo ${tx.currency}`);
      return { status: 'failed', order_id: payment.order_id, reason: 'amount_mismatch' };
    }

    // One atomic, row-locked database function does the rest (idempotent).
    const { data: result, error: rpcError } = await supabaseAdmin.rpc('finalize_paid_order', {
      p_order_id: payment.order_id, p_reference: reference, p_amount: fromMinor(tx.amount),
      p_channel: tx.channel ?? null, p_gateway_response: tx.gateway_response ?? null, p_raw: tx,
    });
    if (rpcError) throw rpcError;

    // "Already processed" is normal when the SAME payment is confirmed twice (verify + webhook).
    // But if THIS reference is not the one recorded as successful, the order was paid by a
    // different attempt (e.g. two browser tabs) and the customer has been charged twice.
    if (result.already_processed) {
      const { data: mine } = await supabaseAdmin
        .from('payments').select('status').eq('reference', reference).maybeSingle();
      if (mine && mine.status !== 'success') {
        logger.error('DUPLICATE_PAYMENT: order already paid, this extra charge needs a refund', {
          reference, orderId: payment.order_id, amountKobo: tx.amount,
        });
        await supabaseAdmin.from('payments').update({
          status: 'failed',
          gateway_response: 'Duplicate charge: the order was already paid by another payment. Refund required.',
          channel: tx.channel ?? null,
          raw_response: tx,
        }).eq('reference', reference);
        return { status: 'success', order_id: payment.order_id, already_processed: true, duplicate_charge: true };
      }
    }

    if (result.needs_refund) {
      logger.error('PAID_FOR_CANCELLED_ORDER: refund needed', { reference, orderId: payment.order_id });
      await notifyRefundNeeded(payment.order_id);
      return { status: 'needs_review', order_id: payment.order_id };
    }
    if (result.oversold?.length) {
      logger.warn('OVERSOLD: paid order exceeded stock, needs attention', { orderId: payment.order_id, items: result.oversold });
    }
    if (!result.already_processed) await notifyOrderPaid(payment.order_id);
    return { status: 'success', order_id: payment.order_id, already_processed: result.already_processed };
  }

  if (tx.status === 'failed' || tx.status === 'reversed') {
    await markFailed(payment, tx);
    return { status: 'failed', order_id: payment.order_id };
  }

  // "abandoned", "ongoing", "pending", "processing", "queued": the customer may still be paying.
  return { status: 'pending', order_id: payment.order_id };
}

// ---------- 3. the customer returns from Paystack ----------
export async function verifyPayment(user, reference) {
  const { data: payment, error } = await supabaseAdmin
    .from('payments').select('id').eq('reference', reference).eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  if (!payment) throw AppError.notFound('Payment not found', 'PAYMENT_NOT_FOUND'); // also hides other people's payments
  return processTransaction(reference);
}
