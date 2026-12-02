import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui';

/**
 * Full-screen viewer for gallery plates. Arrow keys step through, Escape closes,
 * focus is trapped inside and returned to the opening thumbnail on close.
 */
export function Lightbox({ shots, index, onIndex, onClose }) {
  const ref = useRef(null);
  const shot = shots[index];
  const count = shots.length;
  // Keep the latest callbacks without re-running the focus effect on every render.
  const handlers = useRef({ onIndex, onClose, index, count });
  useEffect(() => {
    handlers.current = { onIndex, onClose, index, count };
  });

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector('[data-autofocus]')?.focus();
    const onKey = (e) => {
      const h = handlers.current;
      if (e.key === 'Escape') h.onClose();
      else if (e.key === 'ArrowRight') h.onIndex((h.index + 1) % h.count);
      else if (e.key === 'ArrowLeft') h.onIndex((h.index - 1 + h.count) % h.count);
      else if (e.key === 'Tab' && ref.current) {
        const nodes = [...ref.current.querySelectorAll('a[href],button:not([disabled])')];
        const [first, last] = [nodes[0], nodes[nodes.length - 1]];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  if (!shot) return null;
  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-label={shot.alt} className="surface-ink fixed inset-0 z-50 flex animate-fade-in flex-col">
      <div className="flex items-center justify-between gap-4 border-b border-ink-line px-4 py-3 sm:px-6">
        <p className="num font-mono text-2xs tracking-[0.14em] text-on-ink-muted uppercase">
          Plate <span className="text-on-ink">{String(index + 1).padStart(2, '0')}</span> / {String(count).padStart(2, '0')}
        </p>
        <button type="button" data-autofocus onClick={onClose} aria-label="Close viewer" className="grid h-10 w-10 place-items-center rounded-full text-on-ink hover:bg-ink-3">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <img key={shot.src} src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} className="absolute inset-0 h-full w-full animate-scale-in object-contain p-4 sm:px-24 sm:py-8" />
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => onIndex((index - 1 + count) % count)}
              aria-label="Previous plate"
              className="absolute top-1/2 left-3 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-ink-3/80 text-on-ink backdrop-blur hover:bg-accent sm:left-6"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => onIndex((index + 1) % count)}
              aria-label="Next plate"
              className="absolute top-1/2 right-3 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-ink-3/80 text-on-ink backdrop-blur hover:bg-accent sm:right-6"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      <div className="flex flex-col gap-4 border-t border-ink-line px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-6 sm:py-5">
        <div className="min-w-0">
          <p className="font-mono text-2xs tracking-[0.14em] text-on-ink-muted uppercase">{shot.item.division?.name}</p>
          <p className="mt-1 font-display text-xl font-semibold sm:text-2xl">{shot.alt}</p>
          <p className="mt-1 text-sm text-on-ink-muted">
            {shot.item.client && <>for {shot.item.client} · </>}
            <span className="font-mono text-xs">{shot.item.specs}</span>
          </p>
        </div>
        {shot.item.product && (
          <Button as={Link} to={`/products/${shot.item.product.slug}`} variant="primary" iconRight={ArrowRight} onClick={onClose}>
            Make one like this
          </Button>
        )}
      </div>
    </div>,
    document.body,
  );
}
