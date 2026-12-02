import { extractVariables, layoutText } from '@pressworks/shared';
import { ChevronDown, ChevronUp, Circle, Image as ImageIcon, Lock, Square, Type } from 'lucide-react';
import { Alert, Badge, Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import { measureText } from '@/lib/textMeasure';

const ICONS = { text: Type, image: ImageIcon, rect: Square, ellipse: Circle };

const SWATCHES = ['#ffffff', '#f4f1ea', '#16181a', '#ffd23f', '#e4572e', '#2f5d50', '#1f3a93', '#c9a646', '#d9b98c', '#eef3f6'];

function label(el) {
  if (el.type === 'text') return el.text || 'Empty text';
  if (el.type === 'image') return 'Image';
  return el.shape === 'ellipse' ? 'Ellipse' : 'Rectangle';
}

/** Shown when nothing is selected: spec summary, background, layers and pre-flight checks. */
export function DocumentPanel({ design, print, specs, actions, selectedId, row }) {
  const variables = extractVariables(design.elements);
  const overflowing = design.elements.filter((el) => el.type === 'text' && layoutText(el, measureText, row).overflow);
  const layers = [...design.elements].reverse(); // top-most first

  return (
    <div className="text-sm">
      {specs && (
        <div className="space-y-2 border-b border-line px-4 py-4">
          <p className="eyebrow">Print specification</p>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
            {specs.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="num text-right text-ink">{v}</dd>
              </div>
            ))}
            <dt className="text-muted">Bleed / safe</dt>
            <dd className="num text-right text-ink">
              {print.bleedMm} / {print.safeMarginMm} mm
            </dd>
          </dl>
        </div>
      )}

      <div className="space-y-3 border-b border-line px-4 py-4">
        <p className="eyebrow">Pre-flight</p>
        {overflowing.length === 0 ? (
          <Alert tone="success" title="Artwork fits the print area">
            Everything sits inside the safe zone and all text fits.
          </Alert>
        ) : (
          <Alert tone="danger" title={`${overflowing.length} text box${overflowing.length > 1 ? 'es' : ''} overflow`}>
            Select the red-outlined text to fix it.
          </Alert>
        )}
        {variables.length > 0 && (
          <div className="rounded-md border border-line bg-white px-3 py-2.5">
            <p className="text-[13px] font-medium">Variable data fields</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {variables.map((v) => (
                <Badge key={v} tone="info" className="font-mono">{`{{${v}}}`}</Badge>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">You'll attach a CSV with these columns at checkout — one piece is printed per row.</p>
          </div>
        )}
      </div>

      <div className="space-y-2.5 border-b border-line px-4 py-4">
        <p className="eyebrow">Background</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => actions.setBackground(c)}
              className={cn('h-7 w-7 rounded-md border transition-transform hover:scale-105', design.background === c ? 'border-ink ring-2 ring-ink/20' : 'border-line-strong')}
              style={{ background: c }}
              aria-label={`Background ${c}`}
            />
          ))}
          <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-md border border-dashed border-line-strong bg-white text-center text-xs leading-7 text-muted" title="Custom colour">
            +
            <input type="color" className="absolute inset-0 cursor-pointer opacity-0" value={design.background} onChange={(e) => actions.setBackground(e.target.value)} aria-label="Custom background colour" />
          </label>
        </div>
      </div>

      <div className="px-4 py-4">
        <p className="eyebrow mb-2">Layers</p>
        {layers.length === 0 ? (
          <p className="text-[13px] text-muted">No elements yet. Add text, an image or a shape from the toolbar.</p>
        ) : (
          <ul className="space-y-0.5">
            {layers.map((el, i) => {
              const Icon = ICONS[el.type === 'shape' ? el.shape : el.type];
              return (
                <li key={el.id} className={cn('group flex items-center gap-2 rounded-md pr-1 pl-2', selectedId === el.id ? 'bg-sunken' : 'hover:bg-sunken/60')}>
                  <button type="button" onClick={() => actions.select(el.id)} className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
                    <span className="truncate text-[13px]">{label(el)}</span>
                    {el.locked && <Lock className="h-3 w-3 shrink-0 text-faint" aria-label="Locked" />}
                  </button>
                  <Button size="icon-sm" variant="ghost" className="h-6 w-6 opacity-0 group-hover:opacity-100 focus:opacity-100" disabled={i === 0} onClick={() => actions.reorder(el.id, 1)} aria-label="Bring forward">
                    <ChevronUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon-sm" variant="ghost" className="h-6 w-6 opacity-0 group-hover:opacity-100 focus:opacity-100" disabled={i === layers.length - 1} onClick={() => actions.reorder(el.id, -1)} aria-label="Send backward">
                    <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
