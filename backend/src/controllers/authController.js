import * as authService from '../services/authService.js';
import { created, ok } from '../utils/respond.js';

export async function register(req, res) {
  const user = await authService.register(req.body);
  authService.setAuthCookie(res, authService.signToken(user));
  created(res, { user: authService.serializeUser(user) }, 'Welcome to Pressworks');
}

export async function login(req, res) {
  const user = await authService.login(req.body);
  const token = authService.signToken(user);
  authService.setAuthCookie(res, token);
  // The token is also returned for non-browser clients (future mobile app).
  ok(res, { user: authService.serializeUser(user), token }, 'Signed in');
}

export async function supabaseExchange(req, res) {
  const user = await authService.exchangeSupabaseToken(req.body);
  const token = authService.signToken(user);
  authService.setAuthCookie(res, token);
  ok(res, { user: authService.serializeUser(user), token }, 'Email verified and signed in');
}

export function logout(_req, res) {
  authService.clearAuthCookie(res);
  ok(res, null, 'Signed out');
}

export function me(req, res) {
  ok(res, { user: req.user ? authService.serializeUser(req.user) : null });
}

export async function updateProfile(req, res) {
  const user = await authService.updateProfile(req.user, req.body);
  ok(res, { user: authService.serializeUser(user) }, 'Profile updated');
}

export async function changePassword(req, res) {
  const user = await authService.changePassword(req.user._id, req.body);
  // Re-issue the session: older tokens are now invalid.
  authService.setAuthCookie(res, authService.signToken(user));
  ok(res, null, 'Password changed');
}
