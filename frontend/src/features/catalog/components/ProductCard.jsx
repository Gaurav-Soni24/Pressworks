import { ArrowUpRight, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DivisionGlyph } from '@/components/shared/Brand';
import { money } from '@/lib/format';
import { fromPrice } from '../lib';

/** Product tile: proportion swatch at the real default aspect ratio, so shapes read at a glance. */
export function ProductCard({ product }) {
  const price = fromPrice(product);
  const { defaultWidthMm: w, defaultHeightMm: h } = product.sizing;
  const scale = 84 / Math.max(w, h);
  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md"
    >
      <div className="relative grid aspect-[4/3] place-items-center bg-sunken">
        <div
          className="grid place-items-center bg-white shadow-sm ring-1 ring-line transition-transform duration-300 group-hover:scale-105"
          style={{ width: `${w * scale}%`, maxWidth: '62%', aspectRatio: `${w} / ${h}`, borderRadius: product.print.cornerRadiusMm ? 8 : 2 }}
        >
          <DivisionGlyph divisionKey={product.division?.key} className="h-8 w-8 text-accent" />
        </div>
        <span className="num absolute bottom-3 left-3 rounded-sm bg-white/80 px-1.5 py-0.5 font-mono text-2xs text-muted backdrop-blur">
          {w}×{h} mm
        </span>
        <ArrowUpRight className="absolute top-3 right-3 h-4 w-4 text-faint transition-colors group-hover:text-ink" aria-hidden />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="eyebrow">{product.division?.name}</p>
        <h3 className="mt-1.5 font-display text-[17px] font-semibold tracking-tight">{product.name}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{product.summary}</p>
        <div className="mt-auto flex items-end justify-between pt-4">
          <p className="text-xs text-muted">
            from <span className="num font-display text-base font-semibold text-ink">{money(price.unitGross, price.currency)}</span> / unit
          </p>
          <span className="flex items-center gap-1 text-xs text-muted">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {product.turnaroundDays} days
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="aspect-[4/3] animate-pulse bg-sunken" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-20 animate-pulse rounded bg-sunken" />
        <div className="h-5 w-40 animate-pulse rounded bg-sunken" />
        <div className="h-4 w-full animate-pulse rounded bg-sunken" />
      </div>
    </div>
  );
}
