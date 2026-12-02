import { findOutOfBounds } from '@pressworks/shared';
import { Design } from '../models/Design.js';
import { Product } from '../models/Product.js';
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
  const product = await Product.findById(productId);
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

export async function listDesigns(user, { page, limit, skip }, { status } = {}) {
  const filter = { owner: user._id, ...(status && { status }) };
  const [items, total] = await Promise.all([
    Design.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({ path: 'product', select: 'name slug division print sizing', populate: { path: 'division', select: 'key name' } }),
    Design.countDocuments(filter),
  ]);
  return { items, total };
}

export async function getOwnDesign(id, user) {
  const design = await Design.findOne({ _id: id, owner: user._id }).populate({
    path: 'product',
    populate: { path: 'division', select: 'key name' },
  });
  if (!design) throw ApiError.notFound('Design not found');
  return design;
}

export async function createDesign(user, input) {
  const product = await loadProduct(input.productId);
  await assertPrintable(input, product, user);
  return Design.create({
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
  const design = await Design.findOne({ _id: id, owner: user._id });
  if (!design) throw ApiError.notFound('Design not found');
  const product = await loadProduct(design.product);
  const next = { ...design.toObject(), ...input };
  await assertPrintable(next, product, user);
  // Editing approved artwork creates a fresh draft so the approved version stays intact.
  Object.assign(design, input, design.status === 'approved' && input.elements ? { status: 'draft', approvedAt: null } : {});
  await design.save();
  return design;
}

export async function deleteDesign(id, user) {
  const result = await Design.deleteOne({ _id: id, owner: user._id });
  if (!result.deletedCount) throw ApiError.notFound('Design not found');
}
