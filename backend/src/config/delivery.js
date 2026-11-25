// =====================================================================
// Delivery rules. The rates below are PLACEHOLDERS: edit them to match
// your real courier prices. Amounts are in whole Naira.
// =====================================================================

export const STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Federal Capital Territory',
  'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara',
];

const RATES = { lagos: 2500, nearby: 3500, other: 5000 };
const NEARBY = new Set(['Ogun', 'Oyo', 'Osun', 'Ondo', 'Ekiti', 'Edo', 'Delta', 'Kwara']);

// Orders at or above this amount (after any coupon) ship free.
export const FREE_DELIVERY_THRESHOLD = 100_000;

// "akwa-ibom", "Akwa Ibom", "AKWAIBOM" all become the same lookup key.
const key = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
const BY_KEY = new Map(STATES.map((s) => [key(s), s]));
for (const alias of ['fct', 'abuja', 'fctabuja', 'abujafct']) BY_KEY.set(alias, 'Federal Capital Territory');

// Returns the official state name, or null if it isn't a Nigerian state.
export const normalizeState = (input) => (typeof input === 'string' ? BY_KEY.get(key(input)) ?? null : null);

export const baseDeliveryFee = (state) =>
  state === 'Lagos' ? RATES.lagos : NEARBY.has(state) ? RATES.nearby : RATES.other;

// payableMinor = order amount after discount, in kobo (integer) to avoid float errors.
export function calculateDeliveryFee(state, payableMinor) {
  if (payableMinor >= FREE_DELIVERY_THRESHOLD * 100) return 0;
  return baseDeliveryFee(state);
}

export const listStatesWithFees = () => STATES.map((name) => ({ name, fee: baseDeliveryFee(name) }));
