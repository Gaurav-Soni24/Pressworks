import { forwardRef } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

const VARIANTS = {
  primary: 'bg-accent text-white hover:bg-accent-hover active:bg-accent-hover shadow-[inset_0_-1px_0_rgb(0_0_0/0.12)]',
  dark: 'bg-ink text-paper hover:bg-ink-2 active:bg-ink',
  secondary: 'bg-surface text-ink border border-line-strong hover:border-ink/40 hover:bg-white active:bg-sunken',
  ghost: 'text-ink-2 hover:bg-sunken hover:text-ink active:bg-line',
  danger: 'bg-danger text-white hover:bg-danger/90 active:bg-danger',
  'danger-ghost': 'text-danger hover:bg-danger-soft',
  link: 'text-accent-ink underline-offset-4 hover:underline px-0 h-auto',
};

const SIZES = {
  // Mobile-first: every size is a >=40-44px tap target on phones, then tightens from `sm:` up.
  xs: 'h-10 dense:h-7 px-3 dense:px-2.5 text-[13px] dense:text-xs gap-1.5',
  sm: 'h-11 dense:h-8 px-4 dense:px-3 text-sm dense:text-[13px] gap-1.5',
  md: 'h-11 dense:h-10 px-4 text-[15px] dense:text-sm gap-2',
  lg: 'h-12 px-6 text-[15px] gap-2.5',
  icon: 'h-11 w-11 dense:h-9 dense:w-9 justify-center',
  'icon-sm': 'h-11 w-11 dense:h-8 dense:w-8 justify-center',
};

/**
 * Pass `as={Link}` (or any component) to render a link that looks like a button.
 * While `loading`, the button is disabled and keeps its width.
 */
export const Button = forwardRef(function Button(
  { as: Component = 'button', variant = 'secondary', size = 'md', loading = false, disabled, icon: Icon, iconRight: IconRight, className, children, ...props },
  ref,
) {
  const isButton = Component === 'button';
  return (
    <Component
      ref={ref}
      type={isButton ? (props.type ?? 'button') : undefined}
      disabled={isButton ? disabled || loading : undefined}
      aria-disabled={disabled || loading || undefined}
      aria-busy={loading || undefined}
      className={cn(
        'relative inline-flex shrink-0 items-center rounded-md font-medium whitespace-nowrap transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out-quart select-none',
        // tactile press; link buttons stay put
        variant !== 'link' && 'active:translate-y-px',
        'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner className="h-4 w-4" />
        </span>
      )}
      <span className={cn('inline-flex items-center gap-[inherit]', loading && 'invisible')}>
        {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />}
        {children}
        {IconRight && <IconRight className="h-4 w-4 shrink-0" aria-hidden />}
      </span>
    </Component>
  );
});
