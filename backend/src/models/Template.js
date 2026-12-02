import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * A starting layout for a product. Element geometry is stored as fractions
 * (0–1) of the printable area so one template works at every custom size.
 * Each text placeholder carries its own fitting rules (shrink-to-fit,
 * min/max font size, tracking).
 */
const templateSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    group: { type: String, trim: true, maxlength: 60, default: 'General' },
    background: { type: String, default: '#ffffff' },
    elements: { type: [Schema.Types.Mixed], default: [] },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Template = mongoose.model('Template', templateSchema);
