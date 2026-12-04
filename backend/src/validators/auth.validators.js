import { z } from 'zod';
import { phone } from './common.js';

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

// bcrypt (used by Supabase) ignores anything past 72 bytes, so cap it there.
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

const fullName = z.string().trim().min(2, 'Enter your full name').max(100);

export const registerSchema = z.object({
  fullName,
  email,
  password,
  phone: phone.optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(200),
});

export const refreshSchema = z.object({ refreshToken: z.string().min(10) });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ password });

export const updateMeSchema = z
  .object({
    fullName: fullName.optional(),
    phone: phone.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword: password,
});
export const changeEmailSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password to confirm').max(200),
});
