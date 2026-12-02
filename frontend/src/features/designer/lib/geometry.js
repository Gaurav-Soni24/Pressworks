import { clampToArea } from '@pressworks/shared';

const MIN_SIZE_MM = 2;

export const safeArea = (design, safeMarginMm) => ({
  x: safeMarginMm,
  y: safeMarginMm,
  width: design.widthMm - safeMarginMm * 2,
  height: design.heightMm - safeMarginMm * 2,
});

const rotateVec = (x, y, deg) => {
  const r = (deg * Math.PI) / 180;
  return { x: x * Math.cos(r) - y * Math.sin(r), y: x * Math.sin(r) + y * Math.cos(r) };
};

export function moveElement(start, dx, dy, area) {
  return clampToArea({ ...start, x: start.x + dx, y: start.y + dy }, area);
}

/**
 * Resizes from a corner handle while the opposite corner stays pinned in
 * place, correctly for rotated elements. `handle` is [sx, sy] in {-1, 1}.
 */
export function resizeElement(start, handle, dx, dy, { keepAspect, area }) {
  const [sx, sy] = handle;
  const local = rotateVec(dx, dy, -(start.rotation ?? 0));
  let width = Math.max(MIN_SIZE_MM, start.width + sx * local.x);
  let height = Math.max(MIN_SIZE_MM, start.height + sy * local.y);
  if (keepAspect) {
    const ratio = start.width / start.height;
    if (Math.abs(local.x) * start.height > Math.abs(local.y) * start.width) height = width / ratio;
    else width = height * ratio;
  }
  const shift = rotateVec((sx * (width - start.width)) / 2, (sy * (height - start.height)) / 2, start.rotation ?? 0);
  const cx = start.x + start.width / 2 + shift.x;
  const cy = start.y + start.height / 2 + shift.y;
  return clampToArea({ ...start, width, height, x: cx - width / 2, y: cy - height / 2 }, area);
}

/** Rotation follows the pointer around the element centre; Shift snaps to 15°, and it gently snaps to right angles. */
export function rotateElement(start, pointer, { snap, area }) {
  const cx = start.x + start.width / 2;
  const cy = start.y + start.height / 2;
  let angle = (Math.atan2(pointer.y - cy, pointer.x - cx) * 180) / Math.PI + 90;
  angle = ((angle + 540) % 360) - 180;
  if (snap) angle = Math.round(angle / 15) * 15;
  else {
    const nearest = Math.round(angle / 90) * 90;
    if (Math.abs(angle - nearest) < 3) angle = nearest;
  }
  return clampToArea({ ...start, rotation: Math.round(angle * 10) / 10 }, area);
}

let counter = 0;
export const newId = (prefix) => {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}`;
};

/** Factory defaults for new elements, centred in the safe area. */
export function createElement(type, area, extra = {}) {
  const centre = (w, h) => ({ x: area.x + (area.width - w) / 2, y: area.y + (area.height - h) / 2, width: w, height: h });
  if (type === 'text') {
    const w = Math.min(area.width, Math.max(30, area.width * 0.7));
    const h = Math.min(area.height, Math.max(8, area.height * 0.18));
    return {
      id: newId('text'),
      type: 'text',
      text: 'Your text',
      fontFamily: 'sans',
      fontWeight: 'bold',
      fontSize: 24,
      color: '#16181a',
      align: 'center',
      tracking: 0,
      rotation: 0,
      fit: { mode: 'shrink', minFontSize: 6, maxFontSize: 24, minTracking: -40 },
      ...centre(w, h),
      ...extra,
    };
  }
  if (type === 'image') {
    const ratio = extra.aspect ?? 1;
    const maxW = area.width * 0.5;
    const maxH = area.height * 0.5;
    const w = Math.min(maxW, maxH * ratio);
    const h = w / ratio;
    const { aspect: _aspect, ...rest } = extra;
    return { id: newId('image'), type: 'image', rotation: 0, ...centre(w, h), ...rest };
  }
  const size = Math.min(area.width, area.height) * 0.4;
  return {
    id: newId('shape'),
    type: 'shape',
    shape: extra.shape ?? 'rect',
    fill: '#e4572e',
    stroke: 'none',
    strokeWidth: 0,
    radius: 0,
    rotation: 0,
    ...centre(extra.shape === 'ellipse' ? size : size * 1.4, size),
    ...extra,
  };
}

/** Template geometry ↔ millimetres (templates are stored as fractions of the safe area). */
export function toTemplateElements(elements, design, safeMarginMm) {
  const area = safeArea(design, safeMarginMm);
  const r = (n) => Math.round(n * 10000) / 10000;
  return elements.map((el) => ({
    ...el,
    x: r((el.x - area.x) / area.width),
    y: r((el.y - area.y) / area.height),
    width: r(el.width / area.width),
    height: r(el.height / area.height),
  }));
}
