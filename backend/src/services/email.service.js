import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

// The .env.example placeholders count as "not configured": the shop keeps working, emails are skipped.
export const emailConfigured = () =>
  Boolean(env.RESEND_API_KEY) && !env.RESEND_API_KEY.includes('xxxx') &&
  Boolean(env.EMAIL_FROM) && !env.EMAIL_FROM.includes('yourdomain');

async function post(message) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${env.RESEND_BASE_URL}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_FROM, to: [message.to], subject: message.subject, html: message.html, text: message.text,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Email provider answered ${res.status}`);
    return res.json().catch(() => ({}));
  } finally {
    clearTimeout(timer);
  }
}

// Sends one email and tells the caller if it failed (used where the person must know, like the contact form).
export async function sendEmail(message) {
  if (!emailConfigured()) {
    logger.info('Email skipped: sending is not configured', { to: message.to, subject: message.subject });
    return { skipped: true };
  }
  try {
    return await post(message);
  } catch (first) {
    await new Promise((r) => setTimeout(r, 1500));   // one retry covers a brief network hiccup
    try { return await post(message); } catch (second) {
      logger.error('Email failed', { to: message.to, subject: message.subject, error: second.message || first.message });
      throw second;
    }
  }
}

// For everything else (order updates etc.): never make the customer wait for, or fail because of, an email.
export function sendEmailInBackground(message) {
  sendEmail(message).catch(() => {}); // already logged inside sendEmail
}
