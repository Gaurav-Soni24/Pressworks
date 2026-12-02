/**
 * Per-placeholder text fitting: shrink-to-fit, horizontal tracking and
 * min/max font size, so variable content (names, race numbers) always fits
 * its print area. Runs live in the designer and authoritatively on the server.
 *
 * `measure(text, fontSizePt)` is injected so the same algorithm works with a
 * browser canvas and with server-side font metrics. It returns the width in mm
 * without any tracking applied.
 */
import { PT_TO_MM } from './units.js';

const SIZE_STEP_PT = 0.25;
const TRACKING_STEP = 5; // thousandths of an em
export const LINE_HEIGHT = 1.15;

export function textWidthMm(text, sizePt, tracking, measure) {
  const gaps = Math.max(0, [...text].length - 1);
  return measure(text, sizePt) + gaps * (tracking / 1000) * sizePt * PT_TO_MM;
}

const round = (n) => Math.round(n * 100) / 100;

/**
 * Order of operations: shrink the type from its preferred size down to the
 * placeholder's minimum; if it still overflows, tighten tracking down to the
 * minimum tracking; if it *still* overflows, report it so the UI can warn.
 *
 * @returns {{ fontSize: number, tracking: number, overflow: boolean }}
 */
export function fitText(element, measure) {
  const text = element.text ?? '';
  const fit = element.fit ?? { mode: 'none' };
  const tracking = element.tracking ?? 0;
  const boxW = element.width;
  // The box height also caps the size so glyphs never spill vertically.
  const heightCapPt = element.height / (LINE_HEIGHT * PT_TO_MM);

  if (fit.mode !== 'shrink') {
    const fontSize = element.fontSize;
    const overflow =
      textWidthMm(text, fontSize, tracking, measure) > boxW + 0.01 || fontSize > heightCapPt + 0.01;
    return { fontSize, tracking, overflow };
  }

  const maxSize = Math.min(fit.maxFontSize ?? element.fontSize, element.fontSize, heightCapPt);
  const minSize = Math.min(fit.minFontSize ?? maxSize, maxSize);
  const minTracking = Math.min(fit.minTracking ?? tracking, tracking);

  for (let size = maxSize; size >= minSize - 1e-9; size -= SIZE_STEP_PT) {
    if (textWidthMm(text, size, tracking, measure) <= boxW)
      return { fontSize: round(size), tracking, overflow: false };
  }
  for (let t = tracking - TRACKING_STEP; t >= minTracking; t -= TRACKING_STEP) {
    if (textWidthMm(text, minSize, t, measure) <= boxW)
      return { fontSize: round(minSize), tracking: t, overflow: false };
  }
  return { fontSize: round(minSize), tracking: minTracking, overflow: true };
}

const TOKEN = /\{\{\s*([\w-]+)\s*\}\}/g;

/** Replaces {{column}} tokens with values from a CSV row (variable-data printing). */
export function applyVariables(text, row = {}) {
  return String(text ?? '').replace(TOKEN, (_, key) =>
    row[key] !== undefined ? String(row[key]) : `{{${key}}}`,
  );
}

/** All variable tokens a design expects, e.g. ['name', 'bib']. */
export function extractVariables(elements = []) {
  const keys = new Set();
  for (const el of elements) {
    if (el.type !== 'text') continue;
    for (const match of String(el.text ?? '').matchAll(TOKEN)) keys.add(match[1]);
  }
  return [...keys];
}
