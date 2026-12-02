import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { assetUrl } from '@/lib/api';

/** Masonry grid of published gallery items. */
export function GalleryGrid({ items }) {
  return (
    <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
      {items.map((item) => (
        <figure key={item._id} className="group mb-5 break-inside-avoid overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-hidden bg-sunken">
            <img
              src={assetUrl(item.image._id ?? item.image)}
              alt={item.title}
              loading="lazy"
              width={item.image.widthPx}
              height={item.image.heightPx}
              className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </div>
          <figcaption className="p-4">
            <p className="eyebrow">{item.division?.name}</p>
            <h3 className="mt-1 font-display font-semibold">{item.title}</h3>
            {item.client && <p className="text-sm text-muted">for {item.client}</p>}
            {item.description && <p className="mt-2 text-sm text-ink-2">{item.description}</p>}
            <div className="mt-3 flex items-center justify-between gap-3">
              {item.specs && <span className="font-mono text-2xs text-muted">{item.specs}</span>}
              {item.product && (
                <Link to={`/products/${item.product.slug}`} className="flex shrink-0 items-center gap-1 text-xs font-medium text-accent-ink hover:underline">
                  Make one <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
