import { cn } from '@/lib/cn';

/** Segmented completeness meter — reads as a spec gauge rather than a generic progress bar. */
export function ProfileMeter({ value = 0, className }) {
  const segments = 10;
  const filled = Math.round((value / 100) * segments);
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">Profile complete</span>
        <span className="num font-display text-sm font-semibold">{value}%</span>
      </div>
      <div className="grid grid-cols-10 gap-0.5" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className={cn('h-1.5 rounded-[1px]', i < filled ? (value === 100 ? 'bg-success' : 'bg-ink') : 'bg-line')} />
        ))}
      </div>
    </div>
  );
}
