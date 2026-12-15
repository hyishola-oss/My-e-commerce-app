import { z } from 'zod';

const page = z.coerce.number().int().min(1).max(10_000).default(1);
const limit = (max = 50, dflt = 15) => z.coerce.number().int().min(1).max(max).default(dflt);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD');
const boolish = z.enum(['true', 'false']).transform((v) => v === 'true');
const ORDER_STATUSES = ['pending_payment', 'processing', 'confirmed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'success', 'failed', 'abandoned', 'refunded'];

export const adminOrderQuery = z.object({
  page, limit: limit(), search: z.string().trim().max(80).optional(),
  status: z.enum(ORDER_STATUSES).optional(), paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  from: day.optional(), to: day.optional(),
});
export const orderStatusBody = z.object({
  status: z.enum(['confirmed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled']),
  note: z.string().trim().max(500).optional(),
});
export const shippingBody = z.object({
  carrier: z.string().trim().max(80).nullable().optional(),
  trackingNumber: z.string().trim().max(100).nullable().optional(),
  estimatedDelivery: day.nullable().optional(),
}).refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export const adminPaymentQuery = z.object({
  page, limit: limit(), status: z.enum(PAYMENT_STATUSES).optional(), search: z.string().trim().max(80).optional(),
  attention: boolish.optional(),
});
export const customerQuery = z.object({
  page, limit: limit(), search: z.string().trim().max(80).optional(), status: z.enum(['all', 'active', 'inactive']).default('all'),
});
export const customerStatusBody = z.object({ isActive: z.boolean() });

const money = z.number().max(999_999_999).refine((v) => Math.round(v * 100) / 100 === v, 'Use at most 2 decimal places');
const dateTime = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Enter a valid date').transform((s) => new Date(s).toISOString());
const couponFields = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, 'Use 3 to 32 letters, numbers, - or _'),
  description: z.string().trim().max(200).nullable().optional(),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: money.refine((v) => v > 0, 'Must be greater than 0'),
  minPurchase: money.refine((v) => v >= 0, 'Cannot be negative').optional(),
  maxDiscount: money.refine((v) => v > 0, 'Must be greater than 0').nullable().optional(),
  usageLimit: z.number().int().min(1).max(10_000_000).nullable().optional(),
  perUserLimit: z.number().int().min(1).max(1000).nullable().optional(),
  firstOrderOnly: z.boolean().optional(),
  startsAt: dateTime.nullable().optional(),
  expiresAt: dateTime.nullable().optional(),
  isActive: z.boolean().optional(),
});
const couponChecks = (v, ctx) => {
  if (v.discountType === 'percentage' && v.discountValue !== undefined && v.discountValue > 100)
    ctx.addIssue({ code: 'custom', path: ['discountValue'], message: 'A percentage cannot be more than 100' });
  if (v.startsAt && v.expiresAt && new Date(v.expiresAt) <= new Date(v.startsAt))
    ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: 'The expiry date must be after the start date' });
};
export const createCouponSchema = couponFields.superRefine(couponChecks);
export const updateCouponSchema = couponFields.partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' }).superRefine(couponChecks);
export const couponQuery = z.object({
  page, limit: limit(), search: z.string().trim().max(40).optional(),
  status: z.enum(['all', 'active', 'inactive', 'expired']).default('all'),
});
