import { z } from 'zod';
import { emptyToUndefined, phone, stateName, uuid } from './common.js';

const quantity = z.number().int().min(1, 'Quantity must be at least 1').max(100, 'Quantity cannot exceed 100');

// ---------- cart ----------
// coupon + state are optional on EVERY cart call, so the totals always match what the
// shopper sees in the cart (the frontend keeps sending the coupon they applied).
export const cartQuery = z.object({
  coupon: emptyToUndefined(z.string().trim().max(40).optional()),
  state: emptyToUndefined(stateName.optional()),
});
export const cartItemParams = z.object({ itemId: uuid });
export const addToCartSchema = z.object({ productId: uuid, quantity: quantity.default(1) });
export const updateCartItemSchema = z.object({ quantity });
export const mergeCartSchema = z.object({
  items: z.array(z.object({ productId: uuid, quantity })).max(50),
});

// ---------- wishlist ----------
export const addToWishlistSchema = z.object({ productId: uuid });
// :itemId may be the wishlist item's id OR the product's id (both are UUIDs)
export const wishlistParams = z.object({ itemId: uuid });
export const moveToCartSchema = z.object({ quantity: quantity.default(1) });

// ---------- addresses ----------
const addressFields = z.object({
  label: z.string().trim().min(1).max(40).default('Home'),
  recipientName: z.string().trim().min(2, 'Enter the recipient name').max(100),
  phone,
  addressLine: z.string().trim().min(5, 'Enter the full street address').max(250),
  city: z.string().trim().min(2).max(100),
  state: stateName,
  postalCode: z.string().trim().regex(/^[0-9A-Za-z -]{3,10}$/, 'Enter a valid postal code').nullable().optional(),
  instructions: z.string().trim().max(300).nullable().optional(),
  isDefault: z.boolean().optional(),
});
export const createAddressSchema = addressFields;
export const updateAddressSchema = addressFields
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });
export const addressParams = z.object({ id: uuid });
