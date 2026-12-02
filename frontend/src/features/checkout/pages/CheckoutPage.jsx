import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Alert, Badge, Button, ErrorState, Panel, PanelHeader, Skeleton, useToast } from '@/components/ui';
import { money } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { catalogApi, orderApi } from '@/services';
import { Receipt } from '@/features/catalog/components/Receipt';
import { ArtworkThumb, OrderSpecs, OrderTotals, VariableDataNote } from '../components/CheckoutSummary';

const NEXT_STEPS = (isReorder) =>
  isReorder
    ? [
        ['Pay securely', 'A per-order payment — no subscription, no account fees.'],
        ['Approval carried over', 'Your previously approved artwork is reused exactly as printed before.'],
        ['Straight to production', 'Print files are generated immediately and the job joins the production queue.'],
      ]
    : [
        ['Pay securely', 'A per-order payment — no subscription, no account fees.'],
        ['Approve proof v1', 'We render your proof straight from your artwork. Request changes as often as you need.'],
        ['Production', 'Print files unlock only after you approve, then the job goes to press.'],
      ];

function CheckoutSkeleton() {
  return (
    <div className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_400px]" role="status" aria-label="Loading checkout">
      <Skeleton className="h-[520px]" />
      <Skeleton className="h-[420px]" />
    </div>
  );
}

export default function CheckoutPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const { data: order, isLoading, isError, error, refetch } = useQuery({ queryKey: keys.order(orderId), queryFn: () => orderApi.get(orderId) });
  const { data: payment } = useQuery({ queryKey: keys.paymentConfig, queryFn: catalogApi.paymentConfig, staleTime: Infinity });

  const pay = useMutation({
    mutationFn: () => orderApi.checkout(orderId),
    onSuccess: (result) => {
      if (result.provider === 'demo') navigate(result.url);
      else window.location.assign(result.url);
    },
    onError: (err) => toast.error('Checkout could not start', err.message),
  });

  if (isLoading) return <CheckoutSkeleton />;
  if (isError) {
    return (
      <div className="container-page py-16">
        <ErrorState error={error} onRetry={refetch} title={error.status === 404 ? 'Order not found' : undefined} />
      </div>
    );
  }
  if (order.payment?.status === 'paid') return <Navigate to={`/account/orders/${order._id}`} replace />;

  const isReorder = Boolean(order.reorderOf);
  const total = money(order.pricing.total, order.pricing.currency);

  return (
    <div className="container-page pt-6 pb-8 sm:pt-8">
      <div className="flex items-center justify-between gap-4 border-b border-ink pb-3 font-mono text-2xs tracking-[0.14em] text-muted uppercase">
        <Link to="/account/orders" className="-my-3.5 inline-flex items-center gap-1.5 py-3.5 hover:text-ink dense:my-0 dense:py-0">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Your orders
        </Link>
        <span className="num">
          <span className="text-ink">Checkout</span> — {order.orderNumber}
        </span>
      </div>
      <div className="mt-10 mb-10 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-display-2 font-semibold">
          Review and pay<span className="text-accent">.</span>
        </h1>
        {payment?.provider === 'demo' && <Badge tone="warning">Test payments enabled</Badge>}
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Panel className="overflow-hidden">
            <PanelHeader title={order.productSnapshot?.name} description={order.productSnapshot?.divisionName} />
            <div className="grid md:grid-cols-[1.1fr_1fr]">
              <ArtworkThumb order={order} className="min-h-64 border-b border-line md:border-r md:border-b-0" />
              <div className="px-5 py-3">
                <OrderSpecs order={order} />
              </div>
            </div>
            {order.variableData?.rowCount > 0 && (
              <div className="border-t border-line p-5">
                <VariableDataNote order={order} />
              </div>
            )}
            {order.customerNotes && (
              <div className="border-t border-line p-5">
                <p className="eyebrow mb-1.5">Notes for the studio</p>
                <p className="text-sm whitespace-pre-line text-ink-2">{order.customerNotes}</p>
              </div>
            )}
          </Panel>

          <section aria-labelledby="next-steps">
            <h2 id="next-steps" className="eyebrow mb-3">
              What happens next
            </h2>
            <ol className="grid gap-px border border-line bg-line sm:grid-cols-3">
              {NEXT_STEPS(isReorder).map(([title, text], i) => (
                <li key={title} className="bg-surface p-4">
                  <span className="num font-mono text-xs text-accent">0{i + 1}</span>
                  <p className="mt-1.5 text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-[13px] text-muted">{text}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24">
          <Receipt title={order.productSnapshot?.name} subtitle={order.orderNumber}>
            <OrderTotals order={order} />
            <Button variant="primary" size="lg" className="mt-5 w-full justify-center" icon={Lock} loading={pay.isPending} onClick={() => pay.mutate()}>
              Pay {total}
            </Button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              {payment?.provider === 'stripe' ? 'Secured by Stripe. Card details never touch our servers.' : 'Prices include VAT. No surprises at payment.'}
            </p>
          </Receipt>
          {payment?.provider === 'demo' && (
            <Alert tone="warning" className="mt-4" title="Test mode">
              This environment uses a test gateway — no real card is charged.
            </Alert>
          )}
        </aside>
      </div>
    </div>
  );
}
