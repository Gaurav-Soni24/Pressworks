import mongoose from 'mongoose';

/**
 * A product family (Labels & Stickers, Trophies, ...). Divisions are data, not
 * code, so a seventh division is added from the admin panel without a deploy.
 */
const divisionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    tagline: { type: String, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 600 },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Division = mongoose.model('Division', divisionSchema);
