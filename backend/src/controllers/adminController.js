import { toXeroCsv, toXeroInvoice } from '../integrations/xero.js';
import { Division } from '../models/Division.js';
import { GalleryItem } from '../models/GalleryItem.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Template } from '../models/Template.js';
import * as adminService from '../services/adminService.js';
import { listDivisions, listProducts } from '../services/catalogService.js';
import { advanceOrder } from '../services/pipelineService.js';
import { queuePrintFiles } from '../services/printFileService.js';
import { issueAdminProof } from '../services/proofService.js';
import { getReport } from '../services/reportService.js';
import { storage } from '../services/storageService.js';
import { FILE_STATUS } from '../constants/index.js';
import { ApiError } from '../utils/ApiError.js';
import { getPagination, paginationMeta } from '../utils/pagination.js';
import { created, ok } from '../utils/respond.js';

/* ---------- Users ---------- */

export async function users(req, res) {
  const paging = getPagination(req.validatedQuery);
  const { items, total } = await adminService.listUsers(paging, req.validatedQuery);
  ok(res, items, 'OK', paginationMeta(paging, total));
}

export async function updateUser(req, res) {
  ok(res, await adminService.updateUser(req.params.id, req.user, req.body), 'User updated');
}

/* ---------- Jobs / production pipeline ---------- */

export async function jobs(req, res) {
  const paging = getPagination(req.validatedQuery);
  const { items, total } = await adminService.listJobs(paging, req.validatedQuery);
  ok(res, items, 'OK', paginationMeta(paging, total));
}

export async function advance(req, res) {
  ok(res, await advanceOrder(req.params.id, req.user, req.body), 'Pipeline updated');
}

export async function issueProof(req, res) {
  created(res, await issueAdminProof(req.params.id, req.user, req.body), 'Revised proof sent to the customer');
}

export async function regenerateFiles(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('Order not found');
  if (!order.approvedProof) throw ApiError.conflict('Files unlock only after the customer approves a proof');
  order.productionFiles.status = FILE_STATUS.GENERATING;
  await order.save();
  queuePrintFiles(order._id);
  ok(res, null, 'Regenerating print files');
}

/** Production file download — admin only, and only once the approval gate is open. */
export async function downloadFile(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('Order not found');
  if (order.productionFiles.status !== FILE_STATUS.READY) throw ApiError.conflict('Print files are locked until a proof is approved');
  const file = order.productionFiles.files.id(req.params.fileId);
  if (!file) throw ApiError.notFound('File not found');
  res.attachment(file.filename);
  storage.stream(file.key).on('error', () => res.destroy()).pipe(res);
}

/* ---------- Reports & accounting ---------- */

export async function reports(req, res) {
  ok(res, await getReport(req.validatedQuery));
}

export async function xeroExport(req, res) {
  const orders = await adminService.exportableOrders(req.validatedQuery);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.attachment(`xero-sales-invoices_${new Date().toISOString().slice(0, 10)}.csv`);
  res.send(toXeroCsv(orders));
}

export async function xeroPreview(req, res) {
  const order = await Order.findById(req.params.id).populate('customer', 'name email company');
  if (!order) throw ApiError.notFound('Order not found');
  if (order.payment.status !== 'paid') throw ApiError.conflict('Only paid orders are exported to accounting');
  ok(res, toXeroInvoice(order));
}

/* ---------- Catalogue management ---------- */

export async function divisions(_req, res) {
  ok(res, await listDivisions({ includeInactive: true }));
}
export async function createDivision(req, res) {
  created(res, await Division.create(req.body), 'Division created');
}
export async function updateDivision(req, res) {
  const division = await Division.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!division) throw ApiError.notFound('Division not found');
  ok(res, division, 'Division updated');
}

export async function products(req, res) {
  ok(res, await listProducts({ includeInactive: true, search: req.query.search?.toString().slice(0, 80) }));
}
export async function product(req, res) {
  const found = await Product.findById(req.params.id).populate('division', 'key name');
  if (!found) throw ApiError.notFound('Product not found');
  const templates = await Template.find({ product: found._id }).sort({ isDefault: -1, name: 1 });
  ok(res, { product: found, templates });
}
export async function createProduct(req, res) {
  created(res, await Product.create(req.body), 'Product created');
}
export async function updateProduct(req, res) {
  const updated = await Product.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!updated) throw ApiError.notFound('Product not found');
  ok(res, updated, 'Product updated');
}
/** Products are archived, not deleted — orders keep referencing them. */
export async function archiveProduct(req, res) {
  const updated = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { returnDocument: 'after' });
  if (!updated) throw ApiError.notFound('Product not found');
  ok(res, updated, 'Product archived');
}

async function clearOtherDefaults(template) {
  if (template.isDefault) await Template.updateMany({ product: template.product, _id: { $ne: template._id } }, { isDefault: false });
}
export async function createTemplate(req, res) {
  const template = await Template.create(req.body);
  await clearOtherDefaults(template);
  created(res, template, 'Template created');
}
export async function updateTemplate(req, res) {
  const template = await Template.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!template) throw ApiError.notFound('Template not found');
  await clearOtherDefaults(template);
  ok(res, template, 'Template updated');
}
export async function deleteTemplate(req, res) {
  const result = await Template.deleteOne({ _id: req.params.id });
  if (!result.deletedCount) throw ApiError.notFound('Template not found');
  ok(res, null, 'Template deleted');
}

export async function gallery(_req, res) {
  ok(res, await GalleryItem.find().sort({ sortOrder: 1, createdAt: -1 }).populate('division', 'key name').populate('product', 'name'));
}
export async function createGalleryItem(req, res) {
  created(res, await GalleryItem.create(req.body), 'Added to gallery');
}
export async function updateGalleryItem(req, res) {
  const item = await GalleryItem.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!item) throw ApiError.notFound('Gallery item not found');
  ok(res, item, 'Gallery item updated');
}
export async function deleteGalleryItem(req, res) {
  const result = await GalleryItem.deleteOne({ _id: req.params.id });
  if (!result.deletedCount) throw ApiError.notFound('Gallery item not found');
  ok(res, null, 'Removed from gallery');
}
