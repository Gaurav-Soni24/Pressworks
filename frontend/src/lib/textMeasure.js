import { FONT_STACKS, PT_TO_MM } from '@pressworks/shared';

/**
 * Browser-side text measurement for the shared fitting algorithm. Measured once
 * at 100px and scaled, using the same font families the print engine uses
 * (Helvetica/Arial, Times, Courier), so live fitting matches the server render.
 */
const REFERENCE_PX = 100;
const cache = new Map();
let ctx;

export function measureText(text, sizePt, element = {}) {
  const weight = element.fontWeight === 'bold' ? 700 : 400;
  const family = FONT_STACKS[element.fontFamily] ?? FONT_STACKS.sans;
  const key = `${weight}|${family}|${text}`;
  let ratio = cache.get(key);
  if (ratio === undefined) {
    ctx ??= document.createElement('canvas').getContext('2d');
    ctx.font = `${weight} ${REFERENCE_PX}px ${family}`;
    ratio = ctx.measureText(String(text)).width / REFERENCE_PX;
    if (cache.size > 5000) cache.clear();
    cache.set(key, ratio);
  }
  return ratio * sizePt * PT_TO_MM;
}
