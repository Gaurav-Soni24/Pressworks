import * as assets from '../repositories/assets.js';
import * as designs from '../repositories/designs.js';
import * as orders from '../repositories/orders.js';
import * as proofRepo from '../repositories/proofs.js';
import { buildInvoice } from '../services/invoiceService.js';
import * as orderService from '../services/orderService.js';
import * as paymentService from '../services/paymentService.js';
import * as proofService from '../services/proofService.js';
import { sendFile } from '../services/storageService.js';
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
  const proof = await proofRepo.findById(req.params.proofId);
  if (!proof?.previewKey) throw ApiError.notFound('Preview not available');
  await orderService.getOrderFor(proof.order, req.user); // ownership check
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'private, max-age=86400');
  await sendFile(res, proof.previewKey);
}

/** The original uploaded artwork behind a proof (e.g. a PDF the studio issued). */
export async function proofFile(req, res) {
  const proof = await proofRepo.findById(req.params.proofId);
  const upload = proof?.upload ? await assets.findById(proof.upload) : null;
  if (!upload) throw ApiError.notFound('This proof has no attached file');
  await orderService.getOrderFor(proof.order, req.user); // ownership check
  res.attachment(`proof-v${proof.version}.${upload.extension}`);
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  await sendFile(res, upload.key);
}

export async function approveProof(req, res) {
  ok(res, await proofService.approveProof(req.params.proofId, req.user, { ip: req.ip }), 'Proof approved — print files are being generated');
}

export async function requestChanges(req, res) {
  ok(res, await proofService.requestChanges(req.params.proofId, req.user, req.body), 'Change request sent to the studio');
}

/** Everything the customer dashboard needs in one round-trip. */
export async function dashboard(req, res) {
  const [summary, savedDesigns] = await Promise.all([orders.dashboard(req.user._id), designs.countForOwner(req.user._id)]);
  // Customers never see where production files are stored.
  const hidePaths = (o) => ({ ...o, productionFiles: { status: o.productionFiles.status, generatedAt: o.productionFiles.generatedAt } });
  ok(res, { ...summary, recentOrders: summary.recentOrders.map(hidePaths), activeProofs: summary.activeProofs.map(hidePaths), savedDesigns });
}
