import { STAGE_LABELS } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, FileSpreadsheet, FileText, Lock, PackageCheck, RotateCcw, Unlock } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArtworkPreview } from '@/components/shared/Artwork';
import { PageHeader } from '@/components/shared/PageHeader';
import { PipelineTracker, StageBadge } from '@/components/shared/Pipeline';
import { PriceSummary } from '@/components/shared/PriceSummary';
import { Alert, Button, ErrorState, Panel, PanelHeader, Skeleton, SpecList } from '@/components/ui';
import { date, dateTime, dims, number } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { orderApi } from '@/services';
import { ProofWorkspace } from '../components/ProofWorkspace';
import { useOrderActions } from '../hooks/useOrderActions';
import { canReorder, isPaid, priceFromOrder } from '../lib';

const FILE_COPY = {
  locked: { icon: Lock, title: 'Print files locked', text: 'They unlock the moment you approve a proof.' },
  generating: { icon: Unlock, title: 'Generating print files', text: 'Your approved proof is being turned into production files.' },
  ready: { icon: PackageCheck, title: 'Print files ready', text: 'Production files are generated from your approved proof.' },
  failed: { icon: Lock, title: 'Print files on hold', text: 'Our studio has been alerted and will regenerate them.' },
};

function DetailSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading order">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-14 w-full" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-[480px] lg:col-span-2" />
        <Skeleton className="h-[480px]" />
      </div>
    </div>
  );
}

