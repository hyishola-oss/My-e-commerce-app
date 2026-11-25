import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// Liveness: "is the process up?" Railway's health check points here.
router.get('/', (req, res) => {
  res.json({ status: 'ok', uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() });
});

// Readiness: "can it reach the database?"
router.get('/ready', asyncHandler(async (req, res) => {
  const { error } = await supabaseAdmin.from('categories').select('id', { head: true, count: 'exact' }).limit(1);
  if (error) throw new AppError(503, 'DB_UNAVAILABLE', 'Database is not reachable');
  res.json({ status: 'ready' });
}));

export default router;
