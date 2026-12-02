import mongoose from 'mongoose';
import { STAGES } from '@pressworks/shared';
import { FILE_STATUS, PAYMENT_STATUS } from '../constants/index.js';

const { Schema } = mongoose;

const historySchema = new Schema(
  {
    stage: { type: String, enum: STAGES, required: true },
    at: { type: Date, default: Date.now },
    by: { type: Schema.Types.ObjectId, ref: 'User' },
    note: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const fileSchema = new Schema({
  kind: { type: String, enum: ['pdf', 'png', 'variable-zip', 'source'], required: true },
  label: String,
  filename: { type: String, required: true },
  key: { type: String, required: true },
  size: Number,
});

/**
 * One order is one production job: a configured product, its artwork, its
 * proofs and its print files. Product and price are snapshotted at checkout so
 * later catalogue edits never rewrite history (and invoices stay accurate).
 */
const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productSnapshot: {
      name: String,
      slug: String,
      divisionKey: { type: String, index: true },
      divisionName: String,
      print: { bleedMm: Number, safeMarginMm: Number, dpi: Number },
    },
    configuration: {
      widthMm: { type: Number, required: true },
      heightMm: { type: Number, required: true },
      orientation: String,
      materialKey: { type: String, required: true },
      materialLabel: String,
      quantity: { type: Number, required: true, min: 1 },
    },
    pricing: {
      currency: String,
      listUnitNet: Number,
      discountPct: Number,
      unitNet: Number,
      itemsNet: Number,
      setupFee: Number,
      subtotalNet: Number,
      vatRate: Number,
      vat: Number,
      total: Number,
    },

    artwork: {
      source: { type: String, enum: ['designer', 'upload'], required: true },
      design: { type: Schema.Types.ObjectId, ref: 'Design' },
      upload: { type: Schema.Types.ObjectId, ref: 'Asset' },
    },
    variableData: {
      asset: { type: Schema.Types.ObjectId, ref: 'Asset' },
      columns: [String],
      rowCount: Number,
    },

    stage: { type: String, enum: STAGES, default: 'quote', index: true },
    stageHistory: { type: [historySchema], default: [] },

    payment: {
      provider: String,
      status: { type: String, enum: Object.values(PAYMENT_STATUS), default: PAYMENT_STATUS.UNPAID },
      reference: String,
      sessionId: { type: String, index: true, sparse: true },
      paidAt: Date,
    },

    currentProofVersion: { type: Number, default: 0 },
    approvedProof: { type: Schema.Types.ObjectId, ref: 'Proof' },

    // Approval gate: files stay LOCKED until a proof is approved.
    productionFiles: {
      status: { type: String, enum: Object.values(FILE_STATUS), default: FILE_STATUS.LOCKED },
      directory: String,
      generatedAt: Date,
      error: String,
      files: { type: [fileSchema], default: [] },
    },

    customerNotes: { type: String, maxlength: 1000 },
    reorderOf: { type: Schema.Types.ObjectId, ref: 'Order' },
    completedAt: Date,
  },
  { timestamps: true },
);

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ stage: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

orderSchema.virtual('readyForProduction').get(function readyForProduction() {
  return this.productionFiles?.status === FILE_STATUS.READY;
});

orderSchema.set('toJSON', { virtuals: true, transform: (_d, ret) => { delete ret.__v; return ret; } });

export const Order = mongoose.model('Order', orderSchema);
