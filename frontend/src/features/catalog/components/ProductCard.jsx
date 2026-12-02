import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DivisionGlyph } from '@/components/shared/Brand';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { fromPrice } from '../lib';

/** Outline of the product at its real default proportions — reads the shape at a glance. */
function ProportionMark({ product, className }) {
  const { defaultWidthMm: w, defaultHeightMm: h } = product.sizing;
  const s = 16 / Math.max(w, h);
  return (
    <span
      className={cn('inline-block border border-current', className)}
      style={{ width: `${Math.max(w * s, 4)}px`, height: `${Math.max(h * s, 4)}px`, borderRadius: product.print?.cornerRadiusMm ? 3 : 0 }}
      aria-hidden
    />
  );
}

function Plate({ product, shot, className, eager }) {
  const { defaultWidthMm: w, defaultHeightMm: h } = product.sizing;
  const scale = 84 / Math.max(w, h);
  return (
    <div className={cn('relative overflow-hidden bg-sunken', className)}>
      {shot ? (
        <img
          src={shot.src}
          alt={`${product.name}: ${shot.alt}`}
          width={shot.width}
          height={shot.height}
          loading={eager ? 'eager' : 'lazy'}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out-quart group-hover:scale-[1.04]"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          <div
            className="grid place-items-center bg-white shadow-sm ring-1 ring-line transition-transform duration-300 group-hover:scale-105"
            style={{ width: `${w * scale}%`, maxWidth: '62%', aspectRatio: `${w} / ${h}`, borderRadius: product.print?.cornerRadiusMm ? 8 : 2 }}
          >
            <DivisionGlyph divisionKey={product.division?.key} className="h-8 w-8 text-accent" />
          </div>
        </div>
      )}
      <span className="num absolute bottom-3 left-3 flex items-center gap-2 bg-ink px-2 py-1 font-mono text-2xs text-on-ink">
        <ProportionMark product={product} className="text-on-ink/70" />
        {w}×{h} mm
      </span>
      <span className="absolute top-3 right-3 grid h-9 w-9 translate-y-1 place-items-center rounded-full bg-accent text-white opacity-0 transition-[opacity,transform] duration-300 ease-out-quart group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
        <ArrowUpRight className="h-4 w-4" aria-hidden />
      </span>
    </div>
  );
}

/**
 * Product tile, set like a catalogue entry: the plate (a photo of a real finished job,
 * or a proportion swatch), a hairline, then name, summary and the live "from" price.
 */
export function ProductCard({ product, shot, index, featured = false }) {
  const price = fromPrice(product);
  if (featured) {
    return (
      <Link to={`/products/${product.slug}`} className="group grid gap-6 border-b border-ink pb-8 md:grid-cols-12 md:gap-8">
        <Plate product={product} shot={shot} eager className="aspect-[4/3] md:col-span-7 md:aspect-auto md:min-h-[26rem]" />
        <div className="flex flex-col md:col-span-5 md:py-2">
          <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
            {index !== undefined && <span className="mr-2 text-accent">{String(index + 1).padStart(2, '0')}</span>}
            {product.division?.name} · Featured
          </p>
          <h3 className="mt-4 text-display-2 font-semibold group-hover:text-accent-ink">{product.name}</h3>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-2">{product.summary}</p>
          <dl className="mt-auto grid grid-cols-2 gap-px border border-line bg-line pt-px">
            <div className="bg-paper p-4">
              <dt className="eyebrow">From, inc. VAT</dt>
              <dd className="num mt-1 font-display text-3xl font-semibold tracking-tight">{money(price.unitGross, price.currency)}</dd>
            </div>
            <div className="bg-paper p-4">
              <dt className="eyebrow">Turnaround</dt>
              <dd className="num mt-1 font-display text-3xl font-semibold tracking-tight">
                {product.turnaroundDays}
                <span className="ml-1 text-base text-muted">days</span>
              </dd>
            </div>
          </dl>
        </div>
      </Link>
    );
  }
  return (
    <Link to={`/products/${product.slug}`} className="group flex flex-col">
      <Plate product={product} shot={shot} className="aspect-[4/3]" />
      <div className="flex flex-1 flex-col border-b border-line pt-4 pb-5">
        <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
          {index !== undefined && <span className="mr-2 text-ink">{String(index + 1).padStart(2, '0')}</span>}
          {product.division?.name}
        </p>
        <h3 className="mt-2 font-display text-xl font-semibold tracking-tight transition-colors group-hover:text-accent-ink">{product.name}</h3>
        <p className="mt-1 mb-4 line-clamp-2 text-sm text-muted">{product.summary}</p>
        <div className="mt-auto flex items-baseline justify-between gap-3">
          <p className="text-xs text-muted">
            from <span className="num font-display text-lg font-semibold text-ink">{money(price.unitGross, price.currency)}</span> / unit
          </p>
          <span className="num font-mono text-2xs text-muted">{product.turnaroundDays} days</span>
        </div>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <Skeleton className="aspect-[4/3] rounded-none" />
      <div className="space-y-2 pt-4">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-4 w-full" />
      </div>
    </div>
  );
}
