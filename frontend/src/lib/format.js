// Money: 49000 -> "₦49,000", 1250.5 -> "₦1,250.50"
export function formatNaira(amount) {
  const n = Number(amount ?? 0);
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatDate(value, withTime = false) {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-NG', {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(new Date(value));
}

// Avoid 0.1 + 0.2 style float noise when adding prices in the browser.
export const roundMoney = (n) => Math.round(Number(n) * 100) / 100;

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "just now", "5 min ago", "3 h ago", "2 days ago", then a plain date.
export function timeAgo(value) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days < 7 ? `${days} day${days === 1 ? '' : 's'} ago` : formatDate(value);
}
