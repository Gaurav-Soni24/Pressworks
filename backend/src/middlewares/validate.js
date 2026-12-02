import { ApiError } from '../utils/ApiError.js';

const formatIssues = (issues) =>
  issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));

/**
 * Validates and coerces request input against Zod schemas.
 * Parsed values replace req.body / req.params; the query is exposed as
 * req.validatedQuery because Express 5 makes req.query read-only.
 */
export const validate =
  ({ body, query, params } = {}) =>
  (req, _res, next) => {
    const targets = [
      ['body', body, req.body ?? {}],
      ['params', params, req.params],
      ['query', query, req.query],
    ];
    for (const [key, schema, input] of targets) {
      if (!schema) continue;
      const result = schema.safeParse(input);
      if (!result.success) {
        return next(ApiError.unprocessable('Please check the highlighted fields', formatIssues(result.error.issues)));
      }
      if (key === 'query') req.validatedQuery = result.data;
      else req[key] = result.data;
    }
    next();
  };
