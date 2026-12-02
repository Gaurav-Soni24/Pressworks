import mongoose from 'mongoose';

const { Schema } = mongoose;

/** A piece of produced work shown in the public gallery, organised by division. */
const galleryItemSchema = new Schema(
  {
    division: { type: Schema.Types.ObjectId, ref: 'Division', required: true, index: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    client: { type: String, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 400 },
    specs: { type: String, trim: true, maxlength: 160 },
    image: { type: Schema.Types.ObjectId, ref: 'Asset', required: true },
    isPublished: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const GalleryItem = mongoose.model('GalleryItem', galleryItemSchema);
