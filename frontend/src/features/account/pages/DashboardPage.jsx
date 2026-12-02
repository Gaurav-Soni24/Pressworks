import { useState } from 'react';
import { STAGES, STAGE_LABELS } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FileStack, FileText, Package, PenLine, RotateCcw, ScanEye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { StageBadge } from '@/components/shared/Pipeline';
import { Button, EmptyState, ErrorState, Panel, PanelHeader, Skeleton } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { date, money, number, relative } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { orderApi } from '@/services';
import { ProfileMeter } from '../components/ProfileMeter';
import { useOrderActions } from '../hooks/useOrderActions';
import { canReorder, isPaid } from '../lib';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading dashboard">
      <Skeleton className="h-24 w-full" />
      <div className="grid grid-cols-2 gap-px lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}

/** Proofs that need the customer — the most important thing on the page. */
function ActionPanel({ proofs }) {
  if (!proofs.length) return null;
  return (
    <section className="overflow-hidden rounded-lg border border-accent/30 bg-accent-soft/40" aria-labelledby="needs-you">
      <div className="flex items-center gap-2 border-b border-accent/20 px-5 py-3">
        <span className="h-2 w-2 animate-shimmer rounded-full bg-accent" aria-hidden />
        <h2 id="needs-you" className="text-sm font-semibold">
          Needs your attention
        </h2>
      </div>
      <ul className="divide-y divide-accent/15">
        {proofs.map((order) => {
          const proof = order.latestProof;
          const awaiting = proof?.status === 'pending';
          return (
            <li key={order._id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-white text-accent-ink ring-1 ring-accent/20">
                  {awaiting ? <ScanEye className="h-4 w-4" aria-hidden /> : <PenLine className="h-4 w-4" aria-hidden />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {awaiting ? `Proof v${proof.version} awaiting your approval` : `Changes requested on v${proof?.version ?? order.currentProofVersion} — revise your artwork`}
                  </p>
                  <p className="truncate text-[13px] text-muted">
                    <span className="font-mono">{order.orderNumber}</span> · {order.productSnapshot?.name} · updated {relative(order.updatedAt)}
                  </p>
                </div>
              </div>
              <Button
                as={Link}
                to={`/account/orders/${order._id}`}
                variant={awaiting ? 'primary' : 'secondary'}
                size="sm"
                iconRight={ArrowRight}
                className="self-start sm:self-auto"
              >
                {awaiting ? 'Review proof' : 'Open order'}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function StatStrip({ data }) {
  const counts = data.stageCounts ?? {};
  const inFlight = ['order', 'artwork', 'proof', 'production'].reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  const stats = [
    { label: 'In progress', value: number(inFlight), hint: `${counts.production ?? 0} on press` },
    { label: 'Awaiting you', value: number(data.activeProofs.filter((o) => o.latestProof?.status === 'pending').length), hint: 'proofs to approve' },
    { label: 'Saved designs', value: number(data.savedDesigns), hint: 'ready to reuse' },
    { label: 'Lifetime spend', value: money(data.lifetime.spend), hint: `${data.lifetime.paidOrders} paid orders` },
  ];
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4" style={{ gap: 1 }}>
      {stats.map((s) => (
        <div key={s.label} className="bg-surface px-5 py-4">
          <dt className="eyebrow">{s.label}</dt>
          <dd className="num mt-1.5 font-display text-2xl font-semibold tracking-tight">{s.value}</dd>
          <dd className="mt-0.5 text-xs text-muted">{s.hint}</dd>
        </div>
      ))}
    </dl>
  );
}

function RecentOrders({ orders, actions }) {
  return (
    <Panel className="lg:col-span-2">
      <PanelHeader
        title="Recent orders"
        description="Current status, invoices and one-click reorder."
        actions={
          <Button as={Link} to="/account/orders" variant="ghost" size="sm" iconRight={ArrowRight}>
            All orders
          </Button>
        }
      />
      {!orders.length ? (
        <EmptyState
          icon={Package}
          title="No orders yet"
          description="Pick a product, set your size and quantity, and design it right in the browser."
          action={
            <Button as={Link} to="/shop" variant="primary">
              Start your first order
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-line">
          {orders.map((order) => (
            <li key={order._id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <Link to={`/account/orders/${order._id}`} className="group min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px] font-medium text-ink group-hover:text-accent-ink">{order.orderNumber}</span>
                  <StageBadge stage={order.stage} />
                </div>
                <p className="mt-1 truncate text-sm text-ink-2">
                  {order.productSnapshot?.name} · <span className="num">{number(order.configuration?.quantity)} units</span>
                </p>
                <p className="num text-xs text-muted">
                  {date(order.createdAt)} · {money(order.pricing?.total, order.pricing?.currency)}
                </p>
              </Link>
              <div className="flex shrink-0 items-center gap-1.5">
                {order.stage === 'quote' && !isPaid(order) && (
                  <Button as={Link} to={`/checkout/${order._id}`} size="xs" variant="primary">
                    Pay now
                  </Button>
                )}
                {isPaid(order) && (
                  <Button size="xs" variant="ghost" icon={FileText} loading={actions.downloadingId === order._id} onClick={() => actions.downloadInvoice(order)}>
                    Invoice
                  </Button>
                )}
                {canReorder(order) && (
                  <Button size="xs" variant="secondary" icon={RotateCcw} loading={actions.reorderingId === order._id} onClick={() => actions.reorder(order._id)}>
                    Reorder
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function AccountColumn({ user, data }) {
  const counts = data.stageCounts ?? {};
  const max = Math.max(1, ...STAGES.map((s) => counts[s] ?? 0));
  return (
    <div className="space-y-6">
      <Panel className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">Account</p>
            <p className="mt-1 truncate font-medium">{user.name}</p>
            <p className="truncate text-[13px] text-muted">{user.email}</p>
            {user.company && <p className="truncate text-[13px] text-muted">{user.company}</p>}
          </div>
          <span className="rounded-sm bg-success-soft px-1.5 py-0.5 text-xs font-medium text-success">Active</span>
        </div>
        <ProfileMeter value={user.profileCompleteness ?? 0} className="mt-5" />
        {(user.profileCompleteness ?? 0) < 100 && (
          <p className="mt-2 text-xs text-muted">Add a phone and delivery address so dispatch is never held up.</p>
        )}
        <Button as={Link} to="/account/profile" variant="secondary" size="sm" className="mt-4 w-full justify-center">
          Manage profile
        </Button>
      </Panel>

      <Panel className="p-5">
        <div className="flex items-center justify-between">
          <p className="eyebrow">Saved designs</p>
          <FileStack className="h-4 w-4 text-muted" aria-hidden />
        </div>
        <p className="num mt-2 font-display text-3xl font-semibold">{data.savedDesigns}</p>
        <p className="text-[13px] text-muted">Approved artwork is stored here for fast repeat orders.</p>
        <Button as={Link} to="/account/designs" variant="ghost" size="sm" iconRight={ArrowRight} className="mt-3 -ml-3">
          View designs
        </Button>
      </Panel>

      <Panel className="p-5">
        <p className="eyebrow mb-3">Your pipeline</p>
        <ul className="space-y-2">
          {STAGES.map((s) => (
            <li key={s} className="grid grid-cols-[88px_1fr_24px] items-center gap-3 text-[13px]">
              <span className="text-ink-2">{STAGE_LABELS[s]}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-ink" style={{ width: `${((counts[s] ?? 0) / max) * 100}%` }} />
              </span>
              <span className="num text-right text-muted">{counts[s] ?? 0}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const actions = useOrderActions();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: keys.dashboard, queryFn: orderApi.dashboard });
  const [today] = useState(() => new Date());

  return (
    <>
      <PageHeader
        eyebrow={date(today)}
        title={`${greeting()}, ${user.name.split(' ')[0]}.`}
        description="Proofs, orders and saved artwork — everything about your print jobs in one place."
        actions={
          <Button as={Link} to="/shop" variant="primary">
            New order
          </Button>
        }
      />
      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <Panel>
          <ErrorState error={error} onRetry={refetch} />
        </Panel>
      ) : (
        <div className="animate-rise space-y-6">
          <ActionPanel proofs={data.activeProofs.filter((o) => o.latestProof && ['pending', 'changes_requested'].includes(o.latestProof.status))} />
          <StatStrip data={data} />
          <div className="grid items-start gap-6 lg:grid-cols-3">
            <RecentOrders orders={data.recentOrders} actions={actions} />
            <AccountColumn user={user} data={data} />
          </div>
        </div>
      )}
    </>
  );
}
