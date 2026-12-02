import { useQuery } from '@tanstack/react-query';
import { ImageOff } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { keys } from '@/lib/queryClient';
import { catalogApi } from '@/services';
import { GalleryGrid } from '../components/GalleryGrid';

export default function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const division = params.get('division') ?? undefined;
  const divisions = useQuery({ queryKey: keys.divisions, queryFn: catalogApi.divisions });
  const gallery = useQuery({ queryKey: keys.gallery(division), queryFn: () => catalogApi.gallery(division), placeholderData: (prev) => prev });

  const filters = [{ key: undefined, name: 'All work' }, ...(divisions.data ?? [])];

  return (
    <div className="container-page py-8 sm:py-10">
      <PageHeader eyebrow="Gallery" title="Recent work" description="Real jobs from every division — rendered by the same engine that produces your print files." />
      <div className="-mx-4 mb-8 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Filter by division">
        {filters.map((d) => {
          const active = d.key === division;
          return (
            <button
              key={d.key ?? 'all'}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setParams(d.key ? { division: d.key } : {}, { replace: true })}
              className={cn(
                'shrink-0 rounded-md border px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors',
                active ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-white text-ink-2 hover:text-ink',
              )}
            >
              {d.name}
            </button>
          );
        })}
      </div>

      {gallery.error ? (
        <ErrorState error={gallery.error} onRetry={gallery.refetch} />
      ) : gallery.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-72 rounded-lg" />)}
        </div>
      ) : gallery.data.length === 0 ? (
        <EmptyState icon={ImageOff} title="Nothing here yet" description="We haven't published work for this division yet." />
      ) : (
        <GalleryGrid items={gallery.data} />
      )}
    </div>
  );
}
