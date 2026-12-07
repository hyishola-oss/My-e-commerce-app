import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { sendEmailInBackground } from '../services/email.service.js';
import { newsletterEmail } from '../services/emailTemplates.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import { isValidUnsubscribeToken, unsubscribeUrl } from '../utils/unsubscribeToken.js';

const router = Router();
const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

// POST /api/newsletter/subscribe  { email }   (public)
router.post('/subscribe', authLimiter, validate({ body: z.object({ email }) }), asyncHandler(async (req, res) => {
  const address = req.valid.body.email;
  const { error } = await supabaseAdmin.from('newsletter_subscribers').insert({ email: address });
  let welcome = !error;
  if (error) {
    if (error.code === '23514') throw AppError.badRequest('Enter a valid email address', 'INVALID_EMAIL');
    if (error.code !== '23505') throw error;
    // Already on the list. If they had unsubscribed, this signs them up again.
    const { data } = await supabaseAdmin.from('newsletter_subscribers')
      .update({ is_active: true }).eq('email', address).eq('is_active', false).select('id');
    welcome = (data?.length ?? 0) > 0;
  }
  // The welcome email (with the discount code, if you set WELCOME_COUPON_CODE) goes to NEW subscribers only.
  if (welcome) sendEmailInBackground({ to: address, ...newsletterEmail({ code: env.WELCOME_COUPON_CODE, unsubscribeUrl: unsubscribeUrl(address) }) });
  // Same answer in every case, so this form can't be used to discover who is subscribed.
  ok(res, { message: "You're subscribed. Thank you!" });
}));

// POST /api/newsletter/unsubscribe  { email, token }   (the link in every newsletter email)
router.post('/unsubscribe', authLimiter, validate({ body: z.object({ email, token: z.string().min(10).max(200) }) }), asyncHandler(async (req, res) => {
  const { email: address, token } = req.valid.body;
  if (!isValidUnsubscribeToken(address, token)) throw AppError.badRequest('This unsubscribe link is not valid', 'INVALID_TOKEN');
  const { error } = await supabaseAdmin.from('newsletter_subscribers').update({ is_active: false }).eq('email', address);
  if (error) throw error;
  ok(res, { message: 'You have been unsubscribed.' });
}));

export default router;
