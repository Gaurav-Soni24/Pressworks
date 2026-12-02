import { useRef } from 'react';
import { cn } from '@/lib/cn';

/**
 * Controlled tabs with roving focus (arrow keys move between tabs).
 * `items`: [{ value, label, count? }]
 */
export function Tabs({ items, value, onChange, className, label }) {
  const refs = useRef([]);
  const onKeyDown = (e, index) => {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (index + delta + items.length) % items.length;
    refs.current[next]?.focus();
    onChange(items[next].value);
  };
  return (
    <div role="tablist" aria-label={label} className={cn('flex gap-1 overflow-x-auto border-b border-line', className)}>
      {items.map((item, index) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => (refs.current[index] = el)}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(
              '-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors duration-150',
              active ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span className={cn('num rounded-sm px-1.5 py-px text-2xs', active ? 'bg-ink text-paper' : 'bg-sunken text-muted')}>{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
