import { findOutOfBounds } from '@pressworks/shared';
import * as catalog from '../repositories/catalog.js';
import * as designs from '../repositories/designs.js';
import { ApiError } from '../utils/ApiError.js';
import { getAccessibleAsset } from './assetService.js';

const SIZE_TOLERANCE_MM = 0.5;

/**
 * Server-side enforcement of the designer's rules. The browser already blocks
 * unprintable layouts, but the API never trusts that: every element must sit
 * inside the product's safe area and every image must belong to the user.
 */
export async function assertPrintable(design, product, user) {
  const outside = findOutOfBounds(design, product.print.safeMarginMm);
  if (outside.length) {
    throw ApiError.unprocessable('Some artwork sits outside the print area', [
      { field: 'design.elements', message: `${outside.length} element(s) extend beyond the safe print area` },
    ]);
  }
  const imageIds = design.elements.filter((el) => el.type === 'image').map((el) => el.assetId);
  for (const id of new Set(imageIds)) await getAccessibleAsset(id, user, { kind: ['image', 'gallery'] });
}

export function assertMatchesSize(design, configuration) {
  const off =
    Math.abs(design.widthMm - configuration.widthMm) > SIZE_TOLERANCE_MM ||
    Math.abs(design.heightMm - configuration.heightMm) > SIZE_TOLERANCE_MM;
  if (off) throw ApiError.unprocessable('The artwork size does not match the configured product size');
}

async function loadProduct(productId) {
  const product = await catalog.findProduct(productId);
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

export const listDesigns = (user, paging, { status } = {}) => designs.listForOwner(user._id, paging, { status });

export async function getOwnDesign(id, user) {
  const design = await designs.findWithProduct(id, user._id);
  if (!design) throw ApiError.notFound('Design not found');
  return design;
}

export async function createDesign(user, input) {
  const product = await loadProduct(input.productId);
  await assertPrintable(input, product, user);
  return designs.create({
    owner: user._id,
    product: product._id,
    name: input.name,
    widthMm: input.widthMm,
    heightMm: input.heightMm,
    background: input.background,
    elements: input.elements,
    materialKey: input.materialKey,
    quantity: input.quantity,
  });
}

export async function updateDesign(id, user, input) {
  const design = await designs.findById(id, { ownerId: user._id });
  if (!design) throw ApiError.notFound('Design not found');
  const product = await loadProduct(design.product);
  await assertPrintable({ ...design, ...input }, product, user);
  // Editing approved artwork turns it back into a draft until it is proofed again.
  const reset = design.status === 'approved' && input.elements ? { status: 'draft', approvedAt: null } : {};
  return designs.update(id, { ...input, ...reset }, { owner: user._id });
}

export async function deleteDesign(id, user) {
  if (!(await designs.remove(id, user._id))) throw ApiError.notFound('Design not found');
}
