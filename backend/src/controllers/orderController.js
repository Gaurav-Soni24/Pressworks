import { Order } from '../models/Order.js';
import { Proof } from '../models/Proof.js';
import { Design } from '../models/Design.js';
import { buildInvoice } from '../services/invoiceService.js';
import * as orderService from '../services/orderService.js';
import * as paymentService from '../services/paymentService.js';
import * as proofService from '../services/proofService.js';
import { storage } from '../services/storageService.js';
import { ApiError } from '../utils/ApiError.js';
import { getPagination, paginationMeta } from '../utils/pagination.js';
import { created, ok } from '../utils/respond.js';

export async function create(req, res) {
  created(res, await orderService.createOrder(req.user, req.body), 'Quote created');
}

export async function list(req, res) {
  const paging = getPagination(req.validatedQuery);
  const { items, total } = await orderService.listCustomerOrders(req.user, paging, req.validatedQuery);
  ok(res, items, 'OK', paginationMeta(paging, total));
}

export async function detail(req, res) {
  ok(res, await orderService.getOrderFor(req.params.id, req.user));
}

export async function remove(req, res) {
  await orderService.cancelQuote(req.params.id, req.user);
  ok(res, null, 'Quote removed');
}

export async function reorder(req, res) {
  created(res, await orderService.reorder(req.params.id, req.user), 'Reorder created — complete checkout to confirm');
}

export async function checkout(req, res) {
  ok(res, await paymentService.startCheckout(req.params.id, req.user));
}

export async function payDemo(req, res) {
  ok(res, await paymentService.completeDemoPayment(req.params.id, req.user), 'Payment received');
}

export async function confirmStripe(req, res) {
  const sessionId = String(req.body.sessionId ?? '');
  if (!sessionId) throw ApiError.badRequest('Missing payment session');
  ok(res, await paymentService.confirmStripeSession(req.params.id, req.user, sessionId), 'Payment confirmed');
}

export async function invoice(req, res) {
  const { doc, filename } = await buildInvoice(req.params.id, req.user);
  res.setHeader('Content-Type', 'application/pdf');
  res.attachment(filename);
  doc.pipe(res);
}

export async function proofs(req, res) {
  const order = await orderService.getOrderFor(req.params.id, req.user);
  ok(res, await proofService.listProofs(order, req.user));
}

export async function submitRevision(req, res) {
  created(res, await proofService.submitCustomerRevision(req.params.id, req.user, req.body), 'New proof issued');
}

/** Proof preview image — visible to the order's customer and to admins only. */
export async function proofPreview(req, res) {
  const proof = await Proof.findById(req.params.proofId);
  if (!proof?.previewKey) throw ApiError.notFound('Preview not available');
  await orderService.getOrderFor(proof.order, req.user); // ownership check
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'private, max-age=86400');
  storage.stream(proof.previewKey).on('error', () => res.destroy()).pipe(res);
}

/** The original uploaded artwork behind a proof (e.g. a PDF the studio issued). */
export async function proofFile(req, res) {
  const proof = await Proof.findById(req.params.proofId).populate('upload');
  if (!proof?.upload) throw ApiError.notFound('This proof has no attached file');
  await orderService.getOrderFor(proof.order, req.user); // ownership check
  res.attachment(`proof-v${proof.version}.${proof.upload.extension}`);
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  storage.stream(proof.upload.key).on('error', () => res.destroy()).pipe(res);
}

export async function approveProof(req, res) {
  ok(res, await proofService.approveProof(req.params.proofId, req.user, { ip: req.ip }), 'Proof approved — print files are being generated');
}

export async function requestChanges(req, res) {
  ok(res, await proofService.requestChanges(req.params.proofId, req.user, req.body), 'Change request sent to the studio');
}

/** Everything the customer dashboard needs in one round-trip. */
export async function dashboard(req, res) {
  const customer = req.user._id;
  const [stageCounts, recent, activeProofs, savedDesigns, spend] = await Promise.all([
    Order.aggregate([{ $match: { customer } }, { $group: { _id: '$stage', count: { $sum: 1 } } }]),
    Order.find({ customer }).sort({ createdAt: -1 }).limit(5).select('orderNumber stage productSnapshot configuration pricing payment createdAt approvedProof productionFiles.status'),
    Order.find({ customer, stage: { $in: ['proof', 'artwork'] }, approvedProof: null }).sort({ updatedAt: -1 }).limit(5).select('orderNumber stage productSnapshot currentProofVersion updatedAt'),
    Design.countDocuments({ owner: customer }),
    Order.aggregate([{ $match: { customer, 'payment.status': 'paid' } }, { $group: { _id: null, total: { $sum: '$pricing.total' }, orders: { $sum: 1 } } }]),
  ]);
  const proofStatus = await Proof.find({ order: { $in: activeProofs.map((o) => o._id) } }).sort({ version: -1 }).select('order version status createdAt');
  const latestByOrder = new Map();
  for (const p of proofStatus) if (!latestByOrder.has(String(p.order))) latestByOrder.set(String(p.order), p);

  ok(res, {
    stageCounts: Object.fromEntries(stageCounts.map((s) => [s._id, s.count])),
    recentOrders: recent,
    activeProofs: activeProofs.map((o) => ({ ...o.toJSON(), latestProof: latestByOrder.get(String(o._id)) ?? null })),
    savedDesigns,
    lifetime: { spend: spend[0]?.total ?? 0, paidOrders: spend[0]?.orders ?? 0 },
  });
}
