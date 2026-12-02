import sharp from 'sharp';
import * as assetRepo from '../repositories/assets.js';
import { storage } from '../services/storageService.js';

const RASTER_DENSITY = 300;

/**
 * Loads every image an artwork references, once, as PNG/JPEG buffers that both
 * sharp (via data URIs) and PDFKit can consume. SVG and WebP logos are
 * rasterised at print density.
 */
export async function loadImages(elements = []) {
  const ids = [...new Set(elements.filter((e) => e.type === 'image' && e.assetId).map((e) => String(e.assetId)))];
  const assets = ids.length ? await assetRepo.findByIds(ids) : [];
  const images = new Map();
  for (const asset of assets) {
    const raw = await storage.read(asset.key);
    const usable = ['png', 'jpg'].includes(asset.extension)
      ? raw
      : await sharp(raw, { density: RASTER_DENSITY }).png().toBuffer();
    const mime = asset.extension === 'jpg' ? 'image/jpeg' : 'image/png';
    images.set(String(asset._id), { buffer: usable, dataUri: `data:${mime};base64,${usable.toString('base64')}` });
  }
  return images;
}
