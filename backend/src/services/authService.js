import { randomBytes } from 'node:crypto';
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

/**
 * Verifies a Supabase Auth access token (after 6-digit email OTP verification)
 * and issues our standard httpOnly pw_token cookie against public.users.
 */
export async function exchangeSupabaseToken({ accessToken, password }) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    throw new ApiError(503, 'Supabase Auth is not configured on the server');
  }
  const baseUrl = env.SUPABASE_URL.replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw ApiError.unauthorized('Invalid or expired Supabase session');

  const sbUser = await res.json();
  const email = sbUser?.email?.toLowerCase?.().trim();
  if (!email) throw ApiError.unauthorized('Supabase user has no email');
  if (!sbUser.email_confirmed_at) throw ApiError.forbidden('Please verify your email OTP first');

  const existing = await users.findByEmail(email);
  if (existing) {
    if (!existing.isActive) throw ApiError.forbidden('This account has been deactivated. Contact support.');
    if (existing.role !== ROLES.CUSTOMER) throw ApiError.forbidden('Cannot sign in to this account via customer signup');
    await users.touchLogin(existing._id);
    return existing;
  }

  const rawName = String(sbUser.user_metadata?.name ?? email.split('@')[0]).trim();
  const name = rawName.length >= 2 ? rawName.slice(0, 80) : 'Customer';
  const company = sbUser.user_metadata?.company ? String(sbUser.user_metadata.company).trim().slice(0, 120) : undefined;
  const rawPassword = password || randomBytes(32).toString('hex');
  return users.create({
    name,
    email,
    passwordHash: await hashPassword(rawPassword),
    role: ROLES.CUSTOMER,
    company,
  });
}
