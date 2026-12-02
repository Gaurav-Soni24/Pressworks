import { useQuery } from '@tanstack/react-query';
import { ImageOff, Maximize2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Reveal } from '@/components/shared/Editorial';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { assetUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { keys } from '@/lib/queryClient';
import { catalogApi } from '@/services';
import { Lightbox } from '../components/Lightbox';

// The archive is set in repeating six-plate spreads: a lead, two stacked, a row of three.
const SPREAD = [
  { cell: 'lg:col-span-7 lg:row-span-2', frame: 'aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[30rem]' },
  { cell: 'lg:col-span-5', frame: 'aspect-[16/10]' },
  { cell: 'lg:col-span-5', frame: 'aspect-[16/10]' },
  { cell: 'lg:col-span-4', frame: 'aspect-[4/3]' },
  { cell: 'lg:col-span-4', frame: 'aspect-[4/3]' },
  { cell: 'lg:col-span-4', frame: 'aspect-[4/3]' },
];

export default function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const division = params.get('division') ?? undefined;
  const divisions = useQuery({ queryKey: keys.divisions, queryFn: catalogApi.divisions });
  const gallery = useQuery({ queryKey: keys.gallery(division), queryFn: () => catalogApi.gallery(division), placeholderData: (prev) => prev });
  const [open, setOpen] = useState(null);

  const shots = useMemo(
    () =>
      (gallery.data ?? []).map((item) => ({
        src: assetUrl(item.image._id ?? item.image),
        alt: item.title,
        width: item.image.widthPx,
        height: item.image.heightPx,
        item,
      })),
    [gallery.data],
  );
  const filters = [{ key: undefined, name: 'All work' }, ...(divisions.data ?? [])];

  return (
    <div className="container-page pt-6 pb-8 sm:pt-8">
      <div className="flex items-center justify-between gap-4 border-b border-ink pb-3 font-mono text-2xs tracking-[0.14em] text-muted uppercase">
        <span>
          <span className="text-ink">Archive</span> — Recent work
        </span>
        <span className="num">{gallery.data ? `${shots.length} plates` : '—'}</span>
      </div>

      <header className="grid gap-6 pt-10 pb-10 lg:grid-cols-12 lg:items-end lg:pt-14">
        <h1 className="text-display-1 font-semibold lg:col-span-8">
          Off the press<span className="text-accent">.</span>
        </h1>
        <p className="max-w-md text-[17px] leading-relaxed text-ink-2 lg:col-span-4 lg:pb-2">
          Real jobs from every division — rendered by the same engine that produces your print files.
        </p>
      </header>

      <div className="-mx-4 mb-12 overflow-x-auto border-y border-line px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Filter by division">
        <div className="flex min-w-max gap-7">
          {filters.map((d, i) => {
            const active = d.key === division;
            return (
              <button
                key={d.key ?? 'all'}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setParams(d.key ? { division: d.key } : {}, { replace: true })}
                className={cn(
                  'relative flex items-baseline gap-2 py-4 text-sm font-medium whitespace-nowrap transition-colors',
                  "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:origin-left after:bg-accent after:transition-transform after:duration-300 after:content-['']",
                  active ? 'text-ink after:scale-x-100' : 'text-ink-2 after:scale-x-0 hover:text-ink hover:after:scale-x-100',
                )}
              >
                <span className="num font-mono text-[10px] text-faint">{String(i).padStart(2, '0')}</span>
                {d.name}
              </button>
            );
          })}
        </div>
      </div>

      {gallery.error ? (
        <ErrorState error={gallery.error} onRetry={gallery.refetch} />
      ) : gallery.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="aspect-[4/3]" />
          ))}
        </div>
      ) : shots.length === 0 ? (
        <EmptyState icon={ImageOff} title="Nothing here yet" description="We haven't published work for this division yet." />
      ) : (
        <div className={cn('grid gap-x-5 gap-y-10 transition-opacity sm:grid-cols-2 lg:grid-cols-12', gallery.isFetching && 'opacity-60')}>
          {shots.map((s, i) => {
            const slot = SPREAD[i % SPREAD.length];
            return (
              <Reveal key={s.item._id} delay={(i % 3) * 70} className={cn('flex flex-col', slot.cell)}>
                <button type="button" onClick={() => setOpen(i)} className="group flex flex-1 flex-col text-left" aria-label={`View ${s.alt} larger`}>
                  <div className={cn('relative w-full flex-1 overflow-hidden bg-sunken', slot.frame)}>
                    <img
                      src={s.src}
                      alt={s.alt}
                      width={s.width}
                      height={s.height}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out-quart group-hover:scale-[1.03]"
                    />
                    <span className="absolute top-3 left-3 bg-paper px-1.5 py-0.5 font-mono text-2xs text-ink">{String(i + 1).padStart(2, '0')}</span>
                    <span className="absolute right-3 bottom-3 grid h-9 w-9 place-items-center rounded-full bg-ink text-on-ink opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                      <Maximize2 className="h-4 w-4" aria-hidden />
                    </span>
                  </div>
                  <div className="flex w-full items-baseline justify-between gap-4 border-b border-line py-3">
                    <div className="min-w-0">
                      <p className="font-mono text-2xs tracking-[0.12em] text-muted uppercase">{s.item.division?.name}</p>
                      <h2 className="mt-1 truncate font-display text-base font-semibold group-hover:text-accent-ink">{s.alt}</h2>
                      {s.item.client && <p className="truncate text-xs text-muted">for {s.item.client}</p>}
                    </div>
                    <span className="hidden shrink-0 font-mono text-2xs text-muted sm:inline">{s.item.specs}</span>
                  </div>
                </button>
              </Reveal>
            );
          })}
        </div>
      )}

      {open !== null && shots[open] && <Lightbox shots={shots} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}
