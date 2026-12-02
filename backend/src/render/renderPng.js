import sharp from 'sharp';
import { buildSvg, mmToPx } from '@pressworks/shared';
import { measureText } from './fonts.js';

const MAX_EDGE_PX = 12000;

/**
 * Rasterises a design to PNG.
 * @param {object} design   { widthMm, heightMm, background, elements }
 * @param {object} options  { dpi, bleedMm, row, images }
 */
export async function renderDesignPng(design, { dpi = 300, bleedMm = 0, row, images } = {}) {
  const totalWidthMm = design.widthMm + bleedMm * 2;
  const totalHeightMm = design.heightMm + bleedMm * 2;
  const scale = Math.min(1, MAX_EDGE_PX / mmToPx(Math.max(totalWidthMm, totalHeightMm), dpi));
  const widthPx = mmToPx(totalWidthMm, dpi) * scale;

  const svg = buildSvg(design, {
    measure: measureText,
    row,
    bleedMm,
    widthPx,
    resolveImage: (el) => images?.get(String(el.assetId))?.dataUri,
  });

  return sharp(Buffer.from(svg))
    .png({ compressionLevel: 9 })
    .withMetadata({ density: Math.round(dpi * scale) })
    .toBuffer();
}
