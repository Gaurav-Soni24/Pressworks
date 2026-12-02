import { FONT_STACKS, extractVariables, instantiateTemplate, layoutText } from '@pressworks/shared';
import { memo, useId, useMemo } from 'react';
import { assetUrl } from '@/lib/api';
import { measureText } from '@/lib/textMeasure';

/** Placeholder values used to preview variable-data designs before a CSV is attached. */
const SAMPLE_VALUES = { bib: '1042', number: '88', name: 'Ava Walsh', first: 'Ava', last: 'Walsh', team: 'Northside RC', category: 'Senior', year: '2026' };
export const sampleRow = (elements) =>
  Object.fromEntries(extractVariables(elements).map((key) => [key, SAMPLE_VALUES[key] ?? key.toUpperCase()]));

const rotate = (el) => (el.rotation ? `rotate(${el.rotation} ${el.x + el.width / 2} ${el.y + el.height / 2})` : undefined);

/**
 * Renders one artwork element as SVG using the shared typesetting, so the
 * on-screen result matches the server's proof and print file.
 */
export const ArtworkElement = memo(function ArtworkElement({ el, row, imageSrc }) {
  if (el.type === 'text') {
    const t = layoutText(el, measureText, row);
    return (
      <text
        x={t.x}
        y={t.baselineY}
        textAnchor={t.anchor}
        fontFamily={FONT_STACKS[el.fontFamily] ?? FONT_STACKS.sans}
        fontWeight={el.fontWeight === 'bold' ? 700 : 400}
        fontSize={t.fontSizeMm}
        letterSpacing={t.trackingMm}
        fill={el.color}
        transform={rotate(el)}
        style={{ whiteSpace: 'pre' }}
      >
        {t.text}
      </text>
    );
  }
  if (el.type === 'image') {
    return (
      <image
        href={imageSrc ?? (el.assetId ? assetUrl(el.assetId) : undefined)}
        x={el.x}
        y={el.y}
        width={el.width}
        height={el.height}
        preserveAspectRatio="xMidYMid meet"
        transform={rotate(el)}
      />
    );
  }
  if (el.type === 'shape') {
    const paint = { fill: el.fill ?? 'none', stroke: el.stroke ?? 'none', strokeWidth: el.strokeWidth ?? 0 };
    return el.shape === 'ellipse' ? (
      <ellipse cx={el.x + el.width / 2} cy={el.y + el.height / 2} rx={el.width / 2} ry={el.height / 2} {...paint} transform={rotate(el)} />
    ) : (
      <rect x={el.x} y={el.y} width={el.width} height={el.height} rx={el.radius ?? 0} {...paint} transform={rotate(el)} />
    );
  }
  return null;
});

/**
 * Static, trimmed preview of a design (product tiles, saved designs, orders).
 * `cornerRadiusMm` clips to the cut shape so it reads as the finished piece.
 */
export function ArtworkPreview({ design, row, cornerRadiusMm = 0, className, title, shadow = true }) {
  const clipId = useId();
  const resolvedRow = useMemo(() => row ?? sampleRow(design.elements), [row, design.elements]);
  return (
    <svg
      viewBox={`0 0 ${design.widthMm} ${design.heightMm}`}
      className={className}
      role="img"
      aria-label={title ?? 'Artwork preview'}
      style={shadow ? { filter: 'drop-shadow(0 6px 14px rgb(22 24 26 / 0.16))' } : undefined}
    >
      <defs>
        <clipPath id={clipId}>
          <rect width={design.widthMm} height={design.heightMm} rx={cornerRadiusMm} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width={design.widthMm} height={design.heightMm} fill={design.background ?? '#ffffff'} />
        {(design.elements ?? []).map((el) => (
          <ArtworkElement key={el.id} el={el} row={resolvedRow} />
        ))}
      </g>
    </svg>
  );
}

/** Preview of a product's template at its default size. */
export function TemplatePreview({ product, template, className }) {
  const design = useMemo(() => {
    const size = { widthMm: product.sizing.defaultWidthMm, heightMm: product.sizing.defaultHeightMm };
    return { ...size, background: template.background, elements: instantiateTemplate(template, { ...size, safeMarginMm: product.print.safeMarginMm }) };
  }, [product, template]);
  return <ArtworkPreview design={design} cornerRadiusMm={product.print.cornerRadiusMm} className={className} title={`${product.name} — ${template.name}`} />;
}
