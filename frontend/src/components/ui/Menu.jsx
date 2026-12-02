import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** Hover/focus tooltip. Content is also exposed to assistive tech via aria-describedby. */
export function Tooltip({ content, children, side = 'top', className }) {
  const id = useId();
  return (
    <span className={cn('group/tip relative inline-flex', className)} aria-describedby={id}>
      {children}
      <span
        id={id}
        role="tooltip"
        className={cn(
          'pointer-events-none absolute left-1/2 z-40 w-max max-w-56 -translate-x-1/2 rounded-sm bg-ink px-2 py-1 text-xs text-paper shadow-pop',
          // display:none while hidden so the bubble never widens the page on phones
          'hidden animate-fade-in group-hover/tip:block group-focus-within/tip:block',
          side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
        )}
      >
        {content}
      </span>
    </span>
  );
}

/**
 * Dropdown menu: a trigger and a list of actions. Closes on outside click,
 * Escape, or after choosing an item.
 */
export function DropdownMenu({ trigger, items, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-controls': menuId, 'aria-haspopup': 'menu' })}
      {open && (
        <div
          id={menuId}
          role="menu"
          className={cn('absolute top-full z-40 mt-1.5 min-w-48 animate-rise rounded-md border border-line bg-surface p-1 shadow-pop', align === 'right' ? 'right-0' : 'left-0')}
        >
          {items.filter(Boolean).map((item) =>
            item.divider ? (
              <div key={item.key} className="my-1 border-t border-line" />
            ) : (
              <button
                key={item.label}
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-sunken',
                  item.danger ? 'text-danger' : 'text-ink',
                )}
              >
                {item.icon && <item.icon className="h-4 w-4 text-muted" aria-hidden />}
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
