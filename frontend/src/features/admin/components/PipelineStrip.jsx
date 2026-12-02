import { STAGES, STAGE_LABELS } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/cn';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';

/**
 * The production line at a glance: one cell per pipeline stage with its live job
 * count (from the reports endpoint). Clicking a cell filters the queue to that stage.
 */
export function PipelineStrip({ stages = STAGES, active, onSelect }) {
  const { data, isLoading } = useQuery({ queryKey: keys.admin.reports(), queryFn: () => adminApi.reports(), staleTime: 30_000 });
  const counts = data?.pipeline ?? {};
  return (
    <nav aria-label="Pipeline stages" className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ol className="flex min-w-max overflow-hidden rounded-lg border border-ink bg-ink sm:min-w-0">
        {stages.map((stage, i) => {
          const selected = active === stage;
          return (
            <li key={stage} className="flex-1">
              <button
                type="button"
                onClick={() => onSelect(selected ? '' : stage)}
                aria-pressed={selected}
                className={cn(
                  'group relative flex h-full w-full min-w-28 flex-col items-start gap-1 px-4 py-3 text-left transition-colors',
                  i > 0 && 'border-l border-ink-line',
                  selected ? 'bg-accent text-white' : 'text-on-ink hover:bg-ink-3',
                )}
              >
                <span className={cn('font-mono text-2xs tracking-wider uppercase', selected ? 'text-white/80' : 'text-on-ink-muted')}>
                  {String(i + 1).padStart(2, '0')} · {STAGE_LABELS[stage]}
                </span>
                <span className="num font-display text-2xl leading-none font-semibold">{isLoading ? '–' : (counts[stage] ?? 0)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
