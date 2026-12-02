import { Division } from '../models/Division.js';
import { GalleryItem } from '../models/GalleryItem.js';
import { Product } from '../models/Product.js';
import { Template } from '../models/Template.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/pagination.js';

export async function listDivisions({ includeInactive = false } = {}) {
  const divisions = await Division.find(includeInactive ? {} : { isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  const counts = await Product.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$division', count: { $sum: 1 }, minPrice: { $min: '$pricing.minUnitPrice' } } }]);
  const byId = new Map(counts.map((c) => [String(c._id), c]));
  return divisions.map((d) => ({ ...d, productCount: byId.get(String(d._id))?.count ?? 0 }));
}

export async function listProducts({ division, search, includeInactive = false } = {}) {
  const filter = includeInactive ? {} : { isActive: true };
  if (division) {
    const div = await Division.findOne({ key: division });
    if (!div) return [];
    filter.division = div._id;
  }
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };
  return Product.find(filter).populate('division', 'key name').sort({ sortOrder: 1, name: 1 });
}

export async function getProductBySlug(slug) {
  const product = await Product.findOne({ slug, isActive: true }).populate('division', 'key name tagline');
  if (!product) throw ApiError.notFound('Product not found');
  const templates = await Template.find({ product: product._id, isActive: true }).sort({ isDefault: -1, name: 1 });
  return { product, templates };
}

export async function listGallery({ division } = {}) {
  const filter = { isPublished: true };
  if (division) {
    const div = await Division.findOne({ key: division });
    if (!div) return [];
    filter.division = div._id;
  }
  return GalleryItem.find(filter)
    .sort({ sortOrder: 1, createdAt: -1 })
    .populate('division', 'key name')
    .populate('product', 'name slug')
    .populate('image', 'widthPx heightPx');
}
