import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function extractToken(req) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
}

// Ask Supabase to verify the JWT (signature, expiry, revoked sessions), then
// load the role from OUR profiles table. The role is never taken from the token
// or from anything the client sends.
async function resolveUser(token) {
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) throw AppError.unauthorized('Invalid or expired session', 'INVALID_TOKEN');

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, email, full_name, phone, avatar_url, role, is_active, created_at')
    .eq('id', data.user.id)
    .single();

  if (profileError || !profile) throw AppError.unauthorized('Account not found', 'ACCOUNT_NOT_FOUND');
  if (!profile.is_active) throw AppError.forbidden('This account has been deactivated', 'ACCOUNT_DISABLED');

  return { id: profile.id, email: data.user.email, role: profile.role, profile, token };
}

// Route needs a logged-in user. Sets req.user.
export const requireAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) throw AppError.unauthorized();
  req.user = await resolveUser(token);
  next();
});

// Route works for guests AND users (e.g. product pages). Bad tokens are treated as guest.
export const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = await resolveUser(token);
    } catch {
      req.user = undefined;
    }
  }
  next();
});

// Use AFTER requireAuth.
export const requireAdmin = (req, res, next) => {
  if (!req.user) return next(AppError.unauthorized());
  if (req.user.role !== 'admin') return next(AppError.forbidden('Administrator access required'));
  next();
};
