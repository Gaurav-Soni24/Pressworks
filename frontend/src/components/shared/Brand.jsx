import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';

export function Logo({ className, inverted = false, to = '/' }) {
  return (
    <Link to={to} className={cn('inline-flex min-h-11 items-center gap-2', className)} aria-label="Pressworks home">
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <rect width="32" height="32" rx="6" fill={inverted ? '#f4f1ea' : '#16181a'} />
        <path d="M9 23V9h8a5 5 0 0 1 0 10h-4" fill="none" stroke="#e4572e" strokeWidth="3" strokeLinecap="square" />
        <circle cx="23.5" cy="23.5" r="2.5" fill={inverted ? '#16181a' : '#f4f1ea'} />
      </svg>
      <span className={cn('font-display text-[17px] font-semibold tracking-tight', inverted ? 'text-paper' : 'text-ink')}>Pressworks</span>
    </Link>
  );
}

/**
 * Line glyphs for the six divisions — drawn for this product rather than
 * borrowed from an icon set, so the hub reads as bespoke.
 */
const GLYPHS = {
  'labels-stickers': (
    <>
      <rect x="5" y="7" width="22" height="18" rx="3" />
      <path d="M19 25v-4a2 2 0 0 1 2-2h6" />
      <path d="M10 13h8M10 17h5" />
    </>
  ),
  'race-numbers': (
    <>
      <rect x="4" y="8" width="24" height="17" rx="1.5" />
      <circle cx="7.5" cy="11.5" r="1" />
      <circle cx="24.5" cy="11.5" r="1" />
      <path d="M12 21v-8l-2 2M17 13h4l-3 8" />
    </>
  ),
  'mtb-boards': (
    <>
      <rect x="5" y="9" width="22" height="16" rx="4" />
      <path d="M11 6h3M18 6h3M12.5 6v3M19.5 6v3" />
      <path d="M13 21v-8M17 13h3.5a1.5 1.5 0 0 1 0 3H17v5" />
    </>
  ),
  stamps: (
    <>
      <path d="M13 4h6v7l3 3H10l3-3z" />
      <rect x="6" y="14" width="20" height="6" rx="1" />
      <path d="M6 26h20" />
    </>
  ),
  trophies: (
    <>
      <path d="M10 5h12v6a6 6 0 0 1-12 0z" />
      <path d="M10 8H6a3 3 0 0 0 4 4M22 8h4a3 3 0 0 1-4 4" />
      <path d="M16 17v4M11 27h10l-1-6h-8z" />
    </>
  ),
  'laser-cut': (
    <>
      <path d="M6 26l6-14 5 8 3-5 6 11z" />
      <path d="M22 4v5M19.5 6.5h5" />
      <path d="M22 9l-2 4" strokeDasharray="1.5 1.5" />
    </>
  ),
};

export function DivisionGlyph({ divisionKey, className }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={cn('h-6 w-6', className)} aria-hidden>
      {GLYPHS[divisionKey] ?? <rect x="6" y="6" width="20" height="20" rx="3" />}
    </svg>
  );
}
