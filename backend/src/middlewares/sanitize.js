/**
 * Defence in depth for request bodies and params. SQL injection is already ruled
 * out (every query is parameterised and every input passes a Zod schema); this
 * also drops prototype-pollution keys (__proto__, constructor, prototype) and
 * operator-style keys ("$gt", "a.b") before anything else sees the input.
 * Query strings are read-only in Express 5 and validated by Zod instead.
 */
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);

function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    for (const key of Object.keys(value)) {
      if (FORBIDDEN.has(key) || key.startsWith('$') || key.includes('.')) delete value[key];
      else value[key] = clean(value[key]);
    }
  }
  return value;
}

export function sanitizeRequest(req, _res, next) {
  if (req.body) clean(req.body);
  if (req.params) clean(req.params);
  next();
}
