import { ChevronDown } from 'lucide-react';
import { forwardRef, useId } from 'react';
import { cn } from '@/lib/cn';

const control =
  'w-full rounded-md border bg-white text-ink placeholder:text-faint transition-[border-color,box-shadow] duration-150 ' +
  'focus:outline-none focus:border-ink focus:ring-3 focus:ring-ink/8 disabled:bg-sunken disabled:text-muted disabled:cursor-not-allowed';

const stateClass = (invalid) => (invalid ? 'border-danger focus:border-danger focus:ring-danger/12' : 'border-line-strong hover:border-ink/35');

/**
 * Field wires a label, hint and error message to its control through ids, so
 * screen readers announce them. Render-prop gives the control its props.
 */
export function Field({ label, hint, error, required, className, children, labelAction }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-[13px] font-medium text-ink-2">
            {label}
            {required && <span className="ml-0.5 text-accent" aria-hidden>*</span>}
          </label>
          {labelAction}
        </div>
      )}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = forwardRef(function Input({ className, invalid, prefix, suffix, size = 'md', ...props }, ref) {
  // Mobile-first: 44px tall and 16px text on phones (no iOS focus-zoom), denser from `sm:`.
  const height = size === 'sm' ? 'h-11 text-base dense:h-8 dense:text-[13px]' : 'h-11 text-base dense:h-10 dense:text-sm';
  if (prefix || suffix) {
    return (
      <div className={cn('relative flex items-center', className)}>
        {prefix && <span className="pointer-events-none absolute left-3 text-sm text-muted">{prefix}</span>}
        <input
          ref={ref}
          className={cn(control, stateClass(invalid || props['aria-invalid']), height, prefix ? 'pl-8' : 'pl-3', suffix ? 'pr-11' : 'pr-3')}
          {...props}
        />
        {suffix && <span className="pointer-events-none absolute right-3 font-mono text-xs text-muted">{suffix}</span>}
      </div>
    );
  }
  return <input ref={ref} className={cn(control, stateClass(invalid || props['aria-invalid']), height, 'px-3', className)} {...props} />;
});

export const Textarea = forwardRef(function Textarea({ className, invalid, rows = 4, ...props }, ref) {
  return <textarea ref={ref} rows={rows} className={cn(control, stateClass(invalid || props['aria-invalid']), 'px-3 py-2.5 text-base leading-relaxed dense:text-sm', className)} {...props} />;
});

export const Select = forwardRef(function Select({ className, invalid, children, size = 'md', ...props }, ref) {
  return (
    <div className={cn('relative', className)}>
      <select
        ref={ref}
        className={cn(control, stateClass(invalid || props['aria-invalid']), size === 'sm' ? 'h-11 text-base dense:h-8 dense:text-[13px]' : 'h-11 text-base dense:h-10 dense:text-sm', 'appearance-none pr-9 pl-3')}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
});

export function Checkbox({ label, description, className, ...props }) {
  return (
    <label className={cn('flex min-h-11 cursor-pointer items-start gap-3 py-1 dense:min-h-0 dense:py-0', className)}>
      <input type="checkbox" className="peer mt-0.5 h-5 w-5 shrink-0 dense:h-4 dense:w-4 cursor-pointer appearance-none rounded-sm border border-line-strong bg-white checked:border-ink checked:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22><path d=%22M3.5 8.5l3 3 6-7%22 fill=%22none%22 stroke=%22white%22 stroke-width=%222%22/></svg>')] bg-center bg-no-repeat" {...props} />
      <span className="text-sm">
        <span className="font-medium text-ink">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
    </label>
  );
}

export function Switch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 disabled:opacity-50',
        checked ? 'bg-ink' : 'bg-line-strong',
      )}
    >
      <span className={cn('inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-150', checked ? 'translate-x-4.5' : 'translate-x-0.5')} />
    </button>
  );
}

/** A compact segmented toggle for 2–4 mutually exclusive options. */
export function SegmentedControl({ value, onChange, options, size = 'md', className, label }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex rounded-md border border-line-strong bg-white p-0.5', className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={opt.disabled}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-[5px] font-medium transition-colors duration-150 disabled:opacity-40',
              size === 'sm' ? 'h-10 px-3 text-[13px] dense:h-7 dense:px-2 dense:text-xs' : 'h-10 px-3.5 text-sm dense:h-8 dense:px-3 dense:text-[13px]',
              active ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-sunken',
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