function Timeline({ history }) {
  return (
    <ol className="relative space-y-4 before:absolute before:top-1 before:bottom-1 before:left-[5px] before:w-px before:bg-line">
      {[...history].reverse().map((h, i) => (
        <li key={`${h.stage}-${h.at}-${i}`} className="relative pl-6">
          <span className={`absolute top-1 left-0 h-[11px] w-[11px] rounded-full border-2 ${i === 0 ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface'}`} aria-hidden />
          <p className="text-[13px] font-medium text-ink">{h.note ?? STAGE_LABELS[h.stage]}</p>
          <p className="num text-xs text-muted">
            {STAGE_LABELS[h.stage]} · {dateTime(h.at)}
          </p>
        </li>
      ))}
    </ol>
  );
}

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const [params] = useSearchParams();
  const actions = useOrderActions();

  const orderQuery = useQuery({
    queryKey: keys.order(orderId),
    queryFn: () => orderApi.get(orderId),
    // Keep polling while print files are being generated after approval.
    refetchInterval: (query) => (query.state.data?.productionFiles?.status === 'generating' ? 2000 : false),
  });
  const order = orderQuery.data;
  const proofsQuery = useQuery({
    queryKey: keys.proofs(orderId),
    queryFn: () => orderApi.proofs(orderId),
    enabled: Boolean(order && isPaid(order)),
  });

  if (orderQuery.isLoading) return <DetailSkeleton />;
  if (orderQuery.isError) {
    return (
      <Panel>
        <ErrorState error={orderQuery.error} onRetry={orderQuery.refetch} title={orderQuery.error.status === 404 ? 'Order not found' : undefined} />
      </Panel>
    );
  }

  const cfg = order.configuration;
  const files = FILE_COPY[order.productionFiles?.status] ?? FILE_COPY.locked;
  const design = order.artwork?.design;

  return (
    <div className="animate-rise">
      <PageHeader
        breadcrumbs={[{ label: 'Account', to: '/account' }, { label: 'Orders', to: '/account/orders' }, { label: order.orderNumber }]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{order.orderNumber}</span>
            <StageBadge stage={order.stage} />
          </span>
        }
        description={
          <>
            {order.productSnapshot?.name} · placed {date(order.createdAt)}
            {order.reorderOf?.orderNumber && <> · Reorder of <span className="font-mono">{order.reorderOf.orderNumber}</span></>}
          </>
        }
        actions={
          <>
            {!isPaid(order) && (
              <Button as={Link} to={`/checkout/${order._id}`} variant="primary" icon={CreditCard}>
                Complete payment
              </Button>
            )}
            {isPaid(order) && (
              <Button icon={FileText} loading={actions.downloadingId === order._id} onClick={() => actions.downloadInvoice(order)}>
                Invoice
              </Button>
            )}
            {canReorder(order) && (
              <Button variant="dark" icon={RotateCcw} loading={actions.reorderingId === order._id} onClick={() => actions.reorder(order._id)}>
                Reorder
              </Button>
            )}
          </>
        }
      />

      {params.get('paid') === '1' && (
        <Alert tone="success" icon={CheckCircle2} title="Payment received — thank you." className="mb-6">
          {order.reorderOf ? 'Your approved artwork carries over, so this reorder goes straight to production.' : 'Proof v1 is ready below. Approve it and we start production.'}
        </Alert>
      )}

      <Panel className="mb-6 px-5 py-4">
        <PipelineTracker stage={order.stage} history={order.stageHistory} />
      </Panel>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {isPaid(order) ? (
            proofsQuery.isLoading ? (
              <Skeleton className="h-[420px]" />
            ) : proofsQuery.isError ? (
              <Panel>
                <ErrorState error={proofsQuery.error} onRetry={proofsQuery.refetch} />
              </Panel>
            ) : (
              <ProofWorkspace order={order} proofs={proofsQuery.data} />
            )
          ) : (
            <Panel className="overflow-hidden">
              <PanelHeader title="Your artwork" description="Proof v1 is generated from this as soon as payment completes." />
              <div className="grid min-h-64 place-items-center bg-sunken p-8">
                {design ? (
                  <ArtworkPreview design={design} className="max-h-[50vh] w-full max-w-xl" />
                ) : (
                  <div className="text-center">
                    <FileText className="mx-auto h-8 w-8 text-muted" aria-hidden />
                    <p className="mt-2 text-sm font-medium">{order.artwork?.upload?.originalName ?? 'Uploaded artwork'}</p>
                  </div>
                )}
              </div>
            </Panel>
          )}

          <Panel>
            <PanelHeader title="Activity" />
            <div className="p-5">
              <Timeline history={order.stageHistory ?? []} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel>
            <PanelHeader title="Configuration" />
            <div className="px-5 py-2">
              <SpecList
                items={[
                  ['Product', order.productSnapshot?.name],
                  ['Range', order.productSnapshot?.divisionName],
                  ['Size', dims(cfg)],
                  ['Orientation', cfg.orientation],
                  ['Material', cfg.materialLabel],
                  ['Quantity', <span key="q" className="num">{number(cfg.quantity)}</span>],
                  ['Artwork', order.artwork?.source === 'upload' ? `Upload · ${order.artwork.upload?.originalName ?? ''}` : design?.name ?? 'Online design'],
                ]}
              />
            </div>
          </Panel>

          {order.variableData?.rowCount > 0 && (
            <Panel className="p-5">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="mt-0.5 h-4 w-4 text-muted" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Variable data</p>
                  <p className="truncate text-[13px] text-muted">{order.variableData.asset?.originalName}</p>
                  <p className="num mt-1 text-[13px] text-ink-2">
                    {number(order.variableData.rowCount)} rows → one artwork file per row
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {order.variableData.columns?.map((c) => (
                      <span key={c} className="rounded-sm bg-sunken px-1.5 py-0.5 font-mono text-2xs text-ink-2">{`{{${c}}}`}</span>
                    ))}
                  </div>
                </div>
              </div>
            </Panel>
          )}

          <Panel className="p-5">
            <PriceSummary price={priceFromOrder(order)} />
            {isPaid(order) && (
              <p className="mt-3 border-t border-line pt-3 text-xs text-muted">
                Paid {dateTime(order.payment.paidAt)} · <span className="font-mono">{order.payment.reference}</span>
              </p>
            )}
          </Panel>

          <Panel className="p-5">
            <div className="flex items-start gap-3">
              <files.icon className="mt-0.5 h-4 w-4 text-muted" aria-hidden />
              <div>
                <p className="text-sm font-medium">{files.title}</p>
                <p className="text-[13px] text-muted">{files.text}</p>
              </div>
            </div>
          </Panel>

          {order.customerNotes && (
            <Panel className="p-5">
              <p className="eyebrow mb-2">Your notes</p>
              <p className="text-sm whitespace-pre-line text-ink-2">{order.customerNotes}</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
