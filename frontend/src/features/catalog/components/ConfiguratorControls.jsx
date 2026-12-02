import { orientationOf } from '@pressworks/shared';
import { ArrowLeftRight, Check } from 'lucide-react';
import { useState } from 'react';
import { Field, Input } from '@/components/ui';
import { cn } from '@/lib/cn';
import { number } from '@/lib/format';

/**
 * A number input that lets the user type freely (including an empty box) and
 * only commits finite values, so the price never flickers to NaN mid-edit.
 */
function NumberField({ label, value, onCommit, min, max, suffix, error, hint }) {
  const [draft, setDraft] = useState(String(value));
  const [synced, setSynced] = useState(value);
  // Adopt outside changes (presets, swap) during render rather than in an effect.
  if (synced !== value) {
    setSynced(value);
    if (Number(draft) !== value) setDraft(String(value));
  }
  return (
    <Field label={label} error={error} hint={hint}>
      {(p) => (
        <Input
          {...p}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          suffix={suffix}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = Number(e.target.value);
            if (e.target.value !== '' && Number.isFinite(n)) onCommit(n);
          }}
          onBlur={() => setDraft(String(value))}
          className="num"
        />
      )}
    </Field>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'num min-h-11 rounded-md border px-3 py-2 text-sm font-medium transition-colors dense:min-h-0 dense:px-2.5 dense:py-1.5 dense:text-[13px]',
        active ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-white text-ink-2 hover:border-ink/40 hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}

/**
 * Size, material and quantity controls for any product. Constraints come
 * from the product document, so a new product needs no new UI.
 */
export function ConfiguratorControls({ product, config, onChange, errors = [], compact = false }) {
  const { sizing, materials, quantity, pricing } = product;
  const set = (patch) => onChange({ ...config, ...patch });
  const orientation = orientationOf(config.widthMm, config.heightMm);
  const canSwap = config.widthMm !== config.heightMm && sizing.orientations.length > 1;
  const sizeError = errors.find((e) => /width|height|size|orientation/i.test(e));
  const qtyError = errors.find((e) => /quantity|minimum|maximum/i.test(e));

  return (
    <div className="space-y-6">
      <section aria-labelledby="cfg-size">
        <div className="flex items-baseline justify-between">
          <h3 id="cfg-size" className="text-[13px] font-semibold">Size</h3>
          <span className="num text-xs text-muted">
            {sizing.minMm}–{sizing.maxMm} mm · {orientation}
          </span>
        </div>
        {sizing.presets?.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-2 sm:gap-1.5">
            {sizing.presets.map((p) => (
              <Chip key={p.label} active={p.widthMm === config.widthMm && p.heightMm === config.heightMm} onClick={() => set({ widthMm: p.widthMm, heightMm: p.heightMm })}>
                {p.label}
              </Chip>
            ))}
          </div>
        )}
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <NumberField label="Width" value={config.widthMm} min={sizing.minMm} max={sizing.maxMm} suffix="mm" onCommit={(widthMm) => set({ widthMm })} />
          <button
            type="button"
            onClick={() => set({ widthMm: config.heightMm, heightMm: config.widthMm })}
            disabled={!canSwap}
            title="Swap orientation"
            aria-label="Swap width and height"
            className="grid h-11 w-11 place-items-center rounded-md dense:mb-0.5 dense:h-9 dense:w-9 text-muted hover:bg-sunken hover:text-ink disabled:opacity-30"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
          <NumberField label="Height" value={config.heightMm} min={sizing.minMm} max={sizing.maxMm} suffix="mm" onCommit={(heightMm) => set({ heightMm })} />
        </div>
        {sizeError && <p className="mt-2 text-xs font-medium text-danger" role="alert">{sizeError}</p>}
      </section>

      <section aria-labelledby="cfg-material">
        <h3 id="cfg-material" className="text-[13px] font-semibold">Material</h3>
        <div role="radiogroup" aria-labelledby="cfg-material" className={cn('mt-2.5 grid gap-2', compact ? 'grid-cols-2' : 'sm:grid-cols-2')}>
          {materials.map((m) => {
            const active = m.key === config.materialKey;
            return (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => set({ materialKey: m.key })}
                className={cn(
                  'relative rounded-md border bg-white px-3 py-2.5 text-left transition-colors',
                  active ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink/40',
                )}
              >
                <span className="block pr-5 text-[13px] font-medium">{m.label}</span>
                {!compact && m.description && <span className="mt-0.5 block text-xs text-muted">{m.description}</span>}
                {active && <Check className="absolute top-2.5 right-2.5 h-3.5 w-3.5 text-ink" aria-hidden />}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="cfg-qty">
        <div className="flex items-baseline justify-between">
          <h3 id="cfg-qty" className="text-[13px] font-semibold">Quantity</h3>
          <span className="num text-xs text-muted">
            min {number(quantity.min)} · max {number(quantity.max)}
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-[8rem_1fr] items-start gap-3">
          <NumberField label={<span className="sr-only">Quantity</span>} value={config.quantity} min={quantity.min} max={quantity.max} onCommit={(q) => set({ quantity: Math.floor(q) })} />
          {pricing.volumeTiers?.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-0.5 sm:gap-1.5">
              {pricing.volumeTiers
                .filter((t) => t.minQty <= quantity.max)
                .map((t) => (
                  <Chip key={t.minQty} active={config.quantity >= t.minQty && !pricing.volumeTiers.some((o) => o.minQty > t.minQty && config.quantity >= o.minQty)} onClick={() => set({ quantity: t.minQty })}>
                    {number(t.minQty)}+ <span className="opacity-70">−{t.discountPct}%</span>
                  </Chip>
                ))}
            </div>
          )}
        </div>
        {qtyError && <p className="mt-2 text-xs font-medium text-danger" role="alert">{qtyError}</p>}
      </section>
    </div>
  );
}
