import { supabaseAdmin } from '../config/supabase.js';

// Everything the overview page needs. One database function does the heavy lifting.
export async function dashboard() {
  const { data: stats, error } = await supabaseAdmin.rpc('admin_dashboard_stats');
  if (error) throw error;
  const [lowStock, toProcess] = await Promise.all([
    supabaseAdmin.from('products').select('id, name, slug, stock_quantity').eq('is_active', true).lte('stock_quantity', 5).order('stock_quantity').order('name').limit(8),
    supabaseAdmin.from('orders').select('id', { count: 'exact', head: true }).eq('payment_status', 'success').eq('status', 'processing'),
  ]);
  if (lowStock.error) throw lowStock.error;
  if (toProcess.error) throw toProcess.error;
  return { ...stats, low_stock: lowStock.data, orders_to_process: toProcess.count ?? 0 };
}
