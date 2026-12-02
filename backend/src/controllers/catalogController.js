import * as catalogRepo from '../repositories/catalog.js';
import * as catalog from '../services/catalogService.js';
import { priceConfiguration } from '../services/orderService.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/respond.js';

export async function divisions(_req, res) {
  ok(res, await catalog.listDivisions());
}

export async function products(req, res) {
  const { division, search } = req.query;
  ok(res, await catalog.listProducts({ division: typeof division === 'string' ? division : undefined, search: typeof search === 'string' ? search.slice(0, 80) : undefined }));
}

export async function productDetail(req, res) {
  ok(res, await catalog.getProductBySlug(req.params.slug));
}

/** Public instant-price endpoint — the server-side twin of the browser calculator. */
export async function quote(req, res) {
  const product = await catalogRepo.findProduct(req.body.productId, { activeOnly: true });
  if (!product) throw ApiError.notFound('Product not found');
  ok(res, priceConfiguration(product, req.body.configuration));
}

export async function gallery(req, res) {
  const division = typeof req.query.division === 'string' ? req.query.division : undefined;
  ok(res, await catalog.listGallery({ division }));
}
