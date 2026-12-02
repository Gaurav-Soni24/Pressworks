import mongoose from 'mongoose';
import { ASSET_KINDS } from '../constants/index.js';

const { Schema } = mongoose;

/** Metadata for an uploaded file. The bytes live in the storage driver under `key`. */
const assetSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    kind: { type: String, enum: Object.values(ASSET_KINDS), required: true },
    originalName: { type: String, required: true, maxlength: 200 },
    mimeType: { type: String, required: true },
    extension: { type: String, required: true },
    size: { type: Number, required: true },
    key: { type: String, required: true, unique: true },
    widthPx: Number,
    heightPx: Number,
    isPublic: { type: Boolean, default: false },
    // CSV variable-data sheets keep their parsed header for validation.
    csv: {
      columns: [String],
      rowCount: Number,
    },
  },
  { timestamps: true },
);

export const Asset = mongoose.model('Asset', assetSchema);
