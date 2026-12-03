import { z } from 'zod';
import { STAGES } from '@pressworks/shared';
import { FONT_FAMILIES, ROLES } from '../constants/index.js';

export const objectId = z.uuid('Invalid id');
export const idParams = z.object({ id: objectId });

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex colour');
const paint = z.union([hexColor, z.literal('none')]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const pageQuery = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
};

/* ---------------- Auth & profile ---------------- */

const password = z
  .string()
  .min(8, 'At least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  email: z.email('Enter a valid email').max(160),
  password,
  company: z.string().trim().max(120).optional(),
});

export const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password').max(128),
});

export const supabaseExchangeSchema = z.object({
  accessToken: z.string().min(1, 'Missing Supabase access token'),
  password: password.optional(),
});

export const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    company: z.string().trim().max(120),
    phone: z.string().trim().max(30),
    marketingOptIn: z.boolean(),
    address: z.object({
      line1: z.string().trim().max(120),
      line2: z.string().trim().max(120),
      city: z.string().trim().max(80),
      postcode: z.string().trim().max(20),
      country: z.string().trim().max(80),
    }).partial(),
  })
  .partial()
  .strict();

export const passwordSchema = z.object({ currentPassword: z.string().min(1), newPassword: password });

/* ---------------- Artwork elements ---------------- */

const elementBase = {
  id: z.string().min(1).max(40),
  name: z.string().max(60).optional(),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().positive().max(5000),
  height: z.number().positive().max(5000),
  rotation: z.number().min(-360).max(360).default(0),
  locked: z.boolean().optional(),
};

const fitSchema = z
  .object({
    mode: z.enum(['shrink', 'none']).default('none'),
    minFontSize: z.number().min(2).max(1000).optional(),
    maxFontSize: z.number().min(2).max(1000).optional(),
    minTracking: z.number().min(-200).max(1000).optional(),
  })
  .refine((f) => !f.minFontSize || !f.maxFontSize || f.minFontSize <= f.maxFontSize, 'Min size must not exceed max size');

const textElement = z.object({
  ...elementBase,
  type: z.literal('text'),
  text: z.string().max(200),
  fontFamily: z.enum(FONT_FAMILIES).default('sans'),
  fontWeight: z.enum(['normal', 'bold']).default('normal'),
  fontSize: z.number().min(2).max(1000),
  color: hexColor.default('#000000'),
  align: z.enum(['left', 'center', 'right']).default('center'),
  tracking: z.number().min(-200).max(1000).default(0),
  fit: fitSchema.optional(),
});

const imageElement = z.object({ ...elementBase, type: z.literal('image'), assetId: objectId });

const shapeElement = z.object({
  ...elementBase,
  type: z.literal('shape'),
  shape: z.enum(['rect', 'ellipse']),
  fill: paint.default('#000000'),
  stroke: paint.default('none'),
  strokeWidth: z.number().min(0).max(50).default(0),
  radius: z.number().min(0).max(500).default(0),
});

export const elementSchema = z.discriminatedUnion('type', [textElement, imageElement, shapeElement]);
export const elementsSchema = z.array(elementSchema).max(60, 'A design can hold up to 60 elements');

export const artworkDesignSchema = z.object({
  widthMm: z.number().positive(),
  heightMm: z.number().positive(),
  background: hexColor.default('#ffffff'),
  elements: elementsSchema,
});

/* ---------------- Designs ---------------- */

export const createDesignSchema = artworkDesignSchema.extend({
  productId: objectId,
  name: z.string().trim().min(1).max(80),
  materialKey: z.string().max(40).optional(),
  quantity: z.number().int().positive().optional(),
});

export const updateDesignSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    background: hexColor,
    elements: elementsSchema,
    materialKey: z.string().max(40),
    quantity: z.number().int().positive(),
  })
  .partial();

/* ---------------- Pricing & orders ---------------- */

export const configurationSchema = z.object({
  widthMm: z.number().positive(),
  heightMm: z.number().positive(),
  materialKey: z.string().min(1).max(40),
  quantity: z.number().int().positive(),
});

export const quoteSchema = z.object({ productId: objectId, configuration: configurationSchema });

