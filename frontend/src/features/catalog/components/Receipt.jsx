import { RegMark } from '@/components/shared/Editorial';
import { cn } from '@/lib/cn';

// A torn, perforated bottom edge made with a CSS mask (no image).
const PERFORATION = {
  WebkitMask: 'radial-gradient(circle 5px at 50% 100%, transparent 98%, #000) 0 0 / 14px 100% repeat-x',
  mask: 'radial-gradient(circle 5px at 50% 100%, transparent 98%, #000) 0 0 / 14px 100% repeat-x',
};

/**
 * The quote, presented as a printed slip: mono header, the live figures, a perforated foot.
 * Purely presentational — the numbers inside come from @pressworks/shared.
 */
export function Receipt({ title, subtitle, children, className }) {
  return (
    <div className={cn('relative drop-shadow-[0_18px_28px_rgb(22_24_26/0.14)]', className)}>
      <div className="bg-paper px-5 pt-5 pb-9 sm:px-6" style={PERFORATION}>
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-line-strong pb-4">
          <div className="min-w-0">
            <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">Live quote{subtitle ? ` · ${subtitle}` : ''}</p>
            {title && <p className="mt-1 truncate font-display text-lg font-semibold tracking-tight">{title}</p>}
          </div>
          <RegMark className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
        </div>
        <div className="pt-5">{children}</div>
      </div>
    </div>
  );
}
