import Stripe from 'stripe';
import { env } from '../config/env.js';

/** Lazily created Stripe client — only exists when PAYMENT_PROVIDER=stripe. */
let client;
export function stripe() {
  if (!client) client = new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}