export const createOrderSchema = z.object({
  productId: objectId,
  configuration: configurationSchema,
  artwork: z.discriminatedUnion('source', [
    z.object({ source: z.literal('designer'), design: artworkDesignSchema, designId: objectId.optional(), name: z.string().trim().max(80).optional() }),
    z.object({ source: z.literal('upload'), uploadId: objectId }),
  ]),
  variableDataId: objectId.optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const orderListQuery = z.object({ ...pageQuery, stage: z.enum(STAGES).optional() });

export const orderFromDesignSchema = z.object({ quantity: z.number().int().positive().optional() });

/* ---------------- Proofs ---------------- */

export const changeRequestSchema = z.object({ message: z.string().trim().min(5, 'Tell us what to change (5+ characters)').max(1000) });

export const revisionSchema = z
  .object({
    design: artworkDesignSchema.optional(),
    uploadId: objectId.optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .refine((v) => Boolean(v.design) !== Boolean(v.uploadId), 'Send either an edited design or an uploaded file');

export const adminProofSchema = z.object({ uploadId: objectId, note: z.string().trim().max(1000).optional() });

/* ---------------- Admin ---------------- */

export const userListQuery = z.object({
  ...pageQuery,
  search: z.string().trim().max(100).optional(),
  role: z.enum(Object.values(ROLES)).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const updateUserSchema = z
  .object({ role: z.enum(Object.values(ROLES)).optional(), isActive: z.boolean().optional() })
  .refine((v) => v.role !== undefined || v.isActive !== undefined, 'Nothing to update');

export const jobListQuery = z.object({
  ...pageQuery,
  search: z.string().trim().max(100).optional(),
  stage: z.enum(STAGES).optional(),
  view: z.enum(['active', 'archive', 'all']).optional(),
  division: z.string().max(40).optional(),
  customer: objectId.optional(),
  files: z.enum(['ready', 'locked']).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  sort: z.enum(['created', 'total', 'stage']).optional(),
  order: z.enum(['asc', 'desc']).optional(),
});

export const advanceSchema = z.object({ to: z.enum(STAGES), note: z.string().trim().max(500).optional() });

export const dateRangeQuery = z.object({ from: isoDate.optional(), to: isoDate.optional() });

const materialSchema = z.object({
  key: z.string().trim().regex(/^[a-z0-9-]+$/).max(40),
  label: z.string().trim().min(1).max(60),
  description: z.string().trim().max(160).optional(),
  priceMultiplier: z.number().min(0.1).max(20),
});

export const productSchema = z
  .object({
    division: objectId,
    name: z.string().trim().min(2).max(80),
    slug: z.string().trim().regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers and dashes only').max(80),
    summary: z.string().trim().max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    highlights: z.array(z.string().trim().max(120)).max(8).default([]),
    turnaroundDays: z.number().int().min(1).max(60).default(5),
    sizing: z.object({
      minMm: z.number().min(5),
      maxMm: z.number().max(2000),
      defaultWidthMm: z.number().positive(),
      defaultHeightMm: z.number().positive(),
      orientations: z.array(z.enum(['portrait', 'landscape'])).min(1),
      presets: z.array(z.object({ label: z.string().trim().min(1).max(40), widthMm: z.number().positive(), heightMm: z.number().positive() })).max(12).default([]),
    }),
    materials: z.array(materialSchema).min(1).max(12),
    quantity: z.object({ min: z.number().int().min(1), max: z.number().int().max(100000), default: z.number().int().min(1) }),
    pricing: z.object({
      currency: z.string().length(3).default('GBP'),
      baseUnitPrice: z.number().int().min(0),
      pricePerCm2: z.number().min(0),
      minUnitPrice: z.number().int().min(0).default(0),
      setupFee: z.number().int().min(0).default(0),
      vatRate: z.number().min(0).max(1).default(0.2),
      volumeTiers: z.array(z.object({ minQty: z.number().int().min(2), discountPct: z.number().min(0).max(90) })).max(10).default([]),
    }),
    print: z.object({
      bleedMm: z.number().min(0).max(10),
      safeMarginMm: z.number().min(0).max(50),
      dpi: z.number().int().min(72).max(1200),
      cornerRadiusMm: z.number().min(0).max(200).default(0),
    }),
    supportsVariableData: z.boolean().default(false),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().default(0),
  })
  .refine((p) => p.sizing.minMm < p.sizing.maxMm, { message: 'Minimum size must be below maximum', path: ['sizing', 'minMm'] })
  .refine((p) => p.quantity.min <= p.quantity.max, { message: 'Minimum quantity must not exceed maximum', path: ['quantity', 'min'] });

export const templateSchema = z.object({
  product: objectId,
  name: z.string().trim().min(1).max(80),
  group: z.string().trim().max(60).default('General'),
  background: hexColor.default('#ffffff'),
  // Template geometry is fractional (0–1 of the safe area).
  elements: z.array(elementSchema).max(60),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const divisionSchema = z.object({
  key: z.string().trim().regex(/^[a-z0-9-]+$/).max(40),
  name: z.string().trim().min(2).max(60),
  tagline: z.string().trim().max(140).optional(),
  description: z.string().trim().max(600).optional(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const gallerySchema = z.object({
  division: objectId,
  product: objectId.optional(),
  title: z.string().trim().min(2).max(100),
  client: z.string().trim().max(100).optional(),
  description: z.string().trim().max(400).optional(),
  specs: z.string().trim().max(160).optional(),
  image: objectId,
  isPublished: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export const uploadKindQuery = z.object({ kind: z.enum(['image', 'artwork', 'csv', 'gallery', 'proof']) });
