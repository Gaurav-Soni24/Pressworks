import { calculatePrice } from '@pressworks/shared';

/** The configuration a product opens with: its defaults, overridden by any valid URL params. */
export function initialConfiguration(product, params) {
  const num = (k) => {
    const v = params?.get(k);
    return v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined;
  };
  const m = params?.get('m');
  return {
    widthMm: num('w') ?? product.sizing.defaultWidthMm,
    heightMm: num('h') ?? product.sizing.defaultHeightMm,
    materialKey: product.materials.some((x) => x.key === m) ? m : product.materials[0].key,
    quantity: num('q') ?? product.quantity.default,
  };
}

/** Lowest per-unit price (incl. VAT) at the default size — the "from" price on tiles. */
export function fromPrice(product) {
  const tiers = product.pricing.volumeTiers ?? [];
  const bestQty = Math.min(product.quantity.max, tiers.length ? tiers[tiers.length - 1].minQty : product.quantity.default);
  const cheapest = [...product.materials].sort((a, b) => a.priceMultiplier - b.priceMultiplier)[0];
  return calculatePrice(product, {
    widthMm: product.sizing.defaultWidthMm,
    heightMm: product.sizing.defaultHeightMm,
    materialKey: cheapest.key,
    quantity: bestQty,
  });
}

export const configToParams = (c, extra = {}) =>
  new URLSearchParams({ w: c.widthMm, h: c.heightMm, m: c.materialKey, q: c.quantity, ...extra });
