import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { sendEmail } from '../services/email.service.js';
import { contactEmail } from '../services/emailTemplates.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (req, res, next) => next(AppError.tooManyRequests('You have sent several messages recently. Please try again later.')),
});

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  subject: z.string().trim().max(150).optional(),
  message: z.string().trim().min(10, 'Please write a little more (at least 10 characters)').max(3000),
  website: z.string().max(200).optional(), // honeypot: real people never see or fill this field
});

// POST /api/contact   (public)
router.post('/', limiter, validate({ body: schema }), asyncHandler(async (req, res) => {
  const { website, ...form } = req.valid.body;
  if (website) return ok(res, { message: 'Thank you! We received your message.' }); // a bot filled the hidden field: pretend it worked
  if (!env.CONTACT_EMAIL) throw new AppError(503, 'CONTACT_UNAVAILABLE', 'Our contact form is not available right now. Please email us directly.');
  try {
    await sendEmail({ to: env.CONTACT_EMAIL, replyTo: form.email, ...contactEmail(form) });
  } catch {
    throw new AppError(502, 'CONTACT_FAILED', 'We could not send your message right now. Please try again or email us directly.');
  }
  ok(res, { message: 'Thank you! We received your message and will reply soon.' });
}));

export default router;
