import { calculatePrice, extractVariables, orientationOf, validateConfiguration } from '@pressworks/shared';
import { ROLES } from '../constants/index.js';
import { one, tx } from '../db/index.js';
import { toAsset } from '../db/mappers.js';
import * as catalog from '../repositories/catalog.js';
import * as designs from '../repositories/designs.js';
import * as orders from '../repositories/orders.js';
import * as proofs from '../repositories/proofs.js';
import { ApiError } from '../utils/ApiError.js';
import { getAccessibleAsset } from './assetService.js';
import { assertMatchesSize, assertPrintable } from './designService.js';

export async function loadActiveProduct(productId) {
  const product = await catalog.findProduct(productId, { activeOnly: true });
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

const pickPricing = (p, currency) => ({
  currency,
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

  let saved = artwork.designId ? await designs.findById(artwork.designId, { ownerId: user._id }) : null;
  const unchangedApproved =
    saved?.status === 'approved' && saved.background === fields.background && JSON.stringify(saved.elements) === JSON.stringify(fields.elements);
  if (unchangedApproved) {
    // Reusing approved artwork as-is — keep the single saved copy.
  } else if (saved?.status === 'draft') {
    saved = await designs.update(saved._id, fields, { owner: user._id });
  } else {
    saved = await designs.create({ ...fields, owner: user._id, product: product._id });
  }

  return { artwork: { source: 'designer', design: saved._id }, variables: extractVariables(design.elements) };
}

/** Inserts the order and its first history entry atomically. */
async function insertQuote(user, data, note) {
  return tx(async () => {
    const id = await orders.insert({ ...data, orderNumber: await orders.nextOrderNumber(), customer: user._id });
    await orders.addHistory(id, { stage: 'quote', by: user._id, note });
    return orders.find(id);
  });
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

  return insertQuote(
    user,
    {
      product: product._id,
      productSnapshot: snapshotProduct(product),
      configuration,
      pricing: pickPricing(pricing, product.pricing.currency ?? 'GBP'),
      artwork,
      variableData,
      customerNotes: input.notes,
      reorderOf,
    },
    reorderOf ? 'Reorder from saved design' : 'Quote created',
  );
}

/** One-click reorder: same configuration and approved artwork, re-priced at today's rates. */
export async function reorder(orderId, user) {
  const original = await orders.find(orderId, { customer: user._id });
  if (!original) throw ApiError.notFound('Order not found');
  if (!original.approvedProof) throw ApiError.conflict('Only orders with approved artwork can be reordered');

  const product = await loadActiveProduct(original.product);
  const approved = await proofs.findById(original.approvedProof);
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
    const design = await designs.create({
      owner: user._id,
      product: product._id,
      name: `${original.productSnapshot.name} — reorder of ${original.orderNumber}`,
      ...approved.design,
      materialKey: configuration.materialKey,
      quantity: configuration.quantity,
      status: 'approved',
      approvedAt: new Date(),
    });
    artwork = { source: 'designer', design: design._id };
  } else {
    artwork = { source: 'upload', upload: approved.upload };
  }

  return insertQuote(
    user,
    {
      product: product._id,
      productSnapshot: snapshotProduct(product),
      configuration: { ...configuration, orientation: original.configuration.orientation, materialLabel: pricing.materialLabel },
      pricing: pickPricing(pricing, product.pricing.currency ?? 'GBP'),
      artwork,
      variableData: original.variableData,
      reorderOf: original._id,
    },
    `Reorder of ${original.orderNumber}`,
  );
}

/** Reorder from a saved, approved design (dashboard "Order again"). */
export async function orderFromDesign(designId, user, { quantity } = {}) {
  const design = await designs.findById(designId, { ownerId: user._id });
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

/** Customers never see where production files are stored. */
function hideProductionPaths(order) {
  return { ...order, productionFiles: { status: order.productionFiles.status, generatedAt: order.productionFiles.generatedAt } };
}

export async function listCustomerOrders(user, paging, { stage } = {}) {
  const { items, total } = await orders.listForCustomer(user._id, paging, { stage });
  return { items: items.map(hideProductionPaths), total };
}

/** Embeds the related records the order page shows (design, upload, CSV, original order). */
async function embedRelations(order) {
  const [design, upload, csv, original] = await Promise.all([
    order.artwork.design ? designs.findById(order.artwork.design) : null,
    order.artwork.upload ? one('select * from assets where id = $1', [order.artwork.upload]) : null,
    order.variableData?.asset ? one('select * from assets where id = $1', [order.variableData.asset]) : null,
    order.reorderOf ? one('select id, order_number from orders where id = $1', [order.reorderOf]) : null,
  ]);
  const uploadAsset = toAsset(upload);
  const csvAsset = toAsset(csv);
  return {
    ...order,
    artwork: {
      ...order.artwork,
      design: design
        ? { _id: design._id, name: design.name, widthMm: design.widthMm, heightMm: design.heightMm, background: design.background, elements: design.elements, status: design.status }
        : order.artwork.design,
      upload: uploadAsset ? { _id: uploadAsset._id, originalName: uploadAsset.originalName, extension: uploadAsset.extension, size: uploadAsset.size } : order.artwork.upload,
    },
    variableData: order.variableData && {
      ...order.variableData,
      asset: csvAsset ? { _id: csvAsset._id, originalName: csvAsset.originalName, csv: csvAsset.csv } : order.variableData.asset,
    },
    reorderOf: original ? { _id: original.id, orderNumber: original.order_number } : order.reorderOf,
  };
}

/**
 * Loads an order with role-appropriate visibility: customers only see their own
 * orders and never see production file locations.
 */
export async function getOrderFor(orderId, user) {
  const isAdmin = user.role === ROLES.ADMIN;
  const order = await orders.find(orderId, { customer: isAdmin ? undefined : user._id, withCustomer: true });
  if (!order) throw ApiError.notFound('Order not found');
  const full = await embedRelations(order);
  return isAdmin ? full : hideProductionPaths(full);
}

/** Customers may discard an unpaid quote. */
export async function cancelQuote(orderId, user) {
  if (!(await orders.removeQuote(orderId, user._id))) throw ApiError.conflict('Only unpaid quotes can be removed');
}
