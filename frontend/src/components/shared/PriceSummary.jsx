import { TrendingDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { money, number } from '@/lib/format';

/**
 * VAT-inclusive total shown first ("at a glance"), with the full net/VAT
 * breakdown beneath. Used by the configurator, designer and checkout.
 */
export function PriceSummary({ price, className, compact = false }) {
  if (!price) return null;
  const c = price.currency;
  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Total incl. VAT</p>
          <p className="num font-display text-3xl font-semibold tracking-tight" aria-live="polite">
            {money(price.total, c)}
          </p>
        </div>
        <div className="text-right">
          <p className="num text-sm font-medium text-ink">{money(price.unitGross, c)} <span className="text-muted">/ unit</span></p>
          <p className="num text-xs text-muted">{number(price.quantity)} units</p>
        </div>
      </div>

      {price.discountPct > 0 && (
        <div className="flex items-center gap-2 rounded-md bg-success-soft px-3 py-2 text-[13px] text-success">
          <TrendingDown className="h-4 w-4 shrink-0" aria-hidden />
          <span>
            <strong>{price.discountPct}% volume discount</strong> — you save {money(Math.round(price.savings * (1 + price.vatRate)), c)}
          </span>
        </div>
      )}
      {price.nextTier && (
        <p className="text-[13px] text-muted">
          Add <strong className="num text-ink">{number(price.nextTier.unitsAway)}</strong> more to unlock <strong className="text-ink">{price.nextTier.discountPct}% off</strong>.
        </p>
      )}

      {!compact && (
        <dl className="num space-y-1.5 border-t border-line pt-3 text-[13px]">
          <Row label={`${number(price.quantity)} × ${money(price.unitNet, c)}`} value={money(price.itemsNet, c)} />
          {price.setupFee > 0 && <Row label="Setup & pre-press" value={money(price.setupFee, c)} />}
          <Row label="Subtotal excl. VAT" value={money(price.subtotalNet, c)} />
          <Row label={`VAT ${Math.round(price.vatRate * 100)}%`} value={money(price.vat, c)} />
        </dl>
      )}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-3 text-muted">
      <dt>{label}</dt>
      <dd className="text-ink-2">{value}</dd>
    </div>
  );
}
