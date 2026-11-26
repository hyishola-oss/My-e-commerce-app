import { z } from 'zod';
import { phone, stateName, uuid } from './common.js';

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

const addressInput = z.object({
  addressLine: z.string().trim().min(5, 'Enter the full street address').max(250),
  city: z.string().trim().min(2).max(100),
  state: stateName,
  postalCode: z.string().trim().regex(/^[0-9A-Za-z -]{3,10}$/, 'Enter a valid postal code').nullable().optional(),
  instructions: z.string().trim().max(300).nullable().optional(),
});

// Note what is NOT here: prices, totals, delivery fee, discount amounts. The server
// works all of those out itself, so there is nothing for a tamperer to change.
export const createOrderSchema = z
  .object({
    customerName: z.string().trim().min(2, 'Enter your full name').max(100),
    email,
    phone,
    addressId: uuid.optional(),
    address: addressInput.optional(),
    couponCode: z.string().trim().max(40).optional(),
  })
  .refine((v) => v.addressId || v.address, { message: 'Provide a saved addressId or a delivery address', path: ['address'] });

export const orderIdParam = z.object({ id: uuid });
export const trackParam = z.object({
  reference: z.string().trim().toUpperCase().regex(/^ORD-\d{6}-[A-F0-9]{8}$/, 'Invalid order reference'),
});
export const orderListQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['pending_payment', 'processing', 'confirmed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled']).optional(),
});

export const initializePaymentSchema = z.object({ orderId: uuid });
export const verifyPaymentSchema = z.object({
  reference: z.string().trim().min(5).max(100).regex(/^[A-Za-z0-9._=-]+$/, 'Invalid reference'),
});
