/**
 * Pricing engine — the single source of truth for every price in the platform.
 *
 * The web client runs it for an instant price while the customer changes options;
 * the API runs the exact same function again when an order is created, so a price
 * coming from the browser is never trusted.
 *
 * All amounts are integer minor units (pence). Catalogue rates are VAT-exclusive;
 * the breakdown exposes VAT-inclusive figures for display.
 */

export const DEFAULT_VAT_RATE = 0.2;

export const areaCm2 = (widthMm, heightMm) => (widthMm * heightMm) / 100;

/** Highest tier whose floor the quantity has reached, or null. */
export function resolveVolumeTier(tiers = [], quantity) {
  return (
    [...tiers].filter((tier) => quantity >= tier.minQty).sort((a, b) => b.minQty - a.minQty)[0] ??
    null
  );
}

/** The next tier the customer could unlock — powers "order 40 more to save 15%". */
export function nextVolumeTier(tiers = [], quantity) {
  return (
    [...tiers].filter((tier) => tier.minQty > quantity).sort((a, b) => a.minQty - b.minQty)[0] ??
    null
  );
}

/**
 * @param {object} product  { pricing, materials }
 * @param {object} config   { widthMm, heightMm, materialKey, quantity }
 */
export function calculatePrice(product, config) {
  const { pricing, materials = [] } = product;
  const quantity = Math.max(0, Math.floor(config.quantity || 0));
  const material = materials.find((m) => m.key === config.materialKey) ?? materials[0];
  const multiplier = material?.priceMultiplier ?? 1;
  const vatRate = pricing.vatRate ?? DEFAULT_VAT_RATE;

  const area = areaCm2(config.widthMm, config.heightMm);
  const rawUnit = (pricing.baseUnitPrice + area * pricing.pricePerCm2) * multiplier;
  const listUnitNet = Math.max(pricing.minUnitPrice ?? 0, Math.round(rawUnit));

  const tier = resolveVolumeTier(pricing.volumeTiers, quantity);
  const discountPct = tier?.discountPct ?? 0;
  const unitNet = Math.round(listUnitNet * (1 - discountPct / 100));

  const itemsNet = unitNet * quantity;
  const setupFee = quantity > 0 ? (pricing.setupFee ?? 0) : 0;
  const subtotalNet = itemsNet + setupFee;
  const vat = Math.round(subtotalNet * vatRate);
  const total = subtotalNet + vat;

  const next = nextVolumeTier(pricing.volumeTiers, quantity);

  return {
    currency: pricing.currency ?? 'GBP',
    quantity,
    areaCm2: Math.round(area * 100) / 100,
    materialKey: material?.key ?? null,
    materialLabel: material?.label ?? null,
    listUnitNet,
    discountPct,
    unitNet,
    unitGross: Math.round(unitNet * (1 + vatRate)),
    itemsNet,
    setupFee,
    subtotalNet,
    vatRate,
    vat,
    total,
    savings: (listUnitNet - unitNet) * quantity,
    nextTier: next
      ? { minQty: next.minQty, discountPct: next.discountPct, unitsAway: next.minQty - quantity }
      : null,
  };
}

export function formatMoney(minor, currency = 'GBP', locale = 'en-GB') {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format((minor ?? 0) / 100);
}
