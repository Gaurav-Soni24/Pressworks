import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE } from '../constants/index.js';
import * as users from '../repositories/users.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * The web app authenticates with an httpOnly cookie (not readable by JS, so XSS
 * cannot steal it). A Bearer header is also accepted so a future mobile app can
 * use the same API without cookies.
 */
function readToken(req) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[AUTH_COOKIE] ?? null;
}

async function resolveUser(req) {
  const token = readToken(req);
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    return null;
  }
  // Role always comes from the database, never from the token or the client.
  // A malformed subject can't match a UUID column, so treat it as signed out.
  if (typeof payload.sub !== 'string' || !/^[0-9a-f-]{36}$/i.test(payload.sub)) return null;
  const user = await users.findById(payload.sub);
  if (!user || !user.isActive) return null;
  // Tokens issued before a password change are rejected.
  if (user.passwordChangedAt && payload.iat * 1000 < new Date(user.passwordChangedAt).getTime() - 1000) return null;
  return user;
}

export async function authenticate(req, _res, next) {
  const user = await resolveUser(req);
  if (!user) return next(ApiError.unauthorized());
  req.user = user;
  next();
}

/** Attaches req.user when a valid session exists, but never blocks the request. */
export async function optionalAuth(req, _res, next) {
  req.user = await resolveUser(req);
  next();
}

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };
