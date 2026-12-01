// Session tokens live in localStorage so a page refresh keeps you logged in.
// (Trade-off: any script on the page can read localStorage, which is why the app never
// renders untrusted HTML. React escapes text by default.)
const KEY = 'shop.session';

export function getTokens() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? null;
  } catch {
    return null;
  }
}
export const setTokens = (tokens) => localStorage.setItem(KEY, JSON.stringify(tokens));
export const clearTokens = () => localStorage.removeItem(KEY);
export const hasSession = () => Boolean(getTokens()?.accessToken);
