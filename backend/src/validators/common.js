import { z } from 'zod';
import { normalizeState } from '../config/delivery.js';

export const uuid = z.string().uuid('Invalid id');

// People type "+234 801 234 5678" or "0801-234-5678". Strip spaces and hyphens first,
// then require 7-15 digits (optionally starting with +). The clean form is what we store.
export const phone = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^\+?[0-9]{7,15}$/, 'Enter a valid phone number'));

// Accepts "lagos", "FCT", "Akwa-Ibom"... and outputs the official state name.
export const stateName = z
  .string()
  .trim()
  .max(40)
  .transform((value, ctx) => {
    const state = normalizeState(value);
    if (!state) {
      ctx.addIssue({ code: 'custom', message: 'Select a valid Nigerian state' });
      return z.NEVER;
    }
    return state;
  });

// "?state=" (empty) should mean "not provided", not "invalid".
export const emptyToUndefined = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema);
