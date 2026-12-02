import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';

/** Page title block with optional breadcrumbs and actions. */
export function PageHeader({ title, description, eyebrow, breadcrumbs, actions, className }) {
  return (
    <header className={cn('flex flex-col gap-4 pb-8 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {breadcrumbs && (
          <nav aria-label="Breadcrumb" className="mb-3">
            <ol className="flex flex-wrap items-center gap-1 text-[13px] text-muted">
              {breadcrumbs.map((crumb, i) => (
                <li key={crumb.label} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-faint" aria-hidden />}
                  {crumb.to ? (
                    <Link to={crumb.to} className="inline-block py-2.5 dense:py-1.5 hover:text-ink">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-ink-2" aria-current="page">
                      {crumb.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {eyebrow && <p className="eyebrow-rule mb-3">{eyebrow}</p>}
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
