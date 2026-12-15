import { AppError } from './AppError.js';

// Translate Postgres error codes into friendly API errors. Anything unrecognised
// is returned unchanged and becomes a generic 500 (details only go to the logs).
export function mapDbError(error) {
  const text = `${error?.message ?? ''} ${error?.details ?? ''}`;
  switch (error?.code) {
    case '23505': // unique_violation
      if (text.includes('coupons_code')) return AppError.conflict('A coupon with that code already exists', 'COUPON_CODE_TAKEN');
      if (text.includes('slug')) return AppError.conflict('That slug is already in use', 'SLUG_TAKEN');
      if (text.includes('sku')) return AppError.conflict('That SKU is already in use', 'SKU_TAKEN');
      return AppError.conflict('A record with those details already exists');
    case '23503': // foreign_key_violation
      return AppError.badRequest('A referenced record does not exist', 'INVALID_REFERENCE');
    case '23514': // check_violation
      return AppError.badRequest('A value is outside the allowed range', 'CHECK_VIOLATION');
    default:
      return error;
  }
}

export const isUniqueViolation = (error, column) =>
  error?.code === '23505' && `${error.message} ${error.details ?? ''}`.includes(column);
