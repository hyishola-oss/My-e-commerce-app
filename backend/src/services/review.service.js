import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// "Adaeze Okonkwo" -> "Adaeze O."  (we never show full names or emails publicly)
export function publicName(fullName) {
  const parts = String(fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Customer';
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

async function resolveProduct(ref) {
  const { data, error } = await supabaseAdmin
    .from('products').select('id, is_active').eq(UUID_RE.test(ref) ? 'id' : 'slug', ref).maybeSingle();
  if (error) throw error;
  if (!data || !data.is_active) throw AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
  return data.id;
}

// Only customers whose order for this product was PAID (and not cancelled) may review it.
export async function hasPurchased(userId, productId) {
  const { data: orders, error } = await supabaseAdmin
    .from('orders').select('id').eq('user_id', userId).eq('payment_status', 'success').neq('status', 'cancelled').limit(1000);
  if (error) throw error;
  if (!orders.length) return false;
  const { count, error: itemError } = await supabaseAdmin
    .from('order_items').select('id', { count: 'exact', head: true })
    .eq('product_id', productId).in('order_id', orders.map((o) => o.id));
  if (itemError) throw itemError;
  return count > 0;
}

export async function listReviews(ref, { page, limit }, user) {
  const productId = await resolveProduct(ref);
  const from = (page - 1) * limit;

  const [{ data: rows, error, count }, { data: ratings, error: ratingsError }] = await Promise.all([
    supabaseAdmin.from('product_reviews')
      .select('id, rating, title, comment, created_at, user_id, author:profiles(full_name)', { count: 'exact' })
      .eq('product_id', productId).order('created_at', { ascending: false }).order('id').range(from, from + limit - 1),
    supabaseAdmin.from('product_reviews').select('rating').eq('product_id', productId).limit(10000),
  ]);
  if (ratingsError) throw ratingsError;
  if (error && error.code !== 'PGRST103') throw error;

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of ratings) distribution[r.rating]++;
  const total = ratings.length;
  const average = total ? Math.round((ratings.reduce((s, r) => s + r.rating, 0) / total) * 10) / 10 : 0;

  let viewer = null;
  if (user) {
    const mine = (rows ?? []).find((r) => r.user_id === user.id) ?? (await supabaseAdmin
      .from('product_reviews').select('id, rating, title, comment, created_at').eq('product_id', productId).eq('user_id', user.id).maybeSingle()).data;
    viewer = {
      has_reviewed: Boolean(mine),
      can_review: Boolean(mine) || (await hasPurchased(user.id, productId)),
      my_review: mine ? { id: mine.id, rating: mine.rating, title: mine.title, comment: mine.comment } : null,
    };
  }

  return {
    items: (rows ?? []).map((r) => ({
      id: r.id, rating: r.rating, title: r.title, comment: r.comment, created_at: r.created_at,
      author: publicName(r.author?.full_name), verified: true, mine: user ? r.user_id === user.id : false,
    })),
    pagination: { page, limit, total: count ?? total, totalPages: Math.ceil((count ?? total) / limit) },
    summary: { average, count: total, distribution },
    viewer,
  };
}

export async function saveReview(ref, user, input) {
  const productId = await resolveProduct(ref);
  if (!(await hasPurchased(user.id, productId))) {
    throw AppError.forbidden('Only customers who bought this product can review it', 'NOT_PURCHASED');
  }
  const { data: existing, error } = await supabaseAdmin
    .from('product_reviews').select('id').eq('product_id', productId).eq('user_id', user.id).maybeSingle();
  if (error) throw error;

  const row = { rating: input.rating, title: input.title ?? null, comment: input.comment ?? null };
  const query = existing
    ? supabaseAdmin.from('product_reviews').update(row).eq('id', existing.id)
    : supabaseAdmin.from('product_reviews').insert({ ...row, product_id: productId, user_id: user.id });
  const { data, error: saveError } = await query.select('id, rating, title, comment, created_at').single();
  if (saveError) throw saveError;
  return { review: data, created: !existing };
}

export async function deleteMyReview(ref, user) {
  const productId = await resolveProduct(ref);
  const { data, error } = await supabaseAdmin
    .from('product_reviews').delete().eq('product_id', productId).eq('user_id', user.id).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('You have not reviewed this product', 'REVIEW_NOT_FOUND');
}
