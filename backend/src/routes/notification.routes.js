import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import { idParam } from '../validators/catalog.validators.js';

const router = Router();
router.use(requireAuth);

const listQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(10),
  unread: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});
const COLUMNS = 'id, type, title, message, data, is_read, created_at';

// Every query is scoped by user_id: nobody can see or touch another customer's notifications.
const unreadCount = async (userId) => {
  const { count, error } = await supabaseAdmin
    .from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false);
  if (error) throw error;
  return count ?? 0;
};

router.get('/', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { page, limit, unread } = req.valid.query;
  let q = supabaseAdmin.from('notifications').select(COLUMNS, { count: 'exact' }).eq('user_id', req.user.id);
  if (unread) q = q.eq('is_read', false);
  const from = (page - 1) * limit;
  const { data, error, count } = await q.order('created_at', { ascending: false }).order('id').range(from, from + limit - 1);
  if (error && error.code !== 'PGRST103') throw error;
  ok(res, {
    items: data ?? [],
    unread_count: await unreadCount(req.user.id),
    pagination: { page, limit, total: count ?? 0, totalPages: Math.ceil((count ?? 0) / limit) },
  });
}));

router.post('/read-all', asyncHandler(async (req, res) => {
  const { error } = await supabaseAdmin.from('notifications').update({ is_read: true }).eq('user_id', req.user.id).eq('is_read', false);
  if (error) throw error;
  ok(res, { unread_count: 0 });
}));

router.post('/:id/read', validate({ params: idParam }), asyncHandler(async (req, res) => {
  const { data, error } = await supabaseAdmin.from('notifications')
    .update({ is_read: true }).eq('id', req.valid.params.id).eq('user_id', req.user.id).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Notification not found', 'NOTIFICATION_NOT_FOUND');
  ok(res, { unread_count: await unreadCount(req.user.id) });
}));

router.delete('/:id', validate({ params: idParam }), asyncHandler(async (req, res) => {
  const { data, error } = await supabaseAdmin.from('notifications')
    .delete().eq('id', req.valid.params.id).eq('user_id', req.user.id).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Notification not found', 'NOTIFICATION_NOT_FOUND');
  ok(res, { unread_count: await unreadCount(req.user.id) });
}));

export default router;
