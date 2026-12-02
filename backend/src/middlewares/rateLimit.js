import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const handler = (_req, res) =>
  res.status(429).json({ success: false, message: 'Too many requests. Please wait a moment and try again.', errors: [] });

const build = (windowMs, limit) =>
  rateLimit({ windowMs, limit, standardHeaders: 'draft-8', legacyHeaders: false, handler, skip: () => env.isTest });

/** Brute-force protection for credential endpoints. */
export const authLimiter = build(15 * 60 * 1000, 20);
/** General API ceiling per IP. */
export const apiLimiter = build(60 * 1000, 300);
/** Heavy endpoints: uploads and file generation. */
export const uploadLimiter = build(60 * 1000, 30);
