import { instantiateTemplate, rotatedBounds } from '@pressworks/shared';
import { describe, expect, it } from 'vitest';
import { moveElement, resizeElement, rotateElement, safeArea, toTemplateElements } from '@/features/designer/lib/geometry';

const design = { widthMm: 100, heightMm: 60 };
const area = safeArea(design, 5);
const box = { id: 'a', type: 'shape', x: 20, y: 20, width: 30, height: 10, rotation: 0 };

describe('designer geometry', () => {
  it('computes the safe area inside the margin', () => {
    expect(area).toEqual({ x: 5, y: 5, width: 90, height: 50 });
  });

  it('never lets a dragged element leave the print area', () => {
    const moved = moveElement(box, 500, 500, area);
    expect(moved.x + moved.width).toBeLessThanOrEqual(95 + 1e-9);
    expect(moved.y + moved.height).toBeLessThanOrEqual(55 + 1e-9);
    const back = moveElement(box, -500, -500, area);
    expect(back.x).toBeGreaterThanOrEqual(5);
    expect(back.y).toBeGreaterThanOrEqual(5);
  });

  it('pins the opposite corner when resizing from the bottom-right handle', () => {
    const resized = resizeElement(box, [1, 1], 10, 5, { keepAspect: false, area });
    expect(resized.x).toBeCloseTo(20);
    expect(resized.y).toBeCloseTo(20);
    expect(resized.width).toBeCloseTo(40);
    expect(resized.height).toBeCloseTo(15);
  });

  it('keeps the aspect ratio when asked', () => {
    const resized = resizeElement(box, [1, 1], 15, 0, { keepAspect: true, area });
    expect(resized.width / resized.height).toBeCloseTo(3);
  });

  it('snaps rotation to 15° steps with Shift and keeps the rotated box inside the area', () => {
    const centre = { x: 35, y: 25 };
    const rotated = rotateElement(box, { x: centre.x + 10, y: centre.y + 3 }, { snap: true, area });
    expect(rotated.rotation % 15).toBe(0);
    const b = rotatedBounds(rotated);
    expect(b.minX).toBeGreaterThanOrEqual(5 - 1e-6);
    expect(b.maxX).toBeLessThanOrEqual(95 + 1e-6);
  });

  it('round-trips a design through template fractions at any size', () => {
    const els = [{ ...box, type: 'text', text: 'Hi', fontSize: 12 }];
    const fractions = toTemplateElements(els, design, 5);
    const back = instantiateTemplate({ elements: fractions }, { ...design, safeMarginMm: 5 });
    expect(back[0].x).toBeCloseTo(20);
    expect(back[0].width).toBeCloseTo(30);
    const bigger = instantiateTemplate({ elements: fractions }, { widthMm: 200, heightMm: 120, safeMarginMm: 5 });
    expect(bigger[0].width).toBeGreaterThan(30);
  });
});
