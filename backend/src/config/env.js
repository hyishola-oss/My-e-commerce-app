import 'dotenv/config';
import { z } from 'zod';

// Validate environment variables once at startup. If something is missing the
// server refuses to boot, which is far better than failing at 2am on first use.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  // Requests allowed per IP per 15 minutes across the whole API. Many customers on a mobile
  // network can share ONE IP address, so keep this generous; the sensitive endpoints
  // (login, register, checkout) have their own much stricter limits.
  API_RATE_LIMIT: z.coerce.number().int().min(10).default(600),
  FRONTEND_URL: z.string().min(1, 'FRONTEND_URL is required (comma-separated origins)'),
  // People often paste ".../rest/v1/" from the Supabase dashboard. Keep only the base
  // address (https://xxxx.supabase.co) so the client can add its own paths.
  SUPABASE_URL: z.string().trim().url().transform((u) => new URL(u).origin),
  SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  // Optional until the phases that need them
  PAYSTACK_SECRET_KEY: z.string().optional(),
  PAYSTACK_PUBLIC_KEY: z.string().optional(),
  PAYSTACK_BASE_URL: z.string().url().default('https://api.paystack.co'),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  RESEND_BASE_URL: z.string().url().default('https://api.resend.com'),
  SHOP_NAME: z.string().default('ShopHub'),
  // Where messages from the Contact page are delivered (your support inbox).
  CONTACT_EMAIL: z.string().email().optional(),
  // Optional: a discount code emailed to every NEW newsletter subscriber, e.g. WELCOME10.
  WELCOME_COUPON_CODE: z.string().trim().toUpperCase().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const e = parsed.data;

export const env = Object.freeze({
  ...e,
  isProd: e.NODE_ENV === 'production',
  allowedOrigins: e.FRONTEND_URL.split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean),
});
