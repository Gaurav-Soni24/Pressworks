import nodemailer from 'nodemailer';
import { formatMoney } from '@pressworks/shared';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Transactional email: order updates, proof status and completion alerts.
 * Without SMTP settings the JSON transport is used and messages are logged,
 * so local development never needs a mail server.
 */
const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : nodemailer.createTransport({ jsonTransport: true });

const escapeHtml = (s) => String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);

function layout({ heading, body, cta }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f1ea;font-family:Helvetica,Arial,sans-serif;color:#16181a">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
  <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e4dfd3">
    <tr><td style="padding:20px 28px;border-bottom:1px solid #e4dfd3;font-weight:700;letter-spacing:.08em;font-size:12px">PRESSWORKS</td></tr>
    <tr><td style="padding:28px">
      <h1 style="margin:0 0 12px;font-size:22px">${escapeHtml(heading)}</h1>
      <div style="font-size:15px;line-height:1.6;color:#3b3f44">${body}</div>
      ${cta ? `<p style="margin:24px 0 0"><a href="${cta.href}" style="background:#e4572e;color:#fff;padding:12px 18px;text-decoration:none;font-weight:600;display:inline-block">${escapeHtml(cta.label)}</a></p>` : ''}
    </td></tr>
  </table></td></tr></table></body></html>`;
}

async function send({ to, subject, ...content }) {
  if (!to) return;
  try {
    await transport.sendMail({ from: env.MAIL_FROM, to, subject, html: layout(content) });
    if (!env.SMTP_HOST) logger.info(`[mail] to=${to} subject="${subject}"`);
  } catch (err) {
    // Email failure must never roll back an order or an approval.
    logger.error(`[mail] failed to send "${subject}" to ${to}`, err.message);
  }
}

const orderLink = (order) => `${env.CLIENT_URL}/account/orders/${order._id}`;

export const emails = {
  orderConfirmed: (order, customer) =>
    send({
      to: customer.email,
      subject: `Order ${order.orderNumber} confirmed`,
      heading: 'Thanks — your order is in.',
      body: `<p>We've received payment of <strong>${formatMoney(order.pricing.total, order.pricing.currency)}</strong> for
        ${order.configuration.quantity} × ${escapeHtml(order.productSnapshot.name)}.</p>
        <p>Your proof is being prepared. We'll email you the moment it's ready to approve.</p>`,
      cta: { href: orderLink(order), label: 'View order' },
    }),

  proofReady: (order, customer, proof) =>
    send({
      to: customer.email,
      subject: `Proof v${proof.version} ready for ${order.orderNumber}`,
      heading: `Proof v${proof.version} is ready to review.`,
      body: `<p>Please check the proof for <strong>${escapeHtml(order.productSnapshot.name)}</strong> carefully —
        what you approve is exactly what we print.</p>${proof.note ? `<p><em>Note from our studio:</em> ${escapeHtml(proof.note)}</p>` : ''}`,
      cta: { href: orderLink(order), label: 'Review proof' },
    }),

  proofApproved: (order, customer, proof) =>
    send({
      to: customer.email,
      subject: `Proof v${proof.version} approved — ${order.orderNumber}`,
      heading: 'Approved. Heading to production.',
      body: `<p>You approved proof v${proof.version}. Your print files have been generated and the job is queued for production.</p>`,
      cta: { href: orderLink(order), label: 'Track order' },
    }),

  changesRequested: (order, customer, proof) =>
    send({
      to: env.ADMIN_NOTIFY_EMAIL,
      subject: `Changes requested on ${order.orderNumber} (v${proof.version})`,
      heading: 'A customer requested changes.',
      body: `<p><strong>${escapeHtml(customer.name)}</strong> asked for changes to proof v${proof.version}:</p>
        <blockquote style="border-left:3px solid #e4572e;margin:0;padding-left:12px">${escapeHtml(proof.changeRequest?.message)}</blockquote>`,
      cta: { href: `${env.CLIENT_URL}/admin/orders/${order._id}`, label: 'Open job' },
    }),

  stageChanged: (order, customer, stageLabel) =>
    send({
      to: customer.email,
      subject: `${order.orderNumber} is now: ${stageLabel}`,
      heading: `Your order moved to ${stageLabel}.`,
      body: `<p>${escapeHtml(order.productSnapshot.name)} — ${order.configuration.quantity} units.</p>`,
      cta: { href: orderLink(order), label: 'View order' },
    }),

  orderCompleted: (order, customer) =>
    send({
      to: customer.email,
      subject: `${order.orderNumber} is complete`,
      heading: 'Your print job is complete.',
      body: `<p>Everything is printed and finished. Need more? Reorder in one click from your dashboard — no redesign needed.</p>`,
      cta: { href: orderLink(order), label: 'Reorder' },
    }),
};
