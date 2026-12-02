import mongoose from 'mongoose';
import { PROOF_STATUSES } from '@pressworks/shared';

const { Schema } = mongoose;

/**
 * One immutable proof revision (v1, v2, ...) of an order's artwork. The design
 * is snapshotted, so what the customer approved is exactly what gets printed,
 * even if the saved design is edited later. Kept in its own collection so an
 * order's revision history can grow without bloating the order document.
 */
const proofSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    version: { type: Number, required: true, min: 1 },
    source: { type: String, enum: ['designer', 'upload', 'admin', 'reorder'], required: true },
    design: {
      widthMm: Number,
      heightMm: Number,
      background: String,
      elements: [Schema.Types.Mixed],
    },
    upload: { type: Schema.Types.ObjectId, ref: 'Asset' },
    previewKey: String, // server-rendered PNG of this exact revision
    status: { type: String, enum: PROOF_STATUSES, default: 'pending' },
    note: { type: String, maxlength: 1000 }, // message from whoever issued it
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },

    // Approval log: who approved which version, and when.
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date,
    approvedFromIp: String,

    changeRequest: {
      message: { type: String, maxlength: 1000 },
      by: { type: Schema.Types.ObjectId, ref: 'User' },
      at: Date,
    },
  },
  { timestamps: true },
);

proofSchema.index({ order: 1, version: 1 }, { unique: true });

export const Proof = mongoose.model('Proof', proofSchema);
