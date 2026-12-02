import { STAGES, STAGE_LABELS } from '@pressworks/shared';
import { Check } from 'lucide-react';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/cn';

const STAGE_TONES = { quote: 'neutral', order: 'info', artwork: 'warning', proof: 'accent', production: 'dark', completed: 'success' };

export function StageBadge({ stage, className }) {
  return (
    <Badge tone={STAGE_TONES[stage] ?? 'neutral'} dot className={className}>
      {STAGE_LABELS[stage] ?? stage}
    </Badge>
  );
}

const PROOF_TONES = { pending: 'accent', approved: 'success', changes_requested: 'warning', superseded: 'neutral' };
const PROOF_LABELS = { pending: 'Awaiting approval', approved: 'Approved', changes_requested: 'Changes requested', superseded: 'Superseded' };

export function ProofStatusBadge({ status }) {
  return <Badge tone={PROOF_TONES[status]}>{PROOF_LABELS[status] ?? status}</Badge>;
}

const FILE_TONES = { locked: 'neutral', generating: 'info', ready: 'success', failed: 'danger' };
const FILE_LABELS = { locked: 'Locked', generating: 'Generating', ready: 'Ready for production', failed: 'Generation failed' };

export function FilesBadge({ status }) {
  return (
    <Badge tone={FILE_TONES[status] ?? 'neutral'} dot>
      {FILE_LABELS[status] ?? status}
    </Badge>
  );
}

/** QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED, with the current stage highlighted. */
export function PipelineTracker({ stage, history = [], compact = false }) {
  const current = STAGES.indexOf(stage);
  const reachedAt = (s) => [...history].reverse().find((h) => h.stage === s)?.at;
  return (
    <div>
      <ol className={cn('grid grid-cols-6 gap-1', compact ? '' : 'sm:gap-2')} aria-label="Order progress">
        {STAGES.map((s, i) => {
          const done = i < current || stage === 'completed';
          const active = i === current && stage !== 'completed';
          const at = reachedAt(s);
          return (
            <li key={s} className="min-w-0" aria-current={active ? 'step' : undefined}>
              <div className={cn('h-1 rounded-full transition-colors', done ? 'bg-ink' : active ? 'bg-accent' : 'bg-line')} />
              {!compact && (
                <div className="mt-2 hidden sm:block">
                  <p className={cn('flex items-center gap-1 text-xs font-medium', done || active ? 'text-ink' : 'text-faint')}>
                    {done && <Check className="h-3 w-3" aria-hidden />}
                    {STAGE_LABELS[s]}
                  </p>
                  {at && <p className="num mt-0.5 text-2xs text-muted">{new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {/* Phones: six labels don't fit, so name the current stage under the bars instead. */}
      {!compact && (
        <p className="mt-2.5 flex items-baseline justify-between gap-3 text-sm sm:hidden">
          <span className="font-medium text-ink">{STAGE_LABELS[stage] ?? stage}</span>
          <span className="num font-mono text-2xs tracking-[0.1em] text-muted uppercase">
            Stage {Math.max(current, 0) + 1} of {STAGES.length}
          </span>
        </p>
      )}
    </div>
  );
}
