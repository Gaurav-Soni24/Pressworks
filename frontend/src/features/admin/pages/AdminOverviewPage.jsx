import { STAGES, STAGE_DESCRIPTIONS, STAGE_LABELS } from '@pressworks/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Download } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DivisionGlyph } from '@/components/shared/Brand';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button, EmptyState, ErrorState, Panel, PanelHeader, SegmentedControl, Skeleton, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { money, number } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';
import { RevenueChart } from '../components/RevenueChart';
import { lastNDays, shortDay } from '../lib/dates';

const PRESETS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

const stageLink = (stage) =>
  stage === 'completed' ? '/admin/archive' : stage === 'quote' ? '/admin/jobs?stage=quote&view=all' : `/admin/jobs?stage=${stage}`;

function Kpi({ label, value, hint, to, emphasis }) {
  const body = (
    <>
      <p className="eyebrow">{label}</p>
      <p className={cn('num mt-2 font-display text-2xl font-semibold tracking-tight', emphasis && 'text-accent')}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </>
  );
  const base = 'block bg-surface px-5 py-4';
  return to ? (
    <Link to={to} className={cn(base, 'group transition-colors hover:bg-white')}>
      {body}
    </Link>
  ) : (
    <div className={base}>{body}</div>
  );
}

export default function AdminOverviewPage() {
  const toast = useToast();
  const [days, setDays] = useState(30);
  const range = lastNDays(days);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.admin.reports(range),
    queryFn: () => adminApi.reports(range),
  });

  const exportXero = useMutation({
    mutationFn: () => adminApi.exportXero(range),
    onSuccess: () => toast.success('Xero export downloaded', 'Import it from Business → Invoices → Import in Xero.'),
    onError: (err) => toast.error('Export failed', err.message),
  });

  const totals = data?.totals;
  const maxDivisionRevenue = Math.max(1, ...(data?.byDivision ?? []).map((d) => d.revenue));

  return (
    <>
      <PageHeader
        eyebrow="Reports & analytics"
        title="Overview"
        description={`Paid orders from ${shortDay(range.from)} to ${shortDay(range.to)}.`}
        actions={
          <>
            <SegmentedControl label="Report range" value={days} onChange={setDays} options={PRESETS} />
            <Button icon={Download} onClick={() => exportXero.mutate()} loading={exportXero.isPending}>
              Export to Xero
            </Button>
          </>
        }
      />

      {error ? (
        <Panel>
          <ErrorState error={error} onRetry={refetch} />
        </Panel>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line shadow-card md:grid-cols-3 xl:grid-cols-6">
            {isLoading
              ? Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="bg-surface px-5 py-4">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="mt-3 h-7 w-24" />
                  </div>
                ))
              : [
                  <Kpi key="rev" label="Revenue" value={money(totals.revenue)} hint={`${money(totals.revenueNet)} excl. VAT`} />,
                  <Kpi key="ord" label="Paid orders" value={number(totals.orders)} hint={`${number(totals.units)} units printed`} />,
                  <Kpi key="aov" label="Avg order value" value={money(totals.averageOrderValue)} />,
                  <Kpi key="reo" label="Reorder rate" value={`${totals.reorderRate}%`} hint="Orders placed via one-click reorder" />,
                  <Kpi key="cus" label="Customers" value={number(totals.customers)} hint={`${number(totals.newCustomers)} new in range`} />,
                  <Kpi
                    key="rdy"
                    label="Ready for production"
                    value={number(totals.readyForProduction)}
                    hint="Approved, files unlocked"
                    to="/admin/jobs?stage=proof&files=ready"
                    emphasis={totals.readyForProduction > 0}
                  />,
                ]}
          </div>

          <Panel>
            <PanelHeader title="Pipeline" description="Live job counts by stage. Select a stage to open its queue." />
            <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-6">
              {STAGES.map((stage, i) => (
                <Link key={stage} to={stageLink(stage)} className="group relative bg-surface px-4 py-4 transition-colors hover:bg-white">
                  <p className="flex items-center justify-between font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                    <span>
                      {String(i + 1).padStart(2, '0')} · {STAGE_LABELS[stage]}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </p>
                  {isLoading ? <Skeleton className="mt-2 h-7 w-10" /> : <p className="num mt-2 font-display text-2xl font-semibold">{number(data.pipeline[stage])}</p>}
                  <p className="mt-1 text-xs text-muted">{STAGE_DESCRIPTIONS[stage]}</p>
                </Link>
              ))}
            </div>
          </Panel>

          <div className="grid gap-6 xl:grid-cols-5 xl:items-start">
            <Panel className="xl:col-span-3">
              <PanelHeader title="Revenue" description="VAT-inclusive takings per day" />
              <div className="px-3 py-4 sm:px-5">
                {isLoading ? (
                  <Skeleton className="h-52 w-full" />
                ) : data.daily.some((d) => d.revenue > 0) ? (
                  <RevenueChart data={data.daily} />
                ) : (
                  <EmptyState title="No paid orders in this range" description="Revenue appears here as soon as a checkout completes." />
                )}
              </div>
            </Panel>

            <Panel className="xl:col-span-2">
              <PanelHeader title="Product-family throughput" description="Orders, units and revenue by division" />
              {isLoading ? (
                <div className="space-y-3 p-5">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : data.byDivision.length === 0 ? (
                <EmptyState title="Nothing produced yet" />
              ) : (
                <ul className="divide-y divide-line">
                  {data.byDivision.map((d) => (
                    <li key={d.key} className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <DivisionGlyph divisionKey={d.key} className="h-5 w-5 shrink-0 text-muted" />
                        <Link to={`/admin/jobs?division=${d.key}&view=all`} className="min-w-0 flex-1 truncate py-2.5 text-sm dense:py-1 font-medium hover:underline">
                          {d.name}
                        </Link>
                        <span className="num text-sm font-medium">{money(d.revenue)}</span>
                      </div>
                      <div className="mt-2 ml-8 h-1.5 overflow-hidden rounded-full bg-sunken">
                        <div className="h-full rounded-full bg-ink" style={{ width: `${(d.revenue / maxDivisionRevenue) * 100}%` }} />
                      </div>
                      <p className="num mt-1.5 ml-8 text-xs text-muted">
                        {number(d.orders)} orders · {number(d.units)} units · {number(d.completed)} completed
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
