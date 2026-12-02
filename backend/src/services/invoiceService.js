import PDFDocument from 'pdfkit';
import { formatMoney } from '@pressworks/shared';
import { PAYMENT_STATUS, ROLES } from '../constants/index.js';
import { Order } from '../models/Order.js';
import { ApiError } from '../utils/ApiError.js';

const SELLER = {
  name: 'Pressworks Ltd',
  lines: ['Unit 6, Foundry Yard', 'Leeds LS9 8AA', 'United Kingdom', 'VAT GB 123 4567 89'],
};

const INK = '#16181a';
const MUTED = '#6b6f76';
const RULE = '#e4dfd3';

export const invoiceNumberFor = (order) => `INV-${order.orderNumber.replace(/^PW-/, '')}`;

/** Streams a VAT invoice PDF for a paid order. Customers only get their own. */
export async function buildInvoice(orderId, user) {
  const filter = user.role === ROLES.ADMIN ? { _id: orderId } : { _id: orderId, customer: user._id };
  const order = await Order.findOne(filter).populate('customer', 'name email company address');
  if (!order) throw ApiError.notFound('Order not found');
  if (order.payment.status !== PAYMENT_STATUS.PAID) throw ApiError.conflict('Invoices are available once an order is paid');

  const doc = new PDFDocument({ size: 'A4', margin: 56, info: { Title: `Invoice ${invoiceNumberFor(order)}` } });
  const money = (v) => formatMoney(v, order.pricing.currency);
  const { customer, configuration: cfg, pricing } = order;
  const right = doc.page.width - 56;

  doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text('PRESSWORKS', 56, 56, { characterSpacing: 2 });
  doc.font('Helvetica').fontSize(9).fillColor(MUTED);
  SELLER.lines.forEach((line, i) => doc.text(line, 56, 74 + i * 12));

  doc.font('Helvetica-Bold').fontSize(22).fillColor(INK).text('Invoice', 300, 56, { width: right - 300, align: 'right' });
  doc.font('Helvetica').fontSize(9).fillColor(MUTED);
  const meta = [
    ['Invoice no.', invoiceNumberFor(order)],
    ['Order', order.orderNumber],
    ['Date', order.payment.paidAt.toLocaleDateString('en-GB')],
    ['Payment', `${order.payment.provider} · ${order.payment.reference}`],
  ];
  meta.forEach(([k, v], i) => {
    doc.fillColor(MUTED).text(k, 330, 90 + i * 13, { width: 80 });
    doc.fillColor(INK).text(v, 410, 90 + i * 13, { width: right - 410, align: 'right' });
  });

  doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTED).text('BILL TO', 56, 170, { characterSpacing: 1 });
  doc.font('Helvetica').fontSize(10).fillColor(INK);
  const billTo = [customer.name, customer.company, customer.email, customer.address?.line1, customer.address?.city, customer.address?.postcode].filter(Boolean);
  billTo.forEach((line, i) => doc.text(line, 56, 186 + i * 14));

  let y = 290;
  doc.moveTo(56, y).lineTo(right, y).strokeColor(RULE).stroke();
  y += 10;
  doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTED);
  doc.text('DESCRIPTION', 56, y).text('QTY', 330, y, { width: 50, align: 'right' }).text('UNIT', 390, y, { width: 70, align: 'right' }).text('AMOUNT', 460, y, { width: right - 460, align: 'right' });
  y += 20;

  const lines = [
    {
      title: order.productSnapshot.name,
      detail: `${cfg.widthMm} × ${cfg.heightMm} mm · ${cfg.materialLabel}${pricing.discountPct ? ` · ${pricing.discountPct}% volume discount` : ''}`,
      qty: cfg.quantity,
      unit: money(pricing.unitNet),
      amount: money(pricing.itemsNet),
    },
  ];
  if (pricing.setupFee) lines.push({ title: 'Setup & pre-press', detail: 'One-off per order', qty: 1, unit: money(pricing.setupFee), amount: money(pricing.setupFee) });

  for (const line of lines) {
    doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(line.title, 56, y, { width: 260 });
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(line.detail, 56, y + 14, { width: 260 });
    doc.font('Helvetica').fontSize(10).fillColor(INK);
    doc.text(String(line.qty), 330, y, { width: 50, align: 'right' }).text(line.unit, 390, y, { width: 70, align: 'right' }).text(line.amount, 460, y, { width: right - 460, align: 'right' });
    y += 40;
  }

  doc.moveTo(56, y).lineTo(right, y).strokeColor(RULE).stroke();
  y += 14;
  const totals = [
    ['Subtotal (excl. VAT)', money(pricing.subtotalNet)],
    [`VAT ${Math.round(pricing.vatRate * 100)}%`, money(pricing.vat)],
  ];
  doc.font('Helvetica').fontSize(10);
  for (const [k, v] of totals) {
    doc.fillColor(MUTED).text(k, 330, y, { width: 130, align: 'right' });
    doc.fillColor(INK).text(v, 460, y, { width: right - 460, align: 'right' });
    y += 18;
  }
  doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('Total paid', 330, y + 6, { width: 130, align: 'right' }).text(money(pricing.total), 460, y + 6, { width: right - 460, align: 'right' });

  doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text('Thank you for printing with Pressworks. This invoice was generated automatically from your order record.', 56, 760, { width: right - 56 });
  doc.end();

  return { doc, filename: `${invoiceNumberFor(order)}.pdf` };
}
