import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FlaskConical, Lock } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Button, ErrorState, Panel, Skeleton, useToast } from '@/components/ui';
import { money } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { orderApi } from '@/services';

function TestCard() {
  return (
    <div className="relative aspect-[1.6] w-full max-w-sm overflow-hidden rounded-lg bg-ink p-5 text-paper shadow-pop">
      <div className="flex items-start justify-between">
        <span className="font-mono text-2xs tracking-[0.2em] text-paper/60 uppercase">Test card</span>
        <svg viewBox="0 0 40 24" className="h-6 w-10" aria-hidden>
          <circle cx="14" cy="12" r="10" fill="#e4572e" />
          <circle cx="26" cy="12" r="10" fill="#f4f1ea" fillOpacity="0.85" />
        </svg>
      </div>
      <div className="mt-6 h-7 w-10 rounded-sm bg-paper/20" aria-hidden />
      <p className="num mt-4 font-mono text-lg tracking-[0.18em]">4242 4242 4242 4242</p>
      <div className="mt-3 flex justify-between font-mono text-xs text-paper/70">
        <span>PRESSWORKS TEST</span>
        <span>12 / 34 · CVC 123</span>
      </div>
    </div>
  );
}

/**
 * The demo gateway: a clearly labelled stand-in for Stripe Checkout so the full
 * flow can be reviewed without real keys. The server only accepts it when
 * PAYMENT_PROVIDER=demo.
 */
export default function DemoPaymentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: order, isLoading, isError, error, refetch } = useQuery({ queryKey: keys.order(orderId), queryFn: () => orderApi.get(orderId) });

  const pay = useMutation({
    mutationFn: () => orderApi.payDemo(orderId),
    onSuccess: (paid) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: keys.order(orderId) });
      queryClient.invalidateQueries({ queryKey: keys.dashboard });
      toast.success('Payment received', `${paid.orderNumber} is confirmed.`);
      navigate(`/account/orders/${orderId}?paid=1`, { replace: true });
    },
    onError: (err) => toast.error('Payment failed', err.message),
  });

  if (isLoading) {
    return (
      <div className="container-page max-w-lg py-16" role="status" aria-label="Loading payment">
        <Skeleton className="h-[460px]" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="container-page py-16">
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );
  }
  if (order.payment?.status === 'paid') return <Navigate to={`/account/orders/${orderId}`} replace />;

  const total = money(order.pricing.total, order.pricing.currency);

  return (
    <div className="container-page max-w-lg py-10 sm:py-16">
      <div className="mb-4 flex items-center gap-2 rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-[13px] text-warning">
        <FlaskConical className="h-4 w-4 shrink-0" aria-hidden />
        <span>
          <strong>Test payment</strong> — no card is charged.
        </span>
      </div>
      <Panel className="overflow-hidden">
        <div className="border-b border-line px-6 py-5">
          <p className="eyebrow">Pressworks · test gateway</p>
          <p className="num mt-2 font-display text-3xl font-semibold">{total}</p>
          <p className="mt-1 text-[13px] text-muted">
            <span className="font-mono">{order.orderNumber}</span> · {order.productSnapshot?.name} · VAT included
          </p>
        </div>
        <div className="space-y-6 px-6 py-6">
          <div className="flex justify-center">
            <TestCard />
          </div>
          <Button variant="primary" size="lg" className="w-full justify-center" icon={Lock} loading={pay.isPending} onClick={() => pay.mutate()}>
            Pay {total}
          </Button>
          <p className="text-center text-[13px]">
            <Link to={`/checkout/${orderId}`} className="font-medium text-muted hover:text-ink">
              Cancel and return to checkout
            </Link>
          </p>
        </div>
      </Panel>
    </div>
  );
}
