import { describe, expect, it } from 'vitest';
import { calculatePrice, fitText, findOutOfBounds, validateConfiguration } from '@pressworks/shared';

const product = {
  sizing: { minMm: 20, maxMm: 300, orientations: ['portrait', 'landscape'] },
  quantity: { min: 10, max: 10000 },
  materials: [
    { key: 'gloss', label: 'Gloss', priceMultiplier: 1 },
    { key: 'holo', label: 'Holographic', priceMultiplier: 1.5 },
  ],
  pricing: {
    baseUnitPrice: 10,
    pricePerCm2: 2,
    minUnitPrice: 15,
    setupFee: 500,
    vatRate: 0.2,
    volumeTiers: [
      { minQty: 100, discountPct: 10 },
      { minQty: 500, discountPct: 20 },
    ],
  },
};

describe('pricing engine', () => {
  it('prices by area, material and quantity', () => {
    // 50×50 mm = 25 cm² → 10 + 25×2 = 60p per unit
    const p = calculatePrice(product, { widthMm: 50, heightMm: 50, materialKey: 'gloss', quantity: 10 });
    expect(p.listUnitNet).toBe(60);
    expect(p.itemsNet).toBe(600);
    expect(p.subtotalNet).toBe(1100); // + setup fee
    expect(p.vat).toBe(220);
    expect(p.total).toBe(1320);
  });

  it('applies the material multiplier', () => {
    const p = calculatePrice(product, { widthMm: 50, heightMm: 50, materialKey: 'holo', quantity: 10 });
    expect(p.listUnitNet).toBe(90);
  });

  it('enforces the minimum unit price', () => {
    // 20×20 mm computes to 18p; a 30p floor must win.
    const floored = { ...product, pricing: { ...product.pricing, minUnitPrice: 30 } };
    const p = calculatePrice(floored, { widthMm: 20, heightMm: 20, materialKey: 'gloss', quantity: 10 });
    expect(p.listUnitNet).toBe(30);
  });

  it('applies volume discounts automatically from the tier floor', () => {
    const below = calculatePrice(product, { widthMm: 50, heightMm: 50, materialKey: 'gloss', quantity: 99 });
    const at = calculatePrice(product, { widthMm: 50, heightMm: 50, materialKey: 'gloss', quantity: 100 });
    const higher = calculatePrice(product, { widthMm: 50, heightMm: 50, materialKey: 'gloss', quantity: 500 });
    expect(below.discountPct).toBe(0);
    expect(below.nextTier).toEqual({ minQty: 100, discountPct: 10, unitsAway: 1 });
    expect(at.discountPct).toBe(10);
    expect(at.unitNet).toBe(54);
    expect(at.savings).toBe(600);
    expect(higher.discountPct).toBe(20);
    expect(higher.nextTier).toBeNull();
  });

  it('validates configuration bounds, orientation, material and quantity', () => {
    expect(validateConfiguration(product, { widthMm: 50, heightMm: 50, materialKey: 'gloss', quantity: 10 })).toEqual([]);
    const errors = validateConfiguration(
      { ...product, sizing: { ...product.sizing, orientations: ['landscape'] } },
      { widthMm: 10, heightMm: 400, materialKey: 'nope', quantity: 5 },
    );
    expect(errors).toHaveLength(5);
  });
});

describe('text fitting', () => {
  // A fake monospace font: every glyph is 0.5 em wide.
  const measure = (text, sizePt) => [...text].length * 0.5 * sizePt * 0.3528;

  it('shrinks text from its preferred size until it fits', () => {
    const fit = fitText({ text: 'ABCDEFGHIJ', width: 50, height: 30, fontSize: 60, fit: { mode: 'shrink', minFontSize: 8, maxFontSize: 60 } }, measure);
    expect(fit.overflow).toBe(false);
    expect(measure('ABCDEFGHIJ', fit.fontSize)).toBeLessThanOrEqual(50);
  });

  it('tightens tracking once the minimum size is reached', () => {
    const fit = fitText({ text: 'ABCDEFGHIJ', width: 14.5, height: 30, fontSize: 8, tracking: 50, fit: { mode: 'shrink', minFontSize: 8, maxFontSize: 8, minTracking: -50 } }, measure);
    expect(fit.fontSize).toBe(8);
    expect(fit.tracking).toBeLessThan(50);
    expect(fit.overflow).toBe(false);
  });

  it('reports overflow when content cannot fit within the rules', () => {
    const fit = fitText({ text: 'A very long name indeed', width: 5, height: 30, fontSize: 20, fit: { mode: 'shrink', minFontSize: 12, maxFontSize: 20 } }, measure);
    expect(fit.overflow).toBe(true);
  });
});

describe('print-area constraint', () => {
  const design = (el) => ({ widthMm: 100, heightMm: 50, elements: [{ id: 'a', rotation: 0, ...el }] });

  it('accepts elements inside the safe area', () => {
    expect(findOutOfBounds(design({ x: 5, y: 5, width: 90, height: 40 }), 5)).toEqual([]);
  });

  it('rejects elements crossing the safe margin, including after rotation', () => {
    expect(findOutOfBounds(design({ x: 2, y: 5, width: 50, height: 10 }), 5)).toEqual(['a']);
    expect(findOutOfBounds(design({ x: 10, y: 10, width: 80, height: 30, rotation: 45 }), 5)).toEqual(['a']);
  });
});
