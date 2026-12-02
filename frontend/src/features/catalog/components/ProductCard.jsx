import { ArrowUpRight, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DivisionGlyph } from '@/components/shared/Brand';
import { Skeleton } from '@/components/ui';
import { money } from '@/lib/format';
import { fromPrice } from '../lib';

/** Outline of the product at its real default proportions — reads the shape at a glance. */
function ProportionMark({ product, className }) {
  const { defaultWidthMm: w, defaultHeightMm: h } = product.sizing;
  const s = 18 / Math.max(w, h);
  return (
    <span
      className={className}
      style={{ width: `${Math.max(w * s, 4)}px`, height: `${Math.max(h * s, 4)}px`, borderRadius: product.print?.cornerRadiusMm ? 3 : 1 }}
      aria-hidden
    />
  );
}

/**
 * Product tile. Leads with a photo of a real finished job for this product (from the
 * published gallery); falls back to a proportion swatch when there is none.
 */
export function ProductCard({ product, shot }) {
  const price = fromPrice(product);
  const { defaultWidthMm: w, defaultHeightMm: h } = product.sizing;
  const scale = 84 / Math.max(w, h);
  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-[border-color,box-shadow,transform] duration-300 ease-out-quart hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop focus-visible:-translate-y-0.5"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-sunken">
        {shot ? (
          <img
            src={shot.src}
            alt={`${product.name}: ${shot.alt}`}
            width={shot.width}
            height={shot.height}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 ease-out-quart group-hover:scale-[1.04]"
          />
        ) : (
          <div className="grid h-full place-items-center">
            <div
              className="grid place-items-center bg-white shadow-sm ring-1 ring-line transition-transform duration-300 group-hover:scale-105"
              style={{ width: `${w * scale}%`, maxWidth: '62%', aspectRatio: `${w} / ${h}`, borderRadius: product.print?.cornerRadiusMm ? 8 : 2 }}
            >
              <DivisionGlyph divisionKey={product.division?.key} className="h-8 w-8 text-accent" />
            </div>
          </div>
        )}
        <span className="num absolute bottom-3 left-3 flex items-center gap-2 rounded-sm bg-ink/80 px-2 py-1 font-mono text-2xs text-on-ink backdrop-blur-sm">
          <ProportionMark product={product} className="inline-block border border-on-ink/70" />
          {w}×{h} mm
        </span>
        <span className="absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-full bg-surface/90 text-ink opacity-0 shadow-card transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
          <ArrowUpRight className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="eyebrow">{product.division?.name}</p>
        <h3 className="mt-1.5 font-display text-lg font-semibold tracking-tight">{product.name}</h3>
        <p className="mt-1 mb-4 line-clamp-2 text-sm text-muted">{product.summary}</p>
        <dl className="mt-auto grid grid-cols-[1fr_auto] items-end gap-3 border-t border-line pt-3.5">
          <div>
            <dt className="text-2xs text-muted">From, per unit inc. VAT</dt>
            <dd className="num font-display text-xl font-semibold text-ink">{money(price.unitGross, price.currency)}</dd>
          </div>
          <div className="text-right">
            <dt className="sr-only">Turnaround</dt>
            <dd className="flex items-center gap-1 text-xs text-ink-2">
              <Clock className="h-3.5 w-3.5 text-muted" aria-hidden />
              {product.turnaroundDays} working days
            </dd>
          </div>
        </dl>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface" aria-hidden>
      <Skeleton className="aspect-[4/3] rounded-none" />
      <div className="space-y-2 p-5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="mt-4 h-10 w-full" />
      </div>
    </div>
  );
}
