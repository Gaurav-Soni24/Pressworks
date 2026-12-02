import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE, ROLES } from '../constants/index.js';
import { profileCompleteness } from '../db/mappers.js';
import * as users from '../repositories/users.js';
import { ApiError } from '../utils/ApiError.js';

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const BCRYPT_ROUNDS = 12;

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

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

/** Creates an account. Public sign-up always passes ROLES.CUSTOMER — a role sent by the client is ignored. */
export async function createUser({ name, email, password, company, phone, address, role = ROLES.CUSTOMER }) {
  if (await users.emailExists(email)) throw ApiError.conflict('An account with that email already exists');
  return users.create({ name, email, passwordHash: await hashPassword(password), role, company, phone, address });
}

export const register = ({ name, email, password, company }) => createUser({ name, email, password, company, role: ROLES.CUSTOMER });

export async function login({ email, password }) {
  const user = await users.findByEmailWithHash(email);
  // Same message for unknown email and wrong password, so accounts can't be enumerated.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw ApiError.unauthorized('Email or password is incorrect');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated. Contact support.');
  await users.touchLogin(user._id);
  return user;
}

export const updateProfile = (user, updates) => users.update(user._id, updates);

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await users.findByIdWithHash(userId);
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw ApiError.badRequest('Current password is incorrect');
  return users.setPassword(userId, await hashPassword(newPassword));
}

export function serializeUser(user) {
  return { ...user, profileCompleteness: profileCompleteness(user) };
}
