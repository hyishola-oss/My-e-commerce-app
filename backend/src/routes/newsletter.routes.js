import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';

const router = Router();
const subscribeSchema = z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254) });

// POST /api/newsletter/subscribe  { email }   (public)
router.post('/subscribe', authLimiter, validate({ body: subscribeSchema }), asyncHandler(async (req, res) => {
  const { error } = await supabaseAdmin.from('newsletter_subscribers').insert({ email: req.valid.body.email });
  // 23505 = already subscribed. We answer exactly the same, so nobody can use this form
  // to find out which email addresses are on our list.
  if (error && error.code !== '23505') {
    if (error.code === '23514') throw AppError.badRequest('Enter a valid email address', 'INVALID_EMAIL');
    throw error;
  }
  ok(res, { message: "You're subscribed. Thank you!" });
}));

export default router;
