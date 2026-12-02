import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE, ROLES } from '../constants/index.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const signToken = (user) => jwt.sign({ sub: String(user._id) }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, { httpOnly: true, secure: env.isProduction, sameSite: env.isProduction ? 'none' : 'lax', path: '/' });
}

/** Public sign-up always creates a customer — a role sent by the client is ignored. */
export async function register({ name, email, password, company }) {
  const exists = await User.exists({ email: email.toLowerCase() });
  if (exists) throw ApiError.conflict('An account with that email already exists');
  return User.create({ name, email, password, company, role: ROLES.CUSTOMER });
}

export async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  // Same message for unknown email and wrong password, so accounts can't be enumerated.
  if (!user || !(await user.comparePassword(password))) throw ApiError.unauthorized('Email or password is incorrect');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated. Contact support.');
  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

export async function updateProfile(user, updates) {
  Object.assign(user, updates);
  await user.save();
  return user;
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password');
  if (!(await user.comparePassword(currentPassword))) throw ApiError.badRequest('Current password is incorrect');
  user.password = newPassword;
  await user.save();
  return user;
}

export function serializeUser(user) {
  return { ...user.toJSON(), profileCompleteness: user.profileCompleteness() };
}
