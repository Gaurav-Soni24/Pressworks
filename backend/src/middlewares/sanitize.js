/**
 * Strips keys that start with "$" or contain "." from request bodies and params,
 * blocking MongoDB operator injection such as { "email": { "$gt": "" } }.
 * (express-mongo-sanitize is not compatible with Express 5's read-only req.query,
 * and query strings are validated by Zod schemas instead.)
 */
function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) delete value[key];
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
