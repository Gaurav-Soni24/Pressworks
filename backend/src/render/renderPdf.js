import PDFDocument from 'pdfkit';
import { MM_TO_PT, layoutText } from '@pressworks/shared';
import { measureText, pdfFontFor } from './fonts.js';

/**
 * Vector PDF output. Text stays as real type (not pixels) so it prints crisp at
 * any size. Pages are trim size plus bleed on every side; the background runs
 * to the bleed edge. Drawing happens in millimetres via a page-level scale.
 */
function drawPage(doc, design, { bleedMm, row, images }) {
  const totalW = design.widthMm + bleedMm * 2;
  const totalH = design.heightMm + bleedMm * 2;
  doc.addPage({ size: [totalW * MM_TO_PT, totalH * MM_TO_PT], margin: 0 });
  doc.save();
  doc.scale(MM_TO_PT);
  doc.rect(0, 0, totalW, totalH).fill(design.background ?? '#ffffff');
  doc.translate(bleedMm, bleedMm);

  for (const el of design.elements ?? []) {
    doc.save();
    if (el.rotation) doc.rotate(el.rotation, { origin: [el.x + el.width / 2, el.y + el.height / 2] });

    if (el.type === 'text') {
      const t = layoutText(el, measureText, row);
      doc.font(pdfFontFor(el)).fontSize(t.fontSizeMm).fillColor(el.color ?? '#000000');
      const gaps = Math.max(0, [...t.text].length - 1);
      const width = doc.widthOfString(t.text) + gaps * t.trackingMm;
      const left = t.anchor === 'start' ? t.x : t.anchor === 'end' ? t.x - width : t.x - width / 2;
      doc.text(t.text, left, t.baselineY, { lineBreak: false, characterSpacing: t.trackingMm, baseline: 'alphabetic' });
    } else if (el.type === 'image') {
      const image = images?.get(String(el.assetId));
      if (image) doc.image(image.buffer, el.x, el.y, { fit: [el.width, el.height], align: 'center', valign: 'center' });
    } else if (el.type === 'shape') {
      const path =
        el.shape === 'ellipse'
          ? doc.ellipse(el.x + el.width / 2, el.y + el.height / 2, el.width / 2, el.height / 2)
          : doc.roundedRect(el.x, el.y, el.width, el.height, el.radius ?? 0);
      const hasFill = el.fill && el.fill !== 'none';
      const hasStroke = el.stroke && el.stroke !== 'none' && el.strokeWidth > 0;
      if (hasStroke) doc.lineWidth(el.strokeWidth);
      if (hasFill && hasStroke) path.fillAndStroke(el.fill, el.stroke);
      else if (hasFill) path.fill(el.fill);
      else if (hasStroke) path.stroke(el.stroke);
    }
    doc.restore();
  }
  doc.restore();
}

/**
 * Renders one page per row (or a single page when `rows` is empty) into a PDF buffer.
 */
export function renderDesignPdf(design, { bleedMm = 0, rows = [null], images, title = 'Print file' } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false, info: { Title: title, Creator: 'Pressworks print engine' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    for (const row of rows.length ? rows : [null]) drawPage(doc, design, { bleedMm, row: row ?? undefined, images });
    doc.end();
  });
}

/** Wraps a raster (customer-uploaded PNG/SVG artwork) into a print PDF at trim + bleed. */
export function rasterToPdf(pngBuffer, { widthMm, heightMm, bleedMm, title }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false, info: { Title: title, Creator: 'Pressworks print engine' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const w = (widthMm + bleedMm * 2) * MM_TO_PT;
    const h = (heightMm + bleedMm * 2) * MM_TO_PT;
    doc.addPage({ size: [w, h], margin: 0 });
    doc.image(pngBuffer, 0, 0, { cover: [w, h], align: 'center', valign: 'center' });
    doc.end();
  });
}
