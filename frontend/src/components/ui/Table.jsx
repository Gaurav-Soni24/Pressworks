import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './Button';

/** Horizontal scroll on narrow screens rather than squashing columns. */
export function Table({ className, children }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-left text-sm', className)}>{children}</table>
    </div>
  );
}

export function THead({ children }) {
  return <thead className="border-b border-line bg-sunken/50">{children}</thead>;
}

export function TH({ className, children, align = 'left' }) {
  return (
    <th scope="col" className={cn('eyebrow px-4 py-2.5 font-medium whitespace-nowrap', align === 'right' && 'text-right', className)}>
      {children}
    </th>
  );
}

export function TR({ className, children, onClick, interactive }) {
  return (
    <tr
      onClick={onClick}
      className={cn('border-b border-line last:border-0', (interactive || onClick) && 'cursor-pointer transition-colors hover:bg-sunken/60', className)}
    >
      {children}
    </tr>
  );
}

export function TD({ className, children, align = 'left' }) {
  return <td className={cn('px-4 py-3 align-middle', align === 'right' && 'text-right', className)}>{children}</td>;
}

export function Pagination({ meta, onPage, className }) {
  if (!meta || meta.totalPages <= 1) return null;
  const { page, totalPages, total, limit } = meta;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <nav className={cn('flex items-center justify-between gap-3 border-t border-line px-4 py-3', className)} aria-label="Pagination">
      <p className="num text-[13px] text-muted">
        {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-1">
        <Button size="icon-sm" variant="ghost" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="num px-2 text-[13px] text-ink-2">
          {page} / {totalPages}
        </span>
        <Button size="icon-sm" variant="ghost" onClick={() => onPage(page + 1)} disabled={page >= totalPages} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
}
