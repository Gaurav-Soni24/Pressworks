import * as catalog from '../repositories/catalog.js';
import { ApiError } from '../utils/ApiError.js';

export const listDivisions = (options) => catalog.listDivisions(options);

export const listProducts = (options) => catalog.listProducts(options);

export async function getProductBySlug(slug) {
  const product = await catalog.findProductBySlug(slug);
  if (!product) throw ApiError.notFound('Product not found');
  const templates = await catalog.listTemplates(product._id, { activeOnly: true });
  return { product, templates };
}

export const listGallery = ({ division } = {}) => catalog.listGallery({ division, publishedOnly: true });
