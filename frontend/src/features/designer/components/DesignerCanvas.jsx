import { layoutText } from '@pressworks/shared';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArtworkElement } from '@/components/shared/Artwork';
import { measureText } from '@/lib/textMeasure';
import { moveElement, resizeElement, rotateElement, safeArea } from '../lib/geometry';

const DRAG_THRESHOLD_PX = 3;
const HANDLES = [
  [-1, -1, 'nwse-resize'],
  [1, -1, 'nesw-resize'],
  [1, 1, 'nwse-resize'],
  [-1, 1, 'nesw-resize'],
];

function useElementSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

const rotateAttr = (el) => (el.rotation ? `rotate(${el.rotation} ${el.x + el.width / 2} ${el.y + el.height / 2})` : undefined);

/**
 * The editing surface. Geometry is in millimetres (the SVG viewBox), so the
 * pointer maps straight onto print coordinates. Every drag, resize and rotate
 * is clamped to the safe print area as it happens — unprintable artwork
 * simply cannot be created.
 */
export function DesignerCanvas({ design, print, selectedId, actions, proofMode, zoom, row, onEditText }) {
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const gesture = useRef(null);
  const clipId = useId();
  const hatchId = useId();
  const box = useElementSize(containerRef);

  const bleed = print.bleedMm ?? 0;
  const area = useMemo(() => safeArea(design, print.safeMarginMm), [design, print.safeMarginMm]);
  const pad = Math.max(bleed + 4, Math.max(design.widthMm, design.heightMm) * 0.06);
  const viewW = design.widthMm + pad * 2;
  const viewH = design.heightMm + pad * 2;
  const fit = box.width && box.height ? Math.min((box.width - 32) / viewW, (box.height - 32) / viewH) : 0;
  const ppm = Math.max(0.1, fit * zoom); // screen pixels per millimetre
  const px = (n) => n / ppm; // screen px → mm, for constant-size handles

  const overflowing = useMemo(
    () => new Set(design.elements.filter((el) => el.type === 'text' && layoutText(el, measureText, row).overflow).map((el) => el.id)),
    [design.elements, row],
  );

  const toMm = (e) => {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };

  const begin = (e, el, mode, handle) => {
    if (proofMode || e.button !== 0) return;
    e.stopPropagation();
    actions.select(el.id);
    if (el.locked) return;
    svgRef.current.setPointerCapture(e.pointerId);
    gesture.current = { mode, handle, start: el, origin: toMm(e), client: { x: e.clientX, y: e.clientY }, started: false };
  };

  const onPointerMove = (e) => {
    const g = gesture.current;
    if (!g) return;
    if (!g.started) {
      if (Math.hypot(e.clientX - g.client.x, e.clientY - g.client.y) < DRAG_THRESHOLD_PX) return;
      actions.checkpoint(); // one undo step per gesture
      g.started = true;
    }
    const p = toMm(e);
    const dx = p.x - g.origin.x;
    const dy = p.y - g.origin.y;
    let next;
    if (g.mode === 'move') next = moveElement(g.start, dx, dy, area);
    else if (g.mode === 'resize') next = resizeElement(g.start, g.handle, dx, dy, { keepAspect: e.shiftKey || g.start.type === 'image', area });
    else next = rotateElement(g.start, p, { snap: e.shiftKey, area });
    actions.patch(g.start.id, { x: next.x, y: next.y, width: next.width, height: next.height, rotation: next.rotation }, { transient: true });
  };

  const end = (e) => {
    if (gesture.current && svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId);
    gesture.current = null;
  };

  const selected = design.elements.find((el) => el.id === selectedId);
  const trimRadius = print.cornerRadiusMm ?? 0;

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-auto bg-[radial-gradient(circle,rgb(22_24_26/0.09)_1px,transparent_1px)] [background-size:16px_16px]"
      onPointerDown={() => !proofMode && actions.select(null)}
    >
      {ppm > 0 && (
        <div className="flex min-h-full min-w-full items-center justify-center p-4" style={{ width: viewW * ppm + 32, height: viewH * ppm + 32 }}>
          <svg
            ref={svgRef}
            width={viewW * ppm}
            height={viewH * ppm}
            viewBox={`${-pad} ${-pad} ${viewW} ${viewH}`}
            className="touch-none select-none"
            onPointerMove={onPointerMove}
            onPointerUp={end}
            onPointerCancel={end}
            role="application"
            aria-label="Artwork canvas"
          >
            <defs>
              <clipPath id={clipId}>
                {proofMode ? (
                  <rect width={design.widthMm} height={design.heightMm} rx={trimRadius} />
                ) : (
                  <rect x={-bleed} y={-bleed} width={design.widthMm + bleed * 2} height={design.heightMm + bleed * 2} />
                )}
              </clipPath>
              <pattern id={hatchId} width={px(6)} height={px(6)} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2={px(6)} stroke="#16181a" strokeOpacity="0.12" strokeWidth={px(1.5)} />
              </pattern>
            </defs>

            <g clipPath={`url(#${clipId})`} style={proofMode ? { filter: 'drop-shadow(0 8px 18px rgb(22 24 26 / 0.2))' } : undefined}>
              <rect x={-bleed} y={-bleed} width={design.widthMm + bleed * 2} height={design.heightMm + bleed * 2} fill={design.background} />
              {design.elements.map((el) => (
                <g
                  key={el.id}
                  onPointerDown={(e) => begin(e, el, 'move')}
                  onDoubleClick={() => el.type === 'text' && onEditText?.()}
                  style={{ cursor: proofMode ? 'default' : el.locked ? 'not-allowed' : 'move' }}
                >
                  <rect x={el.x} y={el.y} width={el.width} height={el.height} fill="transparent" transform={rotateAttr(el)} />
                  <ArtworkElement el={el} row={row} />
                </g>
              ))}
            </g>

            {!proofMode && (
              <g pointerEvents="none">
                {/* Bleed band: printed, then trimmed away */}
                <path
                  fillRule="evenodd"
                  fill={`url(#${hatchId})`}
                  d={`M${-bleed} ${-bleed}h${design.widthMm + bleed * 2}v${design.heightMm + bleed * 2}h${-(design.widthMm + bleed * 2)}z M0 0v${design.heightMm}h${design.widthMm}v${-design.heightMm}z`}
                />
                <rect width={design.widthMm} height={design.heightMm} rx={trimRadius} fill="none" stroke="#16181a" strokeWidth={px(1)} />
                <rect x={area.x} y={area.y} width={area.width} height={area.height} fill="none" stroke="#e4572e" strokeWidth={px(1)} strokeDasharray={`${px(5)} ${px(4)}`} />

                {design.elements
                  .filter((el) => overflowing.has(el.id))
                  .map((el) => (
                    <rect key={`ovf-${el.id}`} x={el.x} y={el.y} width={el.width} height={el.height} fill="#c2362b" fillOpacity="0.06" stroke="#c2362b" strokeWidth={px(1.5)} strokeDasharray={`${px(3)} ${px(2)}`} transform={rotateAttr(el)} />
                  ))}
              </g>
            )}

            {!proofMode && selected && (
              <g transform={rotateAttr(selected)}>
                <rect x={selected.x} y={selected.y} width={selected.width} height={selected.height} fill="none" stroke="#2f5d8a" strokeWidth={px(1.5)} pointerEvents="none" />
                {!selected.locked && (
                  <>
                    <line x1={selected.x + selected.width / 2} y1={selected.y} x2={selected.x + selected.width / 2} y2={selected.y - px(22)} stroke="#2f5d8a" strokeWidth={px(1.5)} pointerEvents="none" />
                    <circle
                      cx={selected.x + selected.width / 2}
                      cy={selected.y - px(22)}
                      r={px(6)}
                      fill="#ffffff"
                      stroke="#2f5d8a"
                      strokeWidth={px(1.5)}
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => begin(e, selected, 'rotate')}
                    >
                      <title>Rotate (Shift snaps to 15°)</title>
                    </circle>
                    {HANDLES.map(([sx, sy, cursor]) => (
                      <rect
                        key={`${sx}${sy}`}
                        x={selected.x + (sx > 0 ? selected.width : 0) - px(5)}
                        y={selected.y + (sy > 0 ? selected.height : 0) - px(5)}
                        width={px(10)}
                        height={px(10)}
                        fill="#ffffff"
                        stroke="#2f5d8a"
                        strokeWidth={px(1.5)}
                        style={{ cursor }}
                        onPointerDown={(e) => begin(e, selected, 'resize', [sx, sy])}
                      />
                    ))}
                  </>
                )}
              </g>
            )}
          </svg>
        </div>
      )}
    </div>
  );
}
