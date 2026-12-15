import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

const COLUMNS = 'id, full_name, email, phone, role, is_active, created_at';
const sanitize = (s = '') => s.replace(/[^\p{L}\p{N}\s@._+-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

// "Spent" = paid orders that were not cancelled.
function totals(orders) {
  const paid = orders.filter((o) => o.payment_status === 'success' && o.status !== 'cancelled');
  return {
    order_count: orders.filter((o) => o.status !== 'pending_payment' || o.payment_status === 'success').length,
    total_spent: paid.reduce((s, o) => s + Number(o.total_amount), 0),
  };
}

export async function listCustomers({ page, limit, search, status }) {
  let q = supabaseAdmin.from('profiles').select(COLUMNS, { count: 'exact' }).eq('role', 'customer');
  if (status === 'active') q = q.eq('is_active', true);
  if (status === 'inactive') q = q.eq('is_active', false);
  const term = sanitize(search);
  if (term) q = q.or(`full_name.ilike.*${term}*,email.ilike.*${term}*,phone.ilike.*${term}*`);
  const start = (page - 1) * limit;
  const { data, error, count } = await q.order('created_at', { ascending: false }).order('id').range(start, start + limit - 1);
  if (error && error.code !== 'PGRST103') throw error;
  const rows = data ?? [];
  const byUser = new Map();
  if (rows.length) {
    const { data: orders, error: ordersError } = await supabaseAdmin.from('orders')
      .select('user_id, status, payment_status, total_amount').in('user_id', rows.map((r) => r.id));
    if (ordersError) throw ordersError;
    for (const o of orders) byUser.set(o.user_id, [...(byUser.get(o.user_id) ?? []), o]);
  }
  return {
    items: rows.map((r) => ({ ...r, ...totals(byUser.get(r.id) ?? []) })),
    pagination: { page, limit, total: count ?? 0, totalPages: Math.ceil((count ?? 0) / limit) },
  };
}

export async function getCustomer(id) {
  const { data: profile, error } = await supabaseAdmin.from('profiles').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!profile) throw AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
  const [orders, addresses] = await Promise.all([
    supabaseAdmin.from('orders').select('id, reference, status, payment_status, total_amount, created_at').eq('user_id', id).order('created_at', { ascending: false }).limit(200),
    supabaseAdmin.from('addresses').select('id, label, recipient_name, phone, address_line, city, state, postal_code, is_default').eq('user_id', id).order('is_default', { ascending: false }),
  ]);
  if (orders.error) throw orders.error;
  if (addresses.error) throw addresses.error;
  return { ...profile, ...totals(orders.data), orders: orders.data.slice(0, 20), addresses: addresses.data };
}

// Deactivating blocks the account in OUR checks right away, and in Supabase too (login and refresh stop).
export async function setCustomerActive(adminId, id, isActive) {
  if (id === adminId) throw AppError.forbidden('You cannot deactivate your own account', 'CANNOT_DEACTIVATE_SELF');
  const { data: profile, error } = await supabaseAdmin.from('profiles').select('id, role').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!profile) throw AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
  if (profile.role === 'admin') throw AppError.forbidden('Administrator accounts cannot be deactivated here', 'CANNOT_DEACTIVATE_ADMIN');
  const { error: updateError } = await supabaseAdmin.from('profiles').update({ is_active: isActive }).eq('id', id);
  if (updateError) throw updateError;
  const { error: banError } = await supabaseAdmin.auth.admin.updateUserById(id, { ban_duration: isActive ? 'none' : '876000h' });
  if (banError) logger.warn('Could not update the Supabase ban status', { id, error: banError.message });
  return getCustomer(id);
}
