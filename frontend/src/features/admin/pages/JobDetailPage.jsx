import { STAGE_LABELS } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { FilePlus2, Receipt, StickyNote } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArtworkPreview } from '@/components/shared/Artwork';
import { PageHeader } from '@/components/shared/PageHeader';
import { FilesBadge, PipelineTracker, StageBadge } from '@/components/shared/Pipeline';
import { Badge, Button, ErrorState, PageSpinner, Panel, PanelHeader, SpecList } from '@/components/ui';
import { date, dateTime, dims, money, number } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { orderApi } from '@/services';
import { AdvancePipeline } from '../components/AdvancePipeline';
import { IssueProofModal } from '../components/IssueProofModal';
import { ProductionFiles } from '../components/ProductionFiles';
import { ProofHistory } from '../components/ProofHistory';
import { XeroPreviewModal } from '../components/XeroPreviewModal';

const PROOF_STAGES = ['order', 'artwork', 'proof'];

export default function JobDetailPage() {
  const { orderId } = useParams();
  const [issueOpen, setIssueOpen] = useState(false);
  const [xeroOpen, setXeroOpen] = useState(false);

  const orderQuery = useQuery({
    queryKey: keys.order(orderId),
    queryFn: () => orderApi.get(orderId),
    // Poll while the server is rendering print files.
    refetchInterval: (query) => (query.state.data?.productionFiles?.status === 'generating' ? 2000 : false),
  });
  const proofsQuery = useQuery({
    queryKey: keys.proofs(orderId),
    queryFn: () => orderApi.proofs(orderId),
    refetchInterval: orderQuery.data?.productionFiles?.status === 'generating' ? 4000 : false,
  });

  if (orderQuery.isLoading) return <PageSpinner />;
  if (orderQuery.error) return <ErrorState error={orderQuery.error} onRetry={orderQuery.refetch} title="Could not load this job" />;

  const order = orderQuery.data;
  const { configuration: cfg, pricing, customer, productSnapshot: snap } = order;
  const design = order.artwork?.design;
  const paid = order.payment?.status === 'paid';

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: order.stage === 'completed' ? 'Archive' : 'Production', to: order.stage === 'completed' ? '/admin/archive' : '/admin/jobs' }, { label: order.orderNumber }]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{order.orderNumber}</span>
            <StageBadge stage={order.stage} />
            <FilesBadge status={order.productionFiles?.status ?? 'locked'} />
          </span>
        }
        description={`${snap.name} · ${number(cfg.quantity)} units · placed ${dateTime(order.createdAt)}${order.reorderOf ? ` · reorder of ${order.reorderOf.orderNumber}` : ''}`}
        actions={
          <>
            {paid && (
              <Button icon={Receipt} onClick={() => setXeroOpen(true)}>
                Xero data
              </Button>
            )}
            <Button variant="primary" icon={FilePlus2} onClick={() => setIssueOpen(true)} disabled={!PROOF_STAGES.includes(order.stage)}>
              Issue revised proof
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Panel>
            <PanelHeader title="Pipeline" description={`Current stage: ${STAGE_LABELS[order.stage]}`} />
            <div className="space-y-5 p-5">
              <PipelineTracker stage={order.stage} history={order.stageHistory} />
              <AdvancePipeline order={order} />
            </div>
          </Panel>

          <ProductionFiles order={order} />

          <Panel>
            <PanelHeader title="Proofs & approval log" description={`${proofsQuery.data?.length ?? 0} revision(s) · current v${order.currentProofVersion}`} />
            {proofsQuery.isLoading ? <PageSpinner /> : proofsQuery.error ? <ErrorState error={proofsQuery.error} /> : <ProofHistory proofs={proofsQuery.data} />}
          </Panel>

          <Panel>
            <PanelHeader title="Job log" />
            <ol className="divide-y divide-line">
              {[...order.stageHistory].reverse().map((entry, i) => (
                <li key={`${entry.at}-${i}`} className="flex items-start gap-3 px-5 py-3 text-sm">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className="font-medium">{STAGE_LABELS[entry.stage]}</span>
                      {entry.note && <span className="text-ink-2"> — {entry.note}</span>}
                    </p>
                    <p className="text-xs text-muted">{entry.byName ? `by ${entry.byName}` : 'System'}</p>
                  </div>
                  <span className="num shrink-0 text-xs text-muted">{dateTime(entry.at)}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel>
            <PanelHeader title="Artwork" description={order.artwork.source === 'designer' ? 'Built in the online designer' : 'Uploaded by the customer'} />
            <div className="p-5">
              {design?.elements ? (
                <div className="grid place-items-center rounded-md bg-sunken p-4">
                  <ArtworkPreview design={design} cornerRadiusMm={0} className="max-h-64 w-full" title={`${order.orderNumber} artwork`} />
                </div>
              ) : order.artwork.upload ? (
                <div className="rounded-md border border-line bg-white px-3 py-3 text-sm">
                  <p className="truncate font-medium">{order.artwork.upload.originalName}</p>
                  <p className="font-mono text-2xs text-muted uppercase">{order.artwork.upload.extension} file</p>
                </div>
              ) : (
                <p className="text-sm text-muted">No artwork attached.</p>
              )}
              <SpecList
                className="mt-4"
                items={[
                  ['Product', snap.name],
                  ['Family', snap.divisionName],
                  ['Size', dims(cfg)],
                  ['Orientation', cfg.orientation],
                  ['Material', cfg.materialLabel],
                  ['Quantity', number(cfg.quantity)],
                  snap.print && ['Print spec', `${snap.print.bleedMm} mm bleed · ${snap.print.dpi} dpi`],
                ]}
              />
            </div>
          </Panel>

          {order.variableData?.rowCount > 0 && (
            <Panel>
              <PanelHeader title="Variable data" description="CSV merge — one artwork file per row" />
              <div className="space-y-3 p-5 text-sm">
                <p>
                  <span className="num font-semibold">{number(order.variableData.rowCount)}</span> rows from{' '}
                  <span className="font-medium">{order.variableData.asset?.originalName ?? 'CSV'}</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {order.variableData.columns.map((c) => (
                    <Badge key={c} className="font-mono">{`{{${c}}}`}</Badge>
                  ))}
                </div>
              </div>
            </Panel>
          )}

          <Panel>
            <PanelHeader title="Customer" />
            <div className="space-y-1 p-5 text-sm">
              <p className="font-medium">{customer.name}</p>
              {customer.company && <p className="text-ink-2">{customer.company}</p>}
              <a href={`mailto:${customer.email}`} className="block py-2.5 text-ink-2 dense:py-1 hover:underline">
                {customer.email}
              </a>
              {customer.phone && <p className="text-ink-2">{customer.phone}</p>}
              <Link to={`/admin/jobs?customer=${customer._id}&view=all`} className="inline-block py-3 text-sm dense:mt-1 dense:py-2 dense:text-[13px] font-medium text-accent-ink hover:underline">
                All jobs for this customer
              </Link>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Payment" actions={<Badge tone={paid ? 'success' : 'warning'}>{paid ? 'Paid' : 'Unpaid'}</Badge>} />
            <div className="p-5">
              <SpecList
                items={[
                  ['Unit (excl. VAT)', money(pricing.unitNet, pricing.currency)],
                  pricing.discountPct > 0 && ['Volume discount', `${pricing.discountPct}%`],
                  pricing.setupFee > 0 && ['Setup', money(pricing.setupFee, pricing.currency)],
                  ['Subtotal', money(pricing.subtotalNet, pricing.currency)],
                  [`VAT ${Math.round(pricing.vatRate * 100)}%`, money(pricing.vat, pricing.currency)],
                  ['Total', <strong key="total" className="num">{money(pricing.total, pricing.currency)}</strong>],
                  paid && ['Provider', `${order.payment.provider} · ${order.payment.reference}`],
                  paid && ['Paid', date(order.payment.paidAt)],
                ]}
              />
            </div>
          </Panel>

          {order.customerNotes && (
            <Panel>
              <PanelHeader title="Customer notes" />
              <p className="flex items-start gap-2 p-5 text-sm text-ink-2">
                <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
                {order.customerNotes}
              </p>
            </Panel>
          )}
        </div>
      </div>

      <IssueProofModal open={issueOpen} onClose={() => setIssueOpen(false)} order={order} />
      {paid && <XeroPreviewModal open={xeroOpen} onClose={() => setXeroOpen(false)} orderId={order._id} />}
    </>
  );
}
