import * as orders from '../services/order.service.js';
import * as payments from '../services/payment.service.js';
import { isValidWebhookSignature } from '../services/paystack.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';
import { ok } from '../utils/response.js';

// POST /api/payments/initialize  { orderId }
export const initialize = asyncHandler(async (req, res) =>
  ok(res, await payments.initializePayment(req.user, req.valid.body.orderId)));

// POST /api/payments/verify  { reference }
// The shopper comes back from Paystack and the frontend calls this. The answer is decided
// by asking Paystack's server, never by anything the browser says.
export const verify = asyncHandler(async (req, res) => {
  const result = await payments.verifyPayment(req.user, req.valid.body.reference);
  const order = await orders.getOrder(req.user.id, result.order_id);
  const messages = {
    success: 'Payment confirmed. Thank you!',
    pending: 'We have not received your payment yet.',
    failed: 'The payment did not go through. You can try again.',
    needs_review: 'Your payment was received, but this order had already been cancelled. Our team will refund you.',
    refunded: 'This payment has already been refunded to you.',
  };
  const message = result.duplicate_charge
    ? 'Your order is paid. We noticed you were charged twice, and the extra payment will be refunded.'
    : messages[result.status];
  ok(res, { status: result.status, message, duplicate_charge: Boolean(result.duplicate_charge), order });
});

// POST /api/payments/webhook  (called by Paystack, not by browsers; no login)
// Protected by the signature: only someone holding our secret key can produce it.
export const webhook = asyncHandler(async (req, res) => {
  if (!isValidWebhookSignature(req.rawBody, req.get('x-paystack-signature'))) {
    logger.warn('Webhook rejected: bad signature');
    throw AppError.unauthorized('Invalid signature', 'INVALID_SIGNATURE');
  }

  const event = req.body;
  if (event?.event === 'charge.success' && event.data?.reference) {
    // We don't believe the payload either: processTransaction re-checks with Paystack.
    // If Paystack is unreachable this throws a 5xx, and Paystack will retry the webhook later.
    const result = await payments.processTransaction(String(event.data.reference));
    logger.info('Webhook processed', { reference: event.data.reference, outcome: result.status });
  } else {
    logger.info('Webhook ignored', { event: event?.event });
  }
  // 200 tells Paystack "got it, stop retrying" (also for events that are not ours).
  res.status(200).json({ received: true });
});
