import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

/*
 * Editorial primitives — the "press sheet" vocabulary shared by every page:
 * crop marks, registration marks, indexed section heads, scroll reveals.
 */

/**
 * Fades/rises its content in the first time it scrolls into view.
 * Renders visible on the server/without IntersectionObserver and under reduced motion (CSS).
 */
export function Reveal({ as: Tag = 'div', delay = 0, className, style, children, ...props }) {
  const ref = useRef(null);
  // The attribute is flipped on the DOM node directly: no re-render per element.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    // Only hide things that start below the fold, so nothing visible ever flickers.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return undefined;
    el.dataset.reveal = 'out';
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.dataset.reveal = 'in';
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} data-reveal="in" className={className} style={{ ...style, '--reveal-delay': `${delay}ms` }} {...props}>
      {children}
    </Tag>
  );
}

/** Printer's crop marks at the four corners of whatever it wraps. */
export function CropMarks({ className, children, tone = 'ink', offset = 10 }) {
  const color = tone === 'paper' ? 'border-on-ink/50' : 'border-ink/40';
  const len = 'h-3 w-3';
  const o = `${offset}px`;
  return (
    <div className={cn('relative', className)}>
      {children}
      <span aria-hidden className={cn('pointer-events-none absolute border-t border-l', len, color)} style={{ top: `-${o}`, left: `-${o}` }} />
      <span aria-hidden className={cn('pointer-events-none absolute border-t border-r', len, color)} style={{ top: `-${o}`, right: `-${o}` }} />
      <span aria-hidden className={cn('pointer-events-none absolute border-b border-l', len, color)} style={{ bottom: `-${o}`, left: `-${o}` }} />
      <span aria-hidden className={cn('pointer-events-none absolute border-b border-r', len, color)} style={{ bottom: `-${o}`, right: `-${o}` }} />
    </div>
  );
}

/** Registration target. */
export function RegMark({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('h-5 w-5', className)} fill="none" stroke="currentColor" strokeWidth="1" aria-hidden>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 1v22M1 12h22" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Asymmetric section opener: a mono index in the narrow column, the headline in the wide one.
 *   § 02 — Divisions        One workshop, every format.
 */
export function SectionHead({ index, kicker, title, intro, action, id, tone = 'paper', className }) {
  const dark = tone === 'ink';
  return (
    <div className={cn('grid gap-6 border-t pt-5 lg:grid-cols-12 lg:gap-8', dark ? 'border-ink-line' : 'border-ink', className)}>
      <p className={cn('font-mono text-2xs tracking-[0.14em] uppercase lg:col-span-3', dark ? 'text-on-ink-muted' : 'text-muted')}>
        <span className={dark ? 'text-on-ink' : 'text-ink'}>§ {String(index).padStart(2, '0')}</span>
        <span className="mx-2">—</span>
        {kicker}
      </p>
      <div className="lg:col-span-9">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h2 id={id} className="max-w-3xl text-display-2 font-semibold text-balance">
            {title}
          </h2>
          {action}
        </div>
        {intro && <p className={cn('mt-4 max-w-xl text-[15px] leading-relaxed', dark ? 'text-on-ink-muted' : 'text-muted')}>{intro}</p>}
      </div>
    </div>
  );
}

/** Endless ticker. Duplicates its items so the loop is seamless; stops under reduced motion. */
export function Marquee({ items, className }) {
  const row = (hidden) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((item, i) => (
        <li key={`${item}-${i}`} className="flex items-center gap-6 pr-6 whitespace-nowrap">
          <span>{item}</span>
          <RegMark className="h-3.5 w-3.5 text-accent" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className={cn('group flex overflow-hidden', className)}>
      <div className="flex animate-marquee group-hover:[animation-play-state:paused]">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
