import { applyVariables, extractVariables, fitText, layoutText } from '@pressworks/shared';
import { describe, expect, it } from 'vitest';

// Deterministic metrics: every glyph is 0.6 em wide (in mm, 1pt ≈ 0.3528mm).
const measure = (text, sizePt) => String(text).length * sizePt * 0.6 * 0.3528;
const base = { id: 't', type: 'text', x: 0, y: 0, width: 40, height: 12, fontSize: 30, tracking: 0, align: 'center', fontFamily: 'sans', fontWeight: 'bold', color: '#000', rotation: 0 };

describe('variable data + fitting', () => {
  it('extracts and fills {{placeholders}}', () => {
    expect(extractVariables([{ type: 'text', text: '{{bib}} {{name}}' }, { type: 'text', text: '{{bib}}' }])).toEqual(['bib', 'name']);
    expect(applyVariables('No. {{bib}}', { bib: '42' })).toBe('No. 42');
  });

  it('shrinks long names to fit their box instead of overflowing', () => {
    const el = { ...base, text: '{{name}}', fit: { mode: 'shrink', minFontSize: 6, maxFontSize: 30, minTracking: -40 } };
    const short = layoutText(el, measure, { name: 'Al' });
    const long = layoutText(el, measure, { name: 'Bartholomew Featherstonehaugh' });
    expect(long.overflow).toBe(false);
    expect(long.fontSizeMm).toBeLessThan(short.fontSizeMm);
  });

  it('reports overflow when even the minimum size cannot fit', () => {
    const el = { ...base, width: 5, text: 'A very long line of text', fit: { mode: 'shrink', minFontSize: 20, maxFontSize: 30, minTracking: 0 } };
    expect(fitText(el, measure).overflow).toBe(true);
  });
});
