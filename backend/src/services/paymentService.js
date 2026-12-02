import { randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { tx } from '../db/index.js';
import { PAYMENT_STATUS } from '../constants/index.js';
import { stripe } from '../integrations/stripe.js';
import * as orders from '../repositories/orders.js';
import * as users from '../repositories/users.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { emails } from './emailService.js';
import { moveToStage } from './pipelineService.js';
import { approveProof, issueInitialProof } from './proofService.js';

/**
 * Per-order checkout (no subscriptions). Two providers share one flow:
 *  - stripe: hosted, PCI-compliant Stripe Checkout; card data never touches our servers
 *  - demo:   a clearly labelled test gateway for local review without Stripe keys
 */
async function loadPayableOrder(orderId, user) {
  const order = await orders.find(orderId, { customer: user._id });
  if (!order) throw ApiError.notFound('Order not found');
  if (order.payment.status === PAYMENT_STATUS.PAID) throw ApiError.conflict('This order has already been paid');
  return order;
}

export async function startCheckout(orderId, user) {
  const order = await loadPayableOrder(orderId, user);

  if (env.PAYMENT_PROVIDER === 'demo') {
    await orders.update(order._id, { paymentProvider: 'demo' });
    return { provider: 'demo', url: `/checkout/${order._id}/pay` };
  }

  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    customer_email: user.email,
    client_reference_id: String(order._id),
    metadata: { orderId: String(order._id), orderNumber: order.orderNumber },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: order.pricing.currency.toLowerCase(),
          unit_amount: order.pricing.total, // VAT-inclusive total, already in minor units
          product_data: {
            name: `${order.productSnapshot.name} × ${order.configuration.quantity}`,
            description: `${order.orderNumber} · ${order.configuration.widthMm}×${order.configuration.heightMm} mm · ${order.configuration.materialLabel}`,
          },
        },
      },
    ],
    success_url: `${env.CLIENT_URL}/checkout/${order._id}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/checkout/${order._id}`,
  });

  await orders.update(order._id, { paymentProvider: 'stripe', paymentSessionId: session.id });
  return { provider: 'stripe', url: session.url };
}

/**
 * Marks an order paid exactly once (webhook and redirect can race), then kicks
 * off the pipeline: ORDER → first proof. Reorders reuse approved artwork, so
 * their proof is approved immediately and print files generate straight away.
 */
export async function markPaid(orderId, { provider, reference }) {
  // Conditional on still being unpaid, so the webhook and the redirect can't both process it.
  const order = await tx(async () => {
    const paid = await orders.update(
      orderId,
      { paymentStatus: PAYMENT_STATUS.PAID, paymentProvider: provider, paymentReference: reference, paidAt: new Date() },
      { paymentStatus: PAYMENT_STATUS.UNPAID },
    );
    if (!paid) return null;
    return moveToStage(paid, 'order', { note: `Payment received via ${provider}` });
  });
  if (!order) return orders.find(orderId); // already processed

  const customer = await users.findById(order.customer);
  emails.orderConfirmed(order, customer);

  const proof = await issueInitialProof(order);
  if (order.reorderOf) {
    await approveProof(proof._id, customer, { system: true });
  } else {
    emails.proofReady(order, customer, proof);
  }
  return orders.find(orderId);
}

export async function completeDemoPayment(orderId, user) {
  if (env.PAYMENT_PROVIDER !== 'demo') throw ApiError.notFound('Demo payments are disabled');
  const order = await loadPayableOrder(orderId, user);
  return markPaid(order._id, { provider: 'demo', reference: `DEMO-${randomBytes(4).toString('hex').toUpperCase()}` });
}

/** Called on the Stripe success redirect — verifies with Stripe, never trusts the URL. */
export async function confirmStripeSession(orderId, user, sessionId) {
  const order = await orders.find(orderId, { customer: user._id });
  if (!order) throw ApiError.notFound('Order not found');
  if (order.payment.status === PAYMENT_STATUS.PAID) return order;
  if (env.PAYMENT_PROVIDER !== 'stripe') throw ApiError.badRequest('Stripe is not enabled');

  const session = await stripe().checkout.sessions.retrieve(sessionId);
  if (session.metadata?.orderId !== String(order._id)) throw ApiError.badRequest('Payment session does not match this order');
  if (session.payment_status !== 'paid') throw ApiError.conflict('Payment has not completed yet');
  return markPaid(order._id, { provider: 'stripe', reference: session.payment_intent });
}

/** Stripe webhook: the source of truth if the customer closes the tab before redirecting. */
export async function handleStripeWebhook(rawBody, signature) {
  if (env.PAYMENT_PROVIDER !== 'stripe' || !env.STRIPE_WEBHOOK_SECRET) throw ApiError.notFound('Webhooks are not enabled');
  let event;
  try {
    event = stripe().webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    throw ApiError.badRequest(`Webhook signature verification failed: ${err.message}`);
  }
  if (event.type === 'checkout.session.completed' && event.data.object.payment_status === 'paid') {
    const session = event.data.object;
    await markPaid(session.metadata.orderId, { provider: 'stripe', reference: session.payment_intent });
    logger.info(`Stripe webhook confirmed ${session.metadata.orderNumber}`);
  }
}
