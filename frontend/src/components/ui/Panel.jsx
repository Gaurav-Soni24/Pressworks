import { cn } from '@/lib/cn';

/** The base surface: a quiet bordered block. Use sparingly — not every section needs a box. */
export function Panel({ as: Component = 'section', className, children, ...props }) {
  return (
    <Component className={cn('rounded-lg border border-line bg-surface shadow-card', className)} {...props}>
      {children}
    </Component>
  );
}

export function PanelHeader({ title, description, actions, className }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4', className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Label/value rows for specs (size, material, quantity...). */
export function SpecList({ items, className }) {
  return (
    <dl className={cn('divide-y divide-line', className)}>
      {items.filter(Boolean).map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="eyebrow shrink-0">{label}</dt>
          <dd className="min-w-0 text-right text-sm text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
