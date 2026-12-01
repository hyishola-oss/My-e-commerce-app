import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const handler = (req, res, next) => next(AppError.tooManyRequests());
const base = { standardHeaders: 'draft-7', legacyHeaders: false, handler };

// Applied to everything under /api. The Paystack webhook is exempt so a burst of
// legitimate payment events can never be throttled (it is protected by signature checks).
export const apiLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: env.API_RATE_LIMIT,
  skip: (req) => req.path.startsWith('/payments/webhook'),
});

// Register / forgot-password / reset-password / newsletter: strict, these can be abused.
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

// Refreshing a login happens about once an hour per customer, and it already requires a valid
// secret token, so it doesn't need the strict limit above. Many customers can share one IP
// (mobile networks), so this is deliberately generous.
export const refreshLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 200 });
