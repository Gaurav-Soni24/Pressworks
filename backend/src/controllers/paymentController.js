import { env } from '../config/env.js';
import { handleStripeWebhook } from '../services/paymentService.js';
import { ok } from '../utils/respond.js';

export function config(_req, res) {
  ok(res, { provider: env.PAYMENT_PROVIDER, currency: env.CURRENCY, vatRate: env.VAT_RATE });
}

/** Receives the raw body (mounted before express.json) so the signature can be verified. */
export async function stripeWebhook(req, res) {
  await handleStripeWebhook(req.body, req.headers['stripe-signature']);
  res.json({ received: true });
}
