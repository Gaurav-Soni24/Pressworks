import mongoose from 'mongoose';

const { Schema } = mongoose;

const materialSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    priceMultiplier: { type: Number, required: true, min: 0.1, max: 20, default: 1 },
  },
  { _id: false },
);

const tierSchema = new Schema(
  {
    minQty: { type: Number, required: true, min: 2 },
    discountPct: { type: Number, required: true, min: 0, max: 90 },
  },
  { _id: false },
);

const presetSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    widthMm: { type: Number, required: true },
    heightMm: { type: Number, required: true },
  },
  { _id: false },
);

/**
 * A parameter-driven product: one document models every size, material,
 * orientation and quantity. Prices are integer pence, VAT-exclusive.
 */
const productSchema = new Schema(
  {
    division: { type: Schema.Types.ObjectId, ref: 'Division', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    summary: { type: String, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000 },
    highlights: [{ type: String, trim: true, maxlength: 120 }],
    turnaroundDays: { type: Number, default: 5, min: 1 },

    sizing: {
      minMm: { type: Number, required: true, min: 5 },
      maxMm: { type: Number, required: true, max: 2000 },
      defaultWidthMm: { type: Number, required: true },
      defaultHeightMm: { type: Number, required: true },
      orientations: { type: [String], enum: ['portrait', 'landscape'], default: ['portrait', 'landscape'] },
      presets: { type: [presetSchema], default: [] },
    },
    materials: {
      type: [materialSchema],
      validate: [(v) => v.length > 0, 'At least one material is required'],
    },
    quantity: {
      min: { type: Number, default: 1, min: 1 },
      max: { type: Number, default: 10000 },
      default: { type: Number, default: 50 },
    },
    pricing: {
      currency: { type: String, default: 'GBP' },
      baseUnitPrice: { type: Number, required: true, min: 0 },
      pricePerCm2: { type: Number, required: true, min: 0 },
      minUnitPrice: { type: Number, default: 0, min: 0 },
      setupFee: { type: Number, default: 0, min: 0 },
      vatRate: { type: Number, default: 0.2, min: 0, max: 1 },
      volumeTiers: { type: [tierSchema], default: [] },
    },
    // Production spec: how print files for this product are generated.
    print: {
      bleedMm: { type: Number, default: 2, min: 0, max: 10 },
      safeMarginMm: { type: Number, default: 3, min: 0, max: 50 },
      dpi: { type: Number, default: 300, min: 72, max: 1200 },
      cornerRadiusMm: { type: Number, default: 0, min: 0 },
    },
    supportsVariableData: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

productSchema.index({ name: 'text', summary: 'text' });

export const Product = mongoose.model('Product', productSchema);
