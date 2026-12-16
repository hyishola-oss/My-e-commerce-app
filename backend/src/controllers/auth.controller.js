import { env } from '../config/env.js';
import { createAnonClient, supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notifyWelcome } from '../services/notification.service.js';
import { ok } from '../utils/response.js';

const PROFILE_COLUMNS = 'id, email, full_name, phone, avatar_url, role, is_active, created_at';
const frontendUrl = env.allowedOrigins[0];

const shapeSession = (s) => ({
  accessToken: s.access_token,
  refreshToken: s.refresh_token,
  expiresAt: s.expires_at,
  expiresIn: s.expires_in,
});

// POST /api/auth/register
export const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, phone } = req.valid.body;

  // The signup trigger in the database creates the profile, cart and wishlist.
  const { data, error } = await createAnonClient().auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, phone: phone ?? null },
      emailRedirectTo: `${frontendUrl}/login`,
    },
  });

  if (error) {
    if (error.code === 'over_email_send_rate_limit' || error.status === 429) {
      throw AppError.tooManyRequests('Too many sign-up emails sent. Please wait a few minutes.');
    }
    if (error.status && error.status < 500) throw AppError.badRequest(error.message, 'SIGNUP_FAILED');
    throw error;
  }

  // Supabase returns an empty identities list when the email already had an account.
  // Only brand-new accounts get a welcome message (otherwise we'd be emailing existing users).
  if (data?.user?.identities?.length > 0) {
    await notifyWelcome({ id: data.user.id, email: data.user.email ?? email, fullName });
  }

  // Same response whether or not the email already exists (prevents account enumeration).
  ok(res, { message: 'Account created. Check your email to verify your address, then log in.' }, 201);
});

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.valid.body;
  const { data, error } = await createAnonClient().auth.signInWithPassword({ email, password });

  if (error) {
    if (error.code === 'email_not_confirmed') {
      throw AppError.forbidden('Please verify your email address before logging in', 'EMAIL_NOT_VERIFIED');
    }
    if (error.code === 'user_banned') throw AppError.forbidden('This account has been deactivated', 'ACCOUNT_DISABLED');
    if (error.status && error.status >= 500) throw error;
    // Deliberately vague: don't reveal whether the email exists.
    throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles').select(PROFILE_COLUMNS).eq('id', data.user.id).single();
  if (profileError || !profile) throw AppError.unauthorized('Account not found', 'ACCOUNT_NOT_FOUND');
  if (!profile.is_active) throw AppError.forbidden('This account has been deactivated', 'ACCOUNT_DISABLED');

  ok(res, { user: profile, session: shapeSession(data.session) });
});

// POST /api/auth/refresh
export const refresh = asyncHandler(async (req, res) => {
  const { data, error } = await createAnonClient().auth.refreshSession({
    refresh_token: req.valid.body.refreshToken,
  });
  if (error || !data.session) throw AppError.unauthorized('Session expired. Please log in again.', 'SESSION_EXPIRED');
  ok(res, { session: shapeSession(data.session) });
});

// POST /api/auth/logout  (ends only this device's session)
export const logout = asyncHandler(async (req, res) => {
  await supabaseAdmin.auth.admin.signOut(req.user.token, 'local');
  ok(res, { message: 'Logged out' });
});

// The token was already verified by Supabase (requireAuth). Here we only read its "amr" claim:
// the list of ways the session was created ("password", "otp", "recovery"...).
function isResetSession(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    const methods = (payload.amr ?? []).map((a) => (typeof a === 'string' ? a : a.method));
    return !methods.includes('password') && (methods.includes('recovery') || methods.includes('otp'));
  } catch {
    return false;
  }
}

// POST /api/auth/forgot-password
export const forgotPassword = asyncHandler(async (req, res) => {
  await createAnonClient().auth.resetPasswordForEmail(req.valid.body.email, {
    redirectTo: `${frontendUrl}/reset-password`,
  });
  // Always the same answer, so attackers can't discover which emails are registered.
  ok(res, { message: 'If that email is registered, a reset link has been sent.' });
});

// POST /api/auth/reset-password
// The reset link signs the user in with a short-lived recovery token; the frontend
// sends that token as the Bearer token here along with the new password.
export const resetPassword = asyncHandler(async (req, res) => {
  // Without this check ANY logged-in session could set a new password here and skip the
  // "current password" question of change-password. A session created by the e-mailed reset
  // link is not a password login, so a session that came from a password login is refused.
  if (!isResetSession(req.user.token)) {
    throw AppError.forbidden('Please use the link in your password reset email.', 'NOT_A_RESET_SESSION');
  }
  const { error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
    password: req.valid.body.password,
  });
  if (error) {
    if (error.status && error.status < 500) throw AppError.badRequest(error.message, 'PASSWORD_UPDATE_FAILED');
    throw error;
  }
  ok(res, { message: 'Password updated. Please log in with your new password.' });
});

// GET /api/auth/me
export const me = asyncHandler(async (req, res) => {
  ok(res, { user: req.user.profile });
});

// PATCH /api/auth/me
// Only name and phone here. Email changes go through Supabase's confirmation flow
// on the frontend (supabase.auth.updateUser({ email })); a database trigger then
// keeps profiles.email in sync.
export const updateMe = asyncHandler(async (req, res) => {
  const { fullName, phone } = req.valid.body;
  const changes = {};
  if (fullName !== undefined) changes.full_name = fullName;
  if (phone !== undefined) changes.phone = phone;

  const { data, error } = await supabaseAdmin
    .from('profiles').update(changes).eq('id', req.user.id).select(PROFILE_COLUMNS).single();
  if (error) throw error;

  ok(res, { user: data });
});

// Confirm the person at the keyboard really knows the password (used before sensitive changes).
async function assertCurrentPassword(email, password) {
  const { error } = await createAnonClient().auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status && error.status >= 500) throw error;
    throw AppError.badRequest('That password is not correct', 'WRONG_PASSWORD');
  }
}

// POST /api/auth/change-password  { currentPassword, newPassword }
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.valid.body;
  await assertCurrentPassword(req.user.email, currentPassword);
  const { error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, { password: newPassword });
  if (error) {
    if (error.status && error.status < 500) throw AppError.badRequest(error.message, 'PASSWORD_UPDATE_FAILED');
    throw error;
  }
  ok(res, { message: 'Your password has been changed.' });
});

// POST /api/auth/change-email  { email, password }
// Supabase emails a confirmation link; the address only changes once it is clicked, and a
// database trigger then copies the new address into profiles.email.
export const changeEmail = asyncHandler(async (req, res) => {
  const { email, password } = req.valid.body;
  if (email === req.user.email) throw AppError.badRequest('That is already your email address', 'SAME_EMAIL');
  await assertCurrentPassword(req.user.email, password);

  const response = await fetch(
    `${env.SUPABASE_URL}/auth/v1/user?redirect_to=${encodeURIComponent(`${frontendUrl}/account/profile`)}`,
    {
      method: 'PUT',
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${req.user.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }
  );
  if (!response.ok) {
    if (response.status >= 500) throw new Error(`Supabase email change failed (${response.status})`);
    throw AppError.badRequest("That email address can't be used", 'EMAIL_CHANGE_FAILED');
  }
  ok(res, { message: `We sent a confirmation link to ${email}. Your email changes once you click it.` });
});
