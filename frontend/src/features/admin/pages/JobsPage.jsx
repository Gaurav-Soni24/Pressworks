import { STAGES, STAGE_LABELS } from '@pressworks/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Archive, FileStack, RotateCcw, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { FilesBadge, StageBadge } from '@/components/shared/Pipeline';
import { Alert, Button, EmptyState, ErrorState, Input, Pagination, Panel, SegmentedControl, Select, SkeletonRows, Table, TD, TH, THead, TR } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { date, dims, money, number } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { adminApi, catalogApi } from '@/services';
import { PipelineStrip } from '../components/PipelineStrip';

const FILTER_KEYS = ['search', 'stage', 'division', 'files', 'from', 'to', 'sort', 'order', 'customer', 'view'];
const PAGE_SIZE = 20;

/**
 * Searchable job database. All filters live in the URL so a filtered queue
 * (e.g. "every proof awaiting approval") is linkable and survives refresh.
 */
export default function JobsPage({ view = 'active' }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const isArchive = view === 'archive';
  const effectiveView = isArchive ? 'archive' : (params.get('view') ?? 'active');

  const [searchText, setSearchText] = useState(params.get('search') ?? '');
  const debouncedSearch = useDebounce(searchText.trim(), 300);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if ((params.get('search') ?? '') !== debouncedSearch) update({ search: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the debounced value
  }, [debouncedSearch]);

  const query = {
    page: Number(params.get('page') ?? 1),
    limit: PAGE_SIZE,
    view: effectiveView,
    ...Object.fromEntries(FILTER_KEYS.filter((k) => k !== 'view' && params.get(k)).map((k) => [k, params.get(k)])),
  };

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: keys.admin.jobs(query),
    queryFn: () => adminApi.jobs(query),
    placeholderData: keepPreviousData,
  });
  const { data: divisions = [] } = useQuery({ queryKey: keys.divisions, queryFn: catalogApi.divisions, staleTime: 10 * 60_000 });

  const activeFilters = FILTER_KEYS.filter((k) => !['view', 'sort', 'order'].includes(k) && params.get(k)).length;
  const clearFilters = () => {
    setSearchText('');
    setParams(isArchive ? {} : params.get('view') ? { view: params.get('view') } : {}, { replace: true });
  };

  const stageOptions = isArchive ? [] : STAGES.filter((s) => effectiveView === 'all' || !['quote', 'completed'].includes(s));
  const items = data?.items ?? [];

  return (
    <>
      <PageHeader
        eyebrow={isArchive ? 'Completed work' : 'Production'}
        title={isArchive ? 'Archive' : 'Job queue'}
        description={
          isArchive
            ? 'Every completed job is retained with its approved artwork and print files, ready for fast retrieval on repeat and event orders.'
            : 'Every order arrives with its artwork and configuration attached. Filter by status, customer, date and product family.'
        }
        actions={
          !isArchive && (
            <SegmentedControl
              label="Queue scope"
              value={effectiveView}
              onChange={(v) => update({ view: v === 'active' ? '' : v, stage: '' })}
              options={[
                { value: 'active', label: 'In progress' },
                { value: 'all', label: 'All incl. quotes' },
              ]}
            />
          )
        }
      />

      {isArchive && (
        <Alert tone="info" icon={RotateCcw} className="mb-4" title="Reorder-ready">
          Archived jobs keep their approved proof, so customers can reorder in one click and the files regenerate without redesign.
        </Alert>
      )}

      {!isArchive && <PipelineStrip stages={stageOptions} active={params.get('stage') ?? ''} onSelect={(stage) => update({ stage })} />}

      <Panel>
        <div className="grid grid-cols-2 gap-2 border-b border-line p-3 sm:flex sm:flex-wrap sm:items-center">
          <div className="relative col-span-2 min-w-56 sm:flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              size="sm"
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search order no., customer, email or product"
              aria-label="Search jobs"
              className="pl-9!"
            />
          </div>
          {!isArchive && (
            <Select size="sm" className="w-full sm:w-40" aria-label="Stage" value={params.get('stage') ?? ''} onChange={(e) => update({ stage: e.target.value })}>
              <option value="">All stages</option>
              {stageOptions.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </Select>
          )}
          <Select size="sm" className="w-full sm:w-44" aria-label="Product family" value={params.get('division') ?? ''} onChange={(e) => update({ division: e.target.value })}>
            <option value="">All product families</option>
            {divisions.map((d) => (
              <option key={d.key} value={d.key}>
                {d.name}
              </option>
            ))}
          </Select>
          {!isArchive && (
            <Select size="sm" className="w-full sm:w-40" aria-label="Print files" value={params.get('files') ?? ''} onChange={(e) => update({ files: e.target.value })}>
              <option value="">Any file status</option>
              <option value="ready">Files ready</option>
              <option value="locked">Files locked</option>
            </Select>
          )}
          <Select
            size="sm"
            className="w-full sm:w-40"
            aria-label="Sort"
            value={`${params.get('sort') ?? 'created'}:${params.get('order') ?? 'desc'}`}
            onChange={(e) => {
              const [sort, order] = e.target.value.split(':');
              update({ sort: sort === 'created' ? '' : sort, order: order === 'desc' ? '' : order });
            }}
          >
            <option value="created:desc">Newest first</option>
            <option value="created:asc">Oldest first</option>
            <option value="total:desc">Highest value</option>
            <option value="total:asc">Lowest value</option>
          </Select>
          <div className="col-span-2 flex items-center gap-1.5">
            <Input size="sm" type="date" aria-label="Created from" value={params.get('from') ?? ''} onChange={(e) => update({ from: e.target.value })} className="w-full sm:w-36" />
            <span className="text-xs text-muted">to</span>
            <Input size="sm" type="date" aria-label="Created to" value={params.get('to') ?? ''} onChange={(e) => update({ to: e.target.value })} className="w-full sm:w-36" />
          </div>
          {activeFilters > 0 && (
            <Button size="sm" variant="ghost" icon={X} onClick={clearFilters}>
              Clear ({activeFilters})
            </Button>
          )}
        </div>

        {params.get('customer') && (
          <div className="flex items-center justify-between gap-3 border-b border-line bg-info-soft/60 px-4 py-2 text-[13px] text-info">
            <span>Showing jobs for one customer{items[0]?.customer ? `: ${items[0].customer.name}` : ''}.</span>
            <button type="button" className="font-medium underline-offset-2 hover:underline" onClick={() => update({ customer: '' })}>
              Show everyone
            </button>
          </div>
        )}

        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : isLoading ? (
          <SkeletonRows rows={8} className="p-4" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={isArchive ? Archive : FileStack}
            title={activeFilters ? 'No jobs match these filters' : isArchive ? 'Nothing archived yet' : 'The queue is clear'}
            description={activeFilters ? 'Try widening the date range or clearing a filter.' : 'New paid orders will appear here automatically.'}
            action={activeFilters ? <Button onClick={clearFilters}>Clear filters</Button> : undefined}
          />
        ) : (
          <div className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH>Order</TH>
                    <TH>Customer</TH>
                    <TH>Product</TH>
                    <TH>Stage</TH>
                    <TH>Print files</TH>
                    <TH align="right">Total</TH>
                    <TH align="right">Created</TH>
                  </tr>
                </THead>
                <tbody>
                  {items.map((job) => (
                    <TR key={job._id} onClick={() => navigate(`/admin/jobs/${job._id}`)}>
                      <TD>
                        <Link to={`/admin/jobs/${job._id}`} onClick={(e) => e.stopPropagation()} className="font-mono text-[13px] font-medium hover:underline">
                          {job.orderNumber}
                        </Link>
                        {job.reorderOf && <p className="text-2xs text-muted">Reorder</p>}
                      </TD>
                      <TD>
                        <p className="max-w-48 truncate font-medium">{job.customer.name}</p>
                        <p className="max-w-48 truncate text-xs text-muted">{job.customer.company || job.customer.email}</p>
                      </TD>
                      <TD>
                        <p className="max-w-56 truncate">{job.productSnapshot.name}</p>
                        <p className="num text-xs text-muted">
                          {number(job.configuration.quantity)} × {dims(job.configuration)}
                          {job.variableData?.rowCount ? ` · CSV ${number(job.variableData.rowCount)} rows` : ''}
                        </p>
                      </TD>
                      <TD>
                        <StageBadge stage={job.stage} />
                        {job.currentProofVersion > 0 && <p className="mt-1 font-mono text-2xs text-muted">proof v{job.currentProofVersion}</p>}
                      </TD>
                      <TD>
                        <FilesBadge status={job.productionFiles?.status ?? 'locked'} />
                      </TD>
                      <TD align="right" className="num font-medium">
                        {money(job.pricing?.total, job.pricing?.currency)}
                        {job.payment?.status !== 'paid' && <p className="text-2xs font-normal text-warning">Unpaid</p>}
                      </TD>
                      <TD align="right" className="num text-muted">
                        {date(job.createdAt)}
                      </TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-line md:hidden">
              {items.map((job) => (
                <li key={job._id}>
                  <Link to={`/admin/jobs/${job._id}`} className="block px-4 py-3.5 hover:bg-sunken/60">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-[13px] font-medium">{job.orderNumber}</span>
                      <StageBadge stage={job.stage} />
                    </div>
                    <p className="mt-1.5 truncate text-sm font-medium">{job.productSnapshot.name}</p>
                    <p className="truncate text-xs text-muted">
                      {job.customer.name} · {number(job.configuration.quantity)} units · {date(job.createdAt)}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <FilesBadge status={job.productionFiles?.status ?? 'locked'} />
                      <span className="num text-sm font-medium">{money(job.pricing?.total, job.pricing?.currency)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            <Pagination meta={data.meta} onPage={(page) => update({ page: page > 1 ? String(page) : '' })} />
          </div>
        )}
      </Panel>
    </>
  );
}
