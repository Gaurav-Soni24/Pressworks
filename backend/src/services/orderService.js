import { calculatePrice, extractVariables, orientationOf, validateConfiguration } from '@pressworks/shared';
import { PAYMENT_STATUS, ROLES } from '../constants/index.js';
import { Design } from '../models/Design.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Proof } from '../models/Proof.js';
import { nextSequence } from '../models/Counter.js';
import { ApiError } from '../utils/ApiError.js';
import { getAccessibleAsset } from './assetService.js';
import { assertMatchesSize, assertPrintable } from './designService.js';

const ORDER_PREFIX = 'PW';

async function nextOrderNumber() {
  return `${ORDER_PREFIX}-${String(await nextSequence('order')).padStart(6, '0')}`;
}

export async function loadActiveProduct(productId) {
  const product = await Product.findOne({ _id: productId, isActive: true }).populate('division', 'key name');
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

/** Validates a configuration and returns the authoritative server-side price. */
export function priceConfiguration(product, configuration) {
  const errors = validateConfiguration(product, configuration);
  if (errors.length) throw ApiError.unprocessable('This configuration is not available', errors.map((message) => ({ field: 'configuration', message })));
  return calculatePrice(product, configuration);
}

function snapshotProduct(product) {
  return {
    name: product.name,
    slug: product.slug,
    divisionKey: product.division.key,
    divisionName: product.division.name,
    print: { bleedMm: product.print.bleedMm, safeMarginMm: product.print.safeMarginMm, dpi: product.print.dpi },
  };
}

const pickPricing = (p) => ({
  currency: p.currency,
  listUnitNet: p.listUnitNet,
  discountPct: p.discountPct,
  unitNet: p.unitNet,
  itemsNet: p.itemsNet,
  setupFee: p.setupFee,
  subtotalNet: p.subtotalNet,
  vatRate: p.vatRate,
  vat: p.vat,
  total: p.total,
});

/** Resolves the artwork for a new order and stores designer artwork as a saved design. */
async function resolveArtwork(user, product, configuration, artwork) {
  if (artwork.source === 'upload') {
    const asset = await getAccessibleAsset(artwork.uploadId, user, { kind: 'artwork' });
    return { artwork: { source: 'upload', upload: asset._id }, variables: [] };
  }

  const design = { ...artwork.design, widthMm: configuration.widthMm, heightMm: configuration.heightMm };
  assertMatchesSize(artwork.design, configuration);
  await assertPrintable(design, product, user);

  const fields = {
    name: artwork.name || `${product.name} — ${new Date().toLocaleDateString('en-GB')}`,
    widthMm: design.widthMm,
    heightMm: design.heightMm,
    background: design.background,
    elements: design.elements,
    materialKey: configuration.materialKey,
    quantity: configuration.quantity,
  };

  let saved = artwork.designId ? await Design.findOne({ _id: artwork.designId, owner: user._id }) : null;
  const unchangedApproved =
    saved?.status === 'approved' &&
    saved.background === fields.background &&
    JSON.stringify(saved.elements) === JSON.stringify(fields.elements);
  if (unchangedApproved) {
    // Reusing approved artwork as-is — keep the single saved copy.
  } else if (saved?.status === 'draft') {
    Object.assign(saved, fields);
    await saved.save();
  } else {
    saved = await Design.create({ ...fields, owner: user._id, product: product._id });
  }

  return { artwork: { source: 'designer', design: saved._id }, variables: extractVariables(design.elements) };
}

/**
 * Creates an order in the QUOTE stage: configuration validated, price
 * recalculated on the server, artwork validated against the print area, and
 * variable-data CSV matched to the design's {{placeholders}}.
 */
export async function createOrder(user, input, { reorderOf } = {}) {
  const product = await loadActiveProduct(input.productId);
  const configuration = { ...input.configuration };

  const { artwork, variables } = await resolveArtwork(user, product, configuration, input.artwork);

  let variableData;
  if (variables.length) {
    if (!product.supportsVariableData) throw ApiError.unprocessable('This product does not support variable data');
    if (!input.variableDataId)
      throw ApiError.unprocessable(`This design uses ${variables.map((v) => `{{${v}}}`).join(', ')} — attach a CSV with those columns`);
    const csv = await getAccessibleAsset(input.variableDataId, user, { kind: 'csv' });
    const missing = variables.filter((v) => !csv.csv.columns.includes(v));
    if (missing.length) throw ApiError.unprocessable(`The CSV is missing column(s): ${missing.join(', ')}`);
    // Variable-data jobs print one piece per CSV row.
    configuration.quantity = csv.csv.rowCount;
    variableData = { asset: csv._id, columns: csv.csv.columns, rowCount: csv.csv.rowCount };
  }

  const pricing = priceConfiguration(product, configuration);
  configuration.orientation = orientationOf(configuration.widthMm, configuration.heightMm);
  configuration.materialLabel = pricing.materialLabel;

  return Order.create({
    orderNumber: await nextOrderNumber(),
    customer: user._id,
    product: product._id,
    productSnapshot: snapshotProduct(product),
    configuration,
    pricing: { ...pickPricing(pricing), currency: product.pricing.currency },
    artwork,
    variableData,
    customerNotes: input.notes,
    reorderOf,
    stage: 'quote',
    stageHistory: [{ stage: 'quote', by: user._id, note: reorderOf ? 'Reorder from saved design' : 'Quote created' }],
  });
}

/** One-click reorder: same configuration and approved artwork, re-priced at today's rates. */
export async function reorder(orderId, user) {
  const original = await Order.findOne({ _id: orderId, customer: user._id });
  if (!original) throw ApiError.notFound('Order not found');
  if (!original.approvedProof) throw ApiError.conflict('Only orders with approved artwork can be reordered');

  const product = await loadActiveProduct(original.product);
  const approved = await Proof.findById(original.approvedProof);
  const configuration = {
    widthMm: original.configuration.widthMm,
    heightMm: original.configuration.heightMm,
    materialKey: original.configuration.materialKey,
    quantity: original.configuration.quantity,
  };
  const pricing = priceConfiguration(product, configuration);

  // The reorder points at the exact approved revision, not the (possibly edited) saved design.
  let artwork;
  if (approved.design?.elements) {
    const design = await Design.create({
      owner: user._id,
      product: product._id,
      name: `${original.productSnapshot.name} — reorder of ${original.orderNumber}`,
      ...approved.toObject().design,
      materialKey: configuration.materialKey,
      quantity: configuration.quantity,
      status: 'approved',
      approvedAt: new Date(),
    });
    artwork = { source: 'designer', design: design._id };
  } else {
    artwork = { source: 'upload', upload: approved.upload };
  }

  return Order.create({
    orderNumber: await nextOrderNumber(),
    customer: user._id,
    product: product._id,
    productSnapshot: snapshotProduct(product),
    configuration: { ...configuration, orientation: original.configuration.orientation, materialLabel: pricing.materialLabel },
    pricing: { ...pickPricing(pricing), currency: product.pricing.currency },
    artwork,
    variableData: original.variableData,
    reorderOf: original._id,
    stage: 'quote',
    stageHistory: [{ stage: 'quote', by: user._id, note: `Reorder of ${original.orderNumber}` }],
  });
}

/** Reorder from a saved, approved design (dashboard "Order again"). */
export async function orderFromDesign(designId, user, { quantity } = {}) {
  const design = await Design.findOne({ _id: designId, owner: user._id });
  if (!design) throw ApiError.notFound('Design not found');
  // Approved artwork that already went through proofing skips re-approval, like a reorder.
  const reorderOf = design.status === 'approved' ? design.lastOrder : undefined;
  return createOrder(
    user,
    {
    productId: design.product,
    configuration: {
      widthMm: design.widthMm,
      heightMm: design.heightMm,
      materialKey: design.materialKey,
      quantity: quantity ?? design.quantity ?? 1,
    },
    artwork: {
      source: 'designer',
      designId: design._id,
      name: design.name,
      design: { widthMm: design.widthMm, heightMm: design.heightMm, background: design.background, elements: design.elements },
    },
    },
    { reorderOf },
  );
}

export async function listCustomerOrders(user, { page, limit, skip }, { stage } = {}) {
  const filter = { customer: user._id, ...(stage && { stage }) };
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).select('-productionFiles.files.key -productionFiles.directory'),
    Order.countDocuments(filter),
  ]);
  return { items, total };
}

/**
 * Loads an order with role-appropriate visibility: customers only see their own
 * orders and never see production files.
 */
export async function getOrderFor(orderId, user) {
  const isAdmin = user.role === ROLES.ADMIN;
  const filter = isAdmin ? { _id: orderId } : { _id: orderId, customer: user._id };
  const order = await Order.findOne(filter)
    .populate('customer', 'name email company phone')
    .populate('artwork.design', 'name widthMm heightMm background elements status')
    .populate('artwork.upload', 'originalName extension size')
    .populate('variableData.asset', 'originalName csv')
    .populate('reorderOf', 'orderNumber');
  if (!order) throw ApiError.notFound('Order not found');
  if (!isAdmin) {
    const json = order.toJSON();
    json.productionFiles = { status: order.productionFiles.status, generatedAt: order.productionFiles.generatedAt };
    return json;
  }
  return order;
}

/** Customers may discard an unpaid quote. */
export async function cancelQuote(orderId, user) {
  const result = await Order.deleteOne({ _id: orderId, customer: user._id, 'payment.status': PAYMENT_STATUS.UNPAID, stage: 'quote' });
  if (!result.deletedCount) throw ApiError.conflict('Only unpaid quotes can be removed');
}
