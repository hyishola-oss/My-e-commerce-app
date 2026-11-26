import rateLimit from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

const handler = (req, res, next) => next(AppError.tooManyRequests());
const base = { standardHeaders: 'draft-7', legacyHeaders: false, handler };

// Applied to everything under /api. The Paystack webhook is exempt so a burst of
// legitimate payment events can never be throttled (it is protected by signature checks).
export const apiLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 300,
  skip: (req) => req.path.startsWith('/payments/webhook'),
});

// Register / forgot-password / refresh
export const authLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 20 });

// Login: only FAILED attempts count, which slows password guessing.
export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
});

// Creating orders and starting payments: generous for humans, tight for scripts.
export const checkoutLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 40 });
