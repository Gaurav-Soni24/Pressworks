import { z } from 'zod';

/**
 * The product editor works in friendly units (pounds, VAT as a percentage);
 * the API stores integer pence and a VAT fraction. These helpers convert
 * both ways so the conversion lives in exactly one place.
 */

export const slugify = (value) =>
  String(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);

const num = (label = 'Enter a number') => z.number({ error: label });
const keyRx = /^[a-z0-9-]+$/;

export const productFormSchema = z
  .object({
    division: z.string().min(1, 'Choose a division'),
    name: z.string().trim().min(2, 'Enter a name').max(80),
    slug: z.string().trim().min(2).max(80).regex(keyRx, 'Lowercase letters, numbers and dashes only'),
    summary: z.string().trim().max(200),
    description: z.string().trim().max(2000),
    highlights: z.array(z.object({ value: z.string().trim().max(120) })).max(8),
    turnaroundDays: num().int().min(1).max(60),
    sizing: z.object({
      minMm: num().min(5, 'At least 5 mm'),
      maxMm: num().max(2000, 'At most 2000 mm'),
      defaultWidthMm: num().positive(),
      defaultHeightMm: num().positive(),
      orientations: z.array(z.enum(['portrait', 'landscape'])).min(1, 'Allow at least one orientation'),
      presets: z.array(z.object({ label: z.string().trim().min(1, 'Label required').max(40), widthMm: num().positive(), heightMm: num().positive() })).max(12),
    }),
    materials: z
      .array(
        z.object({
          key: z.string().trim().min(1, 'Key required').max(40).regex(keyRx, 'a-z, 0-9, dashes'),
          label: z.string().trim().min(1, 'Label required').max(60),
          description: z.string().trim().max(160),
          priceMultiplier: num().min(0.1).max(20),
        }),
      )
      .min(1, 'Add at least one material')
      .max(12),
    quantity: z.object({ min: num().int().min(1), max: num().int().max(100000), default: num().int().min(1) }),
    pricing: z.object({
      currency: z.string().trim().length(3, '3-letter code'),
      basePounds: num().min(0),
      pricePerCm2: num().min(0),
      minUnitPounds: num().min(0),
      setupPounds: num().min(0),
      vatPct: num().min(0).max(100),
      volumeTiers: z.array(z.object({ minQty: num().int().min(2), discountPct: num().min(0).max(90) })).max(10),
    }),
    print: z.object({
      bleedMm: num().min(0).max(10),
      safeMarginMm: num().min(0).max(50),
      dpi: num().int().min(72).max(1200),
      cornerRadiusMm: num().min(0).max(200),
    }),
    supportsVariableData: z.boolean(),
    isActive: z.boolean(),
    sortOrder: num().int(),
  })
  .refine((p) => p.sizing.minMm < p.sizing.maxMm, { message: 'Must be below the maximum', path: ['sizing', 'minMm'] })
  .refine((p) => p.quantity.min <= p.quantity.max, { message: 'Must not exceed the maximum', path: ['quantity', 'min'] })
  .refine((p) => p.quantity.default >= p.quantity.min && p.quantity.default <= p.quantity.max, { message: 'Must sit between min and max', path: ['quantity', 'default'] })
  .refine((p) => p.sizing.defaultWidthMm >= p.sizing.minMm && p.sizing.defaultWidthMm <= p.sizing.maxMm, { message: 'Outside the size range', path: ['sizing', 'defaultWidthMm'] })
  .refine((p) => p.sizing.defaultHeightMm >= p.sizing.minMm && p.sizing.defaultHeightMm <= p.sizing.maxMm, { message: 'Outside the size range', path: ['sizing', 'defaultHeightMm'] })
  .refine((p) => new Set(p.materials.map((m) => m.key)).size === p.materials.length, { message: 'Material keys must be unique', path: ['materials'] });

