// The API speaks camelCase in AND out. The database speaks snake_case. We convert
// at this one boundary so controllers can return raw DB rows.
const PASSTHROUGH = new Set(['specifications', 'data', 'raw_response', 'rawResponse', 'orders_by_status']);
const toCamel = (key) => key.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());

export function camelize(value) {
  if (Array.isArray(value)) return value.map(camelize);
  if (value && typeof value === 'object' && value.constructor === Object) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [toCamel(k), PASSTHROUGH.has(k) ? v : camelize(v)])
    );
  }
  return value;
}

// ok(res, data) -> { success: true, data }
export const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data: camelize(data) });
