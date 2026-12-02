import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Artwork saved against a customer account. Geometry is in millimetres of the
 * trimmed product, so the same document drives the browser preview, the proof
 * render and the print file.
 */
const designSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    widthMm: { type: Number, required: true },
    heightMm: { type: Number, required: true },
    background: { type: String, default: '#ffffff' },
    elements: { type: [Schema.Types.Mixed], default: [] },
    // Configuration remembered for "order again".
    materialKey: String,
    quantity: Number,
    status: { type: String, enum: ['draft', 'approved'], default: 'draft', index: true },
    approvedAt: Date,
    lastOrder: { type: Schema.Types.ObjectId, ref: 'Order' },
  },
  { timestamps: true },
);

designSchema.index({ owner: 1, updatedAt: -1 });

export const Design = mongoose.model('Design', designSchema);
