import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const TIMEOUT_MS = 15_000;

// The .env.example placeholder ("sk_test_xxxx...") counts as "not configured".
const isConfigured = () => Boolean(env.PAYSTACK_SECRET_KEY) && !env.PAYSTACK_SECRET_KEY.includes('xxxx');

async function request(path, { method = 'GET', body } = {}) {
  if (!isConfigured()) {
    throw new AppError(503, 'PAYMENTS_NOT_CONFIGURED', 'Online payments are not available right now');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${env.PAYSTACK_BASE_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.status) {
      throw new AppError(502, 'PAYSTACK_ERROR', json?.message ?? 'The payment provider returned an error');
    }
    return json.data;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(502, 'PAYSTACK_UNREACHABLE', 'Could not reach the payment provider. Please try again.');
  } finally {
    clearTimeout(timer);
  }
}

// amountKobo must be an integer: Paystack counts money in kobo (1 NGN = 100 kobo).
export const initializeTransaction = ({ email, amountKobo, reference, callbackUrl, metadata }) =>
  request('/transaction/initialize', {
    method: 'POST',
    body: { email, amount: amountKobo, currency: 'NGN', reference, callback_url: callbackUrl, metadata },
  });

// The ONLY trustworthy answer to "was this paid?": ask Paystack's server directly.
export const verifyTransaction = (reference) =>
  request(`/transaction/verify/${encodeURIComponent(reference)}`);

// Paystack signs the exact raw bytes of each webhook with HMAC-SHA512 using our secret key.
export function isValidWebhookSignature(rawBody, signature) {
  if (!rawBody || !signature || !isConfigured()) return false;
  const expected = createHmac('sha512', env.PAYSTACK_SECRET_KEY).update(rawBody).digest();
  const received = Buffer.from(String(signature), 'hex');
  // timingSafeEqual compares in constant time, so an attacker can't guess the signature
  // byte by byte from how quickly we answer. It throws on different lengths, hence the check.
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export const paymentsConfigured = isConfigured;
