import * as designService from '../services/designService.js';
import { orderFromDesign } from '../services/orderService.js';
import { getPagination, paginationMeta } from '../utils/pagination.js';
import { created, ok } from '../utils/respond.js';

export async function list(req, res) {
  const paging = getPagination(req.query);
  const status = ['draft', 'approved'].includes(req.query.status) ? req.query.status : undefined;
  const { items, total } = await designService.listDesigns(req.user, paging, { status });
  ok(res, items, 'OK', paginationMeta(paging, total));
}

export async function detail(req, res) {
  ok(res, await designService.getOwnDesign(req.params.id, req.user));
}

export async function create(req, res) {
  created(res, await designService.createDesign(req.user, req.body), 'Design saved');
}

export async function update(req, res) {
  ok(res, await designService.updateDesign(req.params.id, req.user, req.body), 'Design saved');
}

export async function remove(req, res) {
  await designService.deleteDesign(req.params.id, req.user);
  ok(res, null, 'Design deleted');
}

export async function order(req, res) {
  created(res, await orderFromDesign(req.params.id, req.user, req.body), 'Order created from saved design');
}
