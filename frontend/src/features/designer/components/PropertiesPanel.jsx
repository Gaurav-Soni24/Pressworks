import { FONT_LABELS, layoutText } from '@pressworks/shared';
import { AlignCenter, AlignLeft, AlignRight, Bold, Copy, Lock, Trash2, Unlock } from 'lucide-react';
import { forwardRef } from 'react';
import { Alert, Button, Field, Input, Select, SegmentedControl, Switch, Textarea, Tooltip } from '@/components/ui';
import { measureText } from '@/lib/textMeasure';

const round1 = (n) => Math.round(n * 10) / 10;

function NumberField({ label, value, onChange, suffix, step = 0.5, min, max }) {
  return (
    <Field label={label}>
      {(props) => (
        <Input
          {...props}
          size="sm"
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          suffix={suffix}
          value={Number.isFinite(value) ? round1(value) : ''}
          onChange={(e) => {
            const n = Number.parseFloat(e.target.value);
            if (Number.isFinite(n)) onChange(n);
          }}
        />
      )}
    </Field>
  );
}

function ColorField({ label, value, onChange, allowNone }) {
  const isNone = value === 'none';
  return (
    <Field label={label}>
      {(props) => (
        <div className="flex items-center gap-2">
          <label className="relative h-8 w-10 shrink-0 cursor-pointer overflow-hidden rounded-md border border-line-strong" style={{ background: isNone ? 'repeating-linear-gradient(45deg,#fff 0 4px,#ecE8de 4px 8px)' : value }}>
            <input type="color" className="absolute inset-0 cursor-pointer opacity-0" value={isNone ? '#ffffff' : value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
          </label>
          <Input
            {...props}
            key={value}
            size="sm"
            defaultValue={value}
            maxLength={7}
            className="font-mono"
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            onBlur={(e) => {
              const next = e.target.value.trim();
              if (/^#[0-9a-fA-F]{6}$/.test(next) || (allowNone && next === 'none')) onChange(next);
              else e.target.value = value;
            }}
          />
          {allowNone && (
            <Button size="xs" variant={isNone ? 'dark' : 'ghost'} onClick={() => onChange(isNone ? '#16181a' : 'none')}>
              None
            </Button>
          )}
        </div>
      )}
    </Field>
  );
}

const Section = ({ title, children }) => (
  <div className="space-y-3 border-b border-line px-4 py-4 last:border-0">
    <p className="eyebrow">{title}</p>
    {children}
  </div>
);

/**
 * Edits the selected element. Text placeholders expose their fitting rules
 * (shrink-to-fit, min/max size, minimum tracking) — the same rules the print
 * engine applies to every CSV row.
 */
export const PropertiesPanel = forwardRef(function PropertiesPanel({ element, actions, onDuplicate, row, variableHint }, textRef) {
  const set = (changes, key) => actions.patch(element.id, changes, key ? { coalesceKey: `${element.id}:${key}` } : undefined);
  const fit = element.fit ?? { mode: 'none' };
  const layout = element.type === 'text' ? layoutText(element, measureText, row) : null;

  return (
    <div className="text-sm">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <p className="font-medium capitalize">{element.type === 'shape' ? element.shape : element.type}</p>
        <div className="flex items-center gap-1">
          <Tooltip content={element.locked ? 'Unlock' : 'Lock position'}>
            <Button size="icon-sm" variant="ghost" onClick={() => set({ locked: !element.locked })} aria-label={element.locked ? 'Unlock element' : 'Lock element'}>
              {element.locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            </Button>
          </Tooltip>
          <Tooltip content="Duplicate (Ctrl+D)">
            <Button size="icon-sm" variant="ghost" onClick={onDuplicate} aria-label="Duplicate element">
              <Copy className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content="Delete (Del)">
            <Button size="icon-sm" variant="danger-ghost" onClick={() => actions.remove(element.id)} aria-label="Delete element">
              <Trash2 className="h-4 w-4" />
            </Button>
          </Tooltip>
        </div>
      </div>

      {element.type === 'text' && (
        <>
          <Section title="Content">
            <Field label="Text" hint={variableHint}>
              {(props) => <Textarea {...props} ref={textRef} rows={2} value={element.text} maxLength={200} onChange={(e) => set({ text: e.target.value.replace(/\n/g, ' ') }, 'text')} />}
            </Field>
            {layout?.overflow && (
              <Alert tone="danger" title="Text doesn't fit">
                Shorten it, enlarge the box, or lower the minimum size.
              </Alert>
            )}
          </Section>
          <Section title="Type">
            <Field label="Font">
              {(props) => (
                <Select {...props} size="sm" value={element.fontFamily} onChange={(e) => set({ fontFamily: e.target.value })}>
                  {Object.entries(FONT_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <div className="flex items-end gap-2">
              <SegmentedControl
                size="sm"
                label="Alignment"
                value={element.align}
                onChange={(align) => set({ align })}
                options={[
                  { value: 'left', label: '', icon: AlignLeft, title: 'Align left' },
                  { value: 'center', label: '', icon: AlignCenter, title: 'Centre' },
                  { value: 'right', label: '', icon: AlignRight, title: 'Align right' },
                ]}
              />
              <Button size="icon-sm" variant={element.fontWeight === 'bold' ? 'dark' : 'secondary'} onClick={() => set({ fontWeight: element.fontWeight === 'bold' ? 'normal' : 'bold' })} aria-pressed={element.fontWeight === 'bold'} aria-label="Bold">
                <Bold className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Size" suffix="pt" step={1} min={2} max={1000} value={element.fontSize} onChange={(fontSize) => set({ fontSize, fit: fit.mode === 'shrink' ? { ...fit, maxFontSize: fontSize } : fit }, 'size')} />
              <NumberField label="Tracking" suffix="‰" step={5} min={-200} max={1000} value={element.tracking ?? 0} onChange={(tracking) => set({ tracking }, 'tracking')} />
            </div>
            <ColorField label="Colour" value={element.color} onChange={(color) => set({ color }, 'color')} />
            {layout && (
              <p className="num font-mono text-2xs text-muted">
                Rendered at {round1(layout.fontSize)} pt · tracking {layout.tracking}‰
              </p>
            )}
          </Section>
          <Section title="Fit to placeholder">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium">Shrink to fit</p>
                <p className="text-xs text-muted">Long names and numbers scale down to stay inside the box.</p>
              </div>
              <Switch
                label="Shrink to fit"
                checked={fit.mode === 'shrink'}
                onChange={(on) => set({ fit: on ? { mode: 'shrink', minFontSize: Math.max(4, Math.round(element.fontSize / 4)), maxFontSize: element.fontSize, minTracking: -40 } : { mode: 'none' } })}
              />
            </div>
            {fit.mode === 'shrink' && (
              <div className="grid grid-cols-3 gap-2">
                <NumberField label="Min" suffix="pt" step={1} min={2} value={fit.minFontSize} onChange={(v) => set({ fit: { ...fit, minFontSize: Math.min(v, fit.maxFontSize ?? v) } }, 'fit')} />
                <NumberField label="Max" suffix="pt" step={1} min={2} value={fit.maxFontSize} onChange={(v) => set({ fit: { ...fit, maxFontSize: v }, fontSize: v }, 'fit')} />
                <NumberField label="Min track" suffix="‰" step={5} min={-200} value={fit.minTracking ?? 0} onChange={(v) => set({ fit: { ...fit, minTracking: v } }, 'fit')} />
              </div>
            )}
          </Section>
        </>
      )}

      {element.type === 'shape' && (
        <Section title="Appearance">
          <ColorField label="Fill" value={element.fill} onChange={(fill) => set({ fill }, 'fill')} allowNone />
          <ColorField label="Outline" value={element.stroke} onChange={(stroke) => set({ stroke, strokeWidth: stroke !== 'none' && !element.strokeWidth ? 0.5 : element.strokeWidth }, 'stroke')} allowNone />
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="Outline width" suffix="mm" step={0.1} min={0} value={element.strokeWidth} onChange={(strokeWidth) => set({ strokeWidth }, 'sw')} />
            {element.shape === 'rect' && <NumberField label="Corner radius" suffix="mm" step={0.5} min={0} value={element.radius} onChange={(radius) => set({ radius }, 'radius')} />}
          </div>
        </Section>
      )}

      {element.type === 'image' && (
        <Section title="Image">
          <p className="text-xs text-muted">Images keep their proportions. For print, upload at least 300 dpi at the placed size.</p>
        </Section>
      )}

      <Section title="Position & size">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="X" suffix="mm" value={element.x} onChange={(x) => set({ x }, 'pos')} />
          <NumberField label="Y" suffix="mm" value={element.y} onChange={(y) => set({ y }, 'pos')} />
          <NumberField label="Width" suffix="mm" min={2} value={element.width} onChange={(width) => set({ width }, 'size')} />
          <NumberField label="Height" suffix="mm" min={2} value={element.height} onChange={(height) => set({ height }, 'size')} />
          <NumberField label="Rotation" suffix="°" step={1} min={-180} max={180} value={element.rotation ?? 0} onChange={(rotation) => set({ rotation }, 'rot')} />
        </div>
        <p className="text-xs text-muted">Values outside the safe print area are pulled back inside automatically.</p>
      </Section>
    </div>
  );
});
