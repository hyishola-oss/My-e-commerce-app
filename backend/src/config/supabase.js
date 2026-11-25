import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

// A server has no browser storage, so never persist or auto-refresh sessions.
const options = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
};

// Service-role client: bypasses RLS. Use only for trusted server-side work,
// and always scope queries by the verified req.user.id yourself.
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, options);

// Anon client for user-facing auth calls (signUp, signIn...). A NEW instance per
// call, so one visitor's session can never leak into another visitor's request.
export const createAnonClient = () => createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, options);

// Stateless anon client for PUBLIC reads (catalog). Because it has no user and no
// service role, Row Level Security is enforced by the database itself: even a bug
// in our filters could never expose an inactive product.
export const supabasePublic = createAnonClient();
