import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist`));
}

/** Converts known library errors into ApiErrors so responses stay consistent. */
function normalise(err) {
  if (err instanceof ApiError) return err;
  // Postgres constraint errors (SQLSTATE codes) → meaningful HTTP responses.
  switch (err?.code) {
    case '23505': {
      // unique_violation, e.g. "Key (slug)=(race-bibs) already exists."
      const field = err.detail?.match(/Key \(([^)]+)\)/)?.[1] ?? 'value';
      return ApiError.conflict(`That ${field} is already in use`);
    }
    case '23503':
      return ApiError.conflict('This record is linked to other data and cannot be changed that way');
    case '23514':
    case '23502':
      return ApiError.unprocessable('Some values are invalid');
    case '22P02':
      return ApiError.badRequest('Invalid identifier');
    default:
      break;
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message;
    return ApiError.badRequest(message);
  }
  if (err?.type === 'entity.parse.failed') return ApiError.badRequest('Malformed JSON body');
  if (err?.type === 'entity.too.large') return new ApiError(413, 'Request body is too large');
  return null;
}

export function errorHandler(err, req, res, _next) {
  res.setHeader('Cache-Control', 'no-store');
  const apiError = normalise(err);
  if (!apiError) {
    logger.error(`${req.method} ${req.originalUrl}`, err);
    return res.status(500).json({
      success: false,
      message: 'Something went wrong on our side. Please try again.',
      errors: [],
      ...(!env.isProduction && { stack: err?.stack }),
    });
  }
  res.status(apiError.statusCode).json({
    success: false,
    message: apiError.message,
    errors: apiError.errors ?? [],
  });
}
