import axios from 'axios';
import { clearTokens, getTokens, setTokens } from './tokens';

const baseURL = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/$/, '');

export const api = axios.create({ baseURL, timeout: 20000 });

// ---- one clean error type for the whole app ----
export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function toApiError(error) {
  if (error instanceof ApiError) return error;
  const body = error.response?.data?.error;
  if (body) return new ApiError(body.message, { status: error.response.status, code: body.code, details: body.details });
  if (error.code === 'ECONNABORTED') return new ApiError('The request took too long. Please try again.', { code: 'TIMEOUT' });
  if (axios.isCancel(error)) return new ApiError('Request cancelled', { code: 'CANCELLED' });
  return new ApiError('Cannot reach the server. Check your internet connection and try again.', { code: 'NETWORK' });
}

// authStore registers a function here so a dead session logs the user out of the UI too.
let onSessionExpired = () => {};
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn; };

api.interceptors.request.use((config) => {
  const tokens = getTokens();
  if (tokens?.accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  return config;
});

// If many requests fail at once because the access token expired, refresh ONCE and share the result.
let refreshing = null;
async function refreshSession() {
  const tokens = getTokens();
  if (!tokens?.refreshToken) throw new Error('no refresh token');
  // plain axios (not `api`) so this call can't trigger the interceptor again
  const { data } = await axios.post(`${baseURL}/auth/refresh`, { refreshToken: tokens.refreshToken });
  setTokens(data.data.session);
  return data.data.session.accessToken;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthCall = /\/auth\/(login|register|refresh|forgot-password|reset-password)/.test(original?.url ?? '');
    const hadSession = Boolean(getTokens()?.refreshToken);

    if (error.response?.status === 401 && hadSession && !original._retried && !isAuthCall) {
      original._retried = true;

      // This request may have been sent with a token that ANOTHER request has since replaced
      // (it just took longer to fail). Then there's nothing to refresh: retry with the new token.
      const sentWith = original.headers?.Authorization;
      const current = getTokens()?.accessToken;
      if (current && sentWith && sentWith !== `Bearer ${current}`) {
        original.headers.Authorization = `Bearer ${current}`;
        return api(original);
      }

      try {
        refreshing ??= refreshSession().finally(() => { refreshing = null; });
        const accessToken = await refreshing;
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch {
        clearTokens();
        onSessionExpired();
      }
    }
    return Promise.reject(toApiError(error));
  }
);

// api.get(...) returns an axios response; the backend wraps payloads as { success, data }.
export const unwrap = (promise) => promise.then((res) => res.data.data);
