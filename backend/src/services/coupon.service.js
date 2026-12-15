import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { mapDbError } from '../utils/dbErrors.js';

const COLUMNS = 'id, code, description, discount_type, discount_value, min_purchase, max_discount, usage_limit, per_user_limit, ' +
  'first_order_only, used_count, starts_at, expires_at, is_active, created_at';
const FIELD_TO_COLUMN = {
  code: 'code', description: 'description', discountType: 'discount_type', discountValue: 'discount_value',
  minPurchase: 'min_purchase', maxDiscount: 'max_discount', usageLimit: 'usage_limit', perUserLimit: 'per_user_limit',
  firstOrderOnly: 'first_order_only', startsAt: 'starts_at', expiresAt: 'expires_at', isActive: 'is_active',
};
const toRow = (input) => Object.fromEntries(Object.entries(FIELD_TO_COLUMN).filter(([f]) => input[f] !== undefined).map(([f, c]) => [c, input[f]]));

// A readable state: what the admin wants to know at a glance.
const withState = (c) => {
  const now = Date.now();
  const state = !c.is_active ? 'inactive'
    : c.expires_at && Date.parse(c.expires_at) < now ? 'expired'
    : c.starts_at && Date.parse(c.starts_at) > now ? 'scheduled'
    : c.usage_limit && c.used_count >= c.usage_limit ? 'used_up' : 'live';
  return { ...c, state };
};

export async function listCoupons({ page, limit, search, status }) {
  let q = supabaseAdmin.from('coupons').select(COLUMNS, { count: 'exact' });
  const nowIso = new Date().toISOString();
  if (status === 'active') q = q.eq('is_active', true).or(`expires_at.is.null,expires_at.gte.${nowIso}`);
  if (status === 'inactive') q = q.eq('is_active', false);
  if (status === 'expired') q = q.lt('expires_at', nowIso);
  const term = (search ?? '').replace(/[^A-Za-z0-9_-]/g, '');
  if (term) q = q.ilike('code', `%${term}%`);
  const start = (page - 1) * limit;
  const { data, error, count } = await q.order('created_at', { ascending: false }).order('id').range(start, start + limit - 1);
  if (error && error.code !== 'PGRST103') throw error;
  return { items: (data ?? []).map(withState), pagination: { page, limit, total: count ?? 0, totalPages: Math.ceil((count ?? 0) / limit) } };
}

export async function createCoupon(input) {
  const { data, error } = await supabaseAdmin.from('coupons').insert(toRow(input)).select(COLUMNS).single();
  if (error) throw mapDbError(error);
  return withState(data);
}

export async function updateCoupon(id, input) {
  const { data: current, error: findError } = await supabaseAdmin.from('coupons').select(COLUMNS).eq('id', id).maybeSingle();
  if (findError) throw findError;
  if (!current) throw AppError.notFound('Coupon not found', 'COUPON_NOT_FOUND');
  // The request holds only the changed fields, so check the rules against the result of applying them.
  const merged = { ...current, ...toRow(input) };
  if (merged.discount_type === 'percentage' && Number(merged.discount_value) > 100) throw AppError.badRequest('A percentage cannot be more than 100', 'VALIDATION_ERROR');
  if (merged.starts_at && merged.expires_at && Date.parse(merged.expires_at) <= Date.parse(merged.starts_at)) throw AppError.badRequest('The expiry date must be after the start date', 'VALIDATION_ERROR');
  const { data, error } = await supabaseAdmin.from('coupons').update(toRow(input)).eq('id', id).select(COLUMNS).single();
  if (error) throw mapDbError(error);
  return withState(data);
}

export async function deleteCoupon(id) {
  const { data: current, error } = await supabaseAdmin.from('coupons').select('id, used_count').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!current) throw AppError.notFound('Coupon not found', 'COUPON_NOT_FOUND');
  if (current.used_count > 0) throw AppError.conflict('This coupon has been used. Deactivate it instead of deleting it.', 'COUPON_IN_USE');
  const { error: deleteError } = await supabaseAdmin.from('coupons').delete().eq('id', id);
  if (deleteError) throw deleteError;
}