export const EMPTY_PRODUCT = {
  division: '',
  name: '',
  slug: '',
  summary: '',
  description: '',
  highlights: [],
  turnaroundDays: 5,
  sizing: { minMm: 20, maxMm: 300, defaultWidthMm: 100, defaultHeightMm: 100, orientations: ['portrait', 'landscape'], presets: [] },
  materials: [{ key: 'standard', label: 'Standard', description: '', priceMultiplier: 1 }],
  quantity: { min: 1, max: 10000, default: 50 },
  pricing: { currency: 'GBP', basePounds: 0.1, pricePerCm2: 1, minUnitPounds: 0.15, setupPounds: 0, vatPct: 20, volumeTiers: [{ minQty: 100, discountPct: 10 }] },
  print: { bleedMm: 2, safeMarginMm: 3, dpi: 300, cornerRadiusMm: 0 },
  supportsVariableData: false,
  isActive: true,
  sortOrder: 0,
};

const pence = (pounds) => Math.round(Number(pounds) * 100);
const pounds = (minor) => Math.round(minor) / 100;

export function toFormValues(product) {
  return {
    division: product.division?._id ?? product.division ?? '',
    name: product.name,
    slug: product.slug,
    summary: product.summary ?? '',
    description: product.description ?? '',
    highlights: (product.highlights ?? []).map((value) => ({ value })),
    turnaroundDays: product.turnaroundDays ?? 5,
    sizing: {
      minMm: product.sizing.minMm,
      maxMm: product.sizing.maxMm,
      defaultWidthMm: product.sizing.defaultWidthMm,
      defaultHeightMm: product.sizing.defaultHeightMm,
      orientations: product.sizing.orientations ?? [],
      presets: (product.sizing.presets ?? []).map(({ label, widthMm, heightMm }) => ({ label, widthMm, heightMm })),
    },
    materials: product.materials.map(({ key, label, description, priceMultiplier }) => ({ key, label, description: description ?? '', priceMultiplier })),
    quantity: { min: product.quantity.min, max: product.quantity.max, default: product.quantity.default },
    pricing: {
      currency: product.pricing.currency ?? 'GBP',
      basePounds: pounds(product.pricing.baseUnitPrice),
      pricePerCm2: product.pricing.pricePerCm2,
      minUnitPounds: pounds(product.pricing.minUnitPrice ?? 0),
      setupPounds: pounds(product.pricing.setupFee ?? 0),
      vatPct: Math.round((product.pricing.vatRate ?? 0.2) * 1000) / 10,
      volumeTiers: (product.pricing.volumeTiers ?? []).map(({ minQty, discountPct }) => ({ minQty, discountPct })),
    },
    print: {
      bleedMm: product.print.bleedMm,
      safeMarginMm: product.print.safeMarginMm,
      dpi: product.print.dpi,
      cornerRadiusMm: product.print.cornerRadiusMm ?? 0,
    },
    supportsVariableData: Boolean(product.supportsVariableData),
    isActive: product.isActive !== false,
    sortOrder: product.sortOrder ?? 0,
  };
}

/** Pricing block in API units — also what the live preview feeds to calculatePrice. */
export const toApiPricing = (p) => ({
  currency: p.currency.toUpperCase(),
  baseUnitPrice: pence(p.basePounds),
  pricePerCm2: Number(p.pricePerCm2),
  minUnitPrice: pence(p.minUnitPounds),
  setupFee: pence(p.setupPounds),
  vatRate: Number(p.vatPct) / 100,
  volumeTiers: [...p.volumeTiers].sort((a, b) => a.minQty - b.minQty),
});

export function toPayload(values) {
  const clean = (s) => (s?.trim() ? s.trim() : undefined);
  return {
    division: values.division,
    name: values.name.trim(),
    slug: values.slug.trim(),
    summary: clean(values.summary),
    description: clean(values.description),
    highlights: values.highlights.map((h) => h.value.trim()).filter(Boolean),
    turnaroundDays: values.turnaroundDays,
    sizing: values.sizing,
    materials: values.materials.map((m) => ({ ...m, description: clean(m.description) })),
    quantity: values.quantity,
    pricing: toApiPricing(values.pricing),
    print: values.print,
    supportsVariableData: values.supportsVariableData,
    isActive: values.isActive,
    sortOrder: values.sortOrder,
  };
}

/** Maps API field paths (pence fields) back onto the form's pound fields. */
export const API_TO_FORM_FIELD = {
  'pricing.baseUnitPrice': 'pricing.basePounds',
  'pricing.minUnitPrice': 'pricing.minUnitPounds',
  'pricing.setupFee': 'pricing.setupPounds',
  'pricing.vatRate': 'pricing.vatPct',
};
