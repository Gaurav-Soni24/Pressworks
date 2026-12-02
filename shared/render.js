/**
 * Artwork layout shared by the browser and the print engine.
 *
 * A design is { widthMm, heightMm, background, elements[] } in trim-size
 * millimetres. `layoutText` turns a text placeholder into exact typesetting
 * (fitted size, tracking, anchor, baseline) and `buildSvg` produces the SVG the
 * server rasterises into proofs and PNG print files. The designer canvas uses
 * the same `layoutText`, so the on-screen preview matches the printed file.
 */
import { applyVariables, fitText } from './fitting.js';
import { PT_TO_MM } from './units.js';

export const FONT_STACKS = {
  sans: 'Helvetica, Arial, sans-serif',
  serif: "'Times New Roman', Times, serif",
  mono: "'Courier New', Courier, monospace",
};

export const FONT_LABELS = { sans: 'Sans (Helvetica)', serif: 'Serif (Times)', mono: 'Mono (Courier)' };

/** Distance from the vertical centre of a line to its baseline, as a fraction of the font size. */
export const BASELINE_FACTOR = 0.35;

export function layoutText(element, measure, row) {
  const text = row ? applyVariables(element.text, row) : (element.text ?? '');
  const fitted = fitText({ ...element, text }, (t, size) => measure(t, size, element));
  const fontSizeMm = fitted.fontSize * PT_TO_MM;
  const align = element.align ?? 'center';
  const x =
    align === 'left' ? element.x : align === 'right' ? element.x + element.width : element.x + element.width / 2;
  return {
    text,
    ...fitted,
    fontSizeMm,
    trackingMm: (fitted.tracking / 1000) * fontSizeMm,
    anchor: align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle',
    x,
    baselineY: element.y + element.height / 2 + fontSizeMm * BASELINE_FACTOR,
  };
}

const escapeXml = (value) =>
  String(value).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

const rotation = (el) =>
  el.rotation ? ` transform="rotate(${el.rotation} ${el.x + el.width / 2} ${el.y + el.height / 2})"` : '';

function elementSvg(el, { measure, row, resolveImage }) {
  if (el.type === 'text') {
    const t = layoutText(el, measure, row);
    return `<text x="${t.x}" y="${t.baselineY}" text-anchor="${t.anchor}" font-family="${escapeXml(
      FONT_STACKS[el.fontFamily] ?? FONT_STACKS.sans,
    )}" font-weight="${el.fontWeight === 'bold' ? 700 : 400}" font-size="${t.fontSizeMm}" letter-spacing="${
      t.trackingMm
    }" fill="${escapeXml(el.color ?? '#000000')}"${rotation(el)}>${escapeXml(t.text)}</text>`;
  }
  if (el.type === 'image') {
    const href = resolveImage?.(el);
    if (!href) return '';
    return `<image href="${escapeXml(href)}" x="${el.x}" y="${el.y}" width="${el.width}" height="${
      el.height
    }" preserveAspectRatio="xMidYMid meet"${rotation(el)}/>`;
  }
  if (el.type === 'shape') {
    const paint = `fill="${escapeXml(el.fill ?? 'none')}" stroke="${escapeXml(el.stroke ?? 'none')}" stroke-width="${
      el.strokeWidth ?? 0
    }"`;
    if (el.shape === 'ellipse') {
      return `<ellipse cx="${el.x + el.width / 2}" cy="${el.y + el.height / 2}" rx="${el.width / 2}" ry="${
        el.height / 2
      }" ${paint}${rotation(el)}/>`;
    }
    return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${el.radius ?? 0}" ${paint}${rotation(
      el,
    )}/>`;
  }
  return '';
}

/**
 * @param {object} design  { widthMm, heightMm, background, elements }
 * @param {object} options { measure, row?, bleedMm?, resolveImage?, widthPx? }
 */
export function buildSvg(design, { measure, row, bleedMm = 0, resolveImage, widthPx } = {}) {
  const w = design.widthMm + bleedMm * 2;
  const h = design.heightMm + bleedMm * 2;
  const size = widthPx ? ` width="${Math.round(widthPx)}" height="${Math.round((widthPx * h) / w)}"` : '';
  const body = (design.elements ?? []).map((el) => elementSvg(el, { measure, row, resolveImage })).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-bleedMm} ${-bleedMm} ${w} ${h}"${size}><rect x="${-bleedMm}" y="${-bleedMm}" width="${w}" height="${h}" fill="${escapeXml(
    design.background ?? '#ffffff',
  )}"/>${body}</svg>`;
}

/** Converts template geometry (fractions of the safe area) into millimetres for a concrete size. */
export function instantiateTemplate(template, { widthMm, heightMm, safeMarginMm }) {
  const areaW = widthMm - safeMarginMm * 2;
  const areaH = heightMm - safeMarginMm * 2;
  return (template.elements ?? []).map((el) => ({
    ...el,
    x: safeMarginMm + el.x * areaW,
    y: safeMarginMm + el.y * areaH,
    width: el.width * areaW,
    height: el.height * areaH,
  }));
}

/** Rescales a design's elements when the customer changes the product size. */
export function rescaleElements(elements, from, to) {
  const sx = to.widthMm / from.widthMm;
  const sy = to.heightMm / from.heightMm;
  return elements.map((el) => ({ ...el, x: el.x * sx, y: el.y * sy, width: el.width * sx, height: el.height * sy }));
}

/**
 * Print-area constraint check used by the API: every element's rotated
 * bounding box must sit inside the safe area. Returns offending element ids.
 */
export function findOutOfBounds(design, safeMarginMm) {
  const minX = safeMarginMm - 0.01;
  const minY = safeMarginMm - 0.01;
  const maxX = design.widthMm - safeMarginMm + 0.01;
  const maxY = design.heightMm - safeMarginMm + 0.01;
  return (design.elements ?? [])
    .filter((el) => {
      const b = rotatedBounds(el);
      return b.minX < minX || b.minY < minY || b.maxX > maxX || b.maxY > maxY;
    })
    .map((el) => el.id);
}

export function rotatedBounds(el) {
  const rad = ((el.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const bw = el.width * cos + el.height * sin;
  const bh = el.width * sin + el.height * cos;
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  return { minX: cx - bw / 2, minY: cy - bh / 2, maxX: cx + bw / 2, maxY: cy + bh / 2, width: bw, height: bh };
}

/**
 * Pulls an element back inside the safe area (used live while dragging, so
 * unprintable artwork can never be created in the first place).
 */
export function clampToArea(el, area) {
  const b = rotatedBounds(el);
  let { x, y, width, height } = el;
  // Shrink first if the rotated box is larger than the area.
  const scale = Math.min(1, area.width / b.width, area.height / b.height);
  if (scale < 1) {
    const cx = x + width / 2;
    const cy = y + height / 2;
    width *= scale;
    height *= scale;
    x = cx - width / 2;
    y = cy - height / 2;
  }
  const nb = rotatedBounds({ ...el, x, y, width, height });
  if (nb.minX < area.x) x += area.x - nb.minX;
  if (nb.maxX > area.x + area.width) x -= nb.maxX - (area.x + area.width);
  if (nb.minY < area.y) y += area.y - nb.minY;
  if (nb.maxY > area.y + area.height) y -= nb.maxY - (area.y + area.height);
  return { ...el, x, y, width, height };
}
