import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Button, Panel, Spinner } from '@/components/ui';
import { money } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { orderApi } from '@/services';

/**
 * Stripe return URL. The session id in the URL is only a hint — the API
 * re-checks the session with Stripe before marking the order paid.
 */
export default function CheckoutSuccessPage() {
  const { orderId } = useParams();
  const [params] = useSearchParams();
  const sessionId = params.get('session_id');
  const queryClient = useQueryClient();
  const started = useRef(false);

  const confirm = useMutation({
    mutationFn: () => orderApi.confirmStripe(orderId, sessionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.order(orderId) });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: keys.dashboard });
    },
  });

  useEffect(() => {
    // Guard against StrictMode's double effect so we confirm once.
    if (started.current || !sessionId) return;
    started.current = true;
    confirm.mutate();
  }, [sessionId, confirm]);

  const failed = !sessionId || confirm.isError;

  return (
    <div className="container-page max-w-lg py-16 sm:py-24">
      <Panel className="px-6 py-10 text-center">
        {failed ? (
          <>
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-lg bg-danger-soft text-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden />
            </div>
            <h1 className="mt-5 text-2xl font-semibold">We couldn’t confirm your payment</h1>
            <p className="mt-2 text-sm text-muted">
              {confirm.error?.message ?? 'The payment session is missing.'} If you were charged, the confirmation will arrive shortly — nothing is lost.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
              {sessionId && (
                <Button onClick={() => confirm.mutate()} loading={confirm.isPending}>
                  Try again
                </Button>
              )}
              <Button as={Link} to={`/account/orders/${orderId}`} variant="dark">
                View order
              </Button>
            </div>
          </>
        ) : confirm.isSuccess ? (
          <>
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-lg bg-success-soft text-success">
              <CheckCircle2 className="h-5 w-5" aria-hidden />
            </div>
            <h1 className="mt-5 text-2xl font-semibold">Payment confirmed</h1>
            <p className="mt-2 text-sm text-muted">
              <span className="font-mono">{confirm.data.orderNumber}</span> · {money(confirm.data.pricing?.total, confirm.data.pricing?.currency)} paid.
              Your proof is ready to review.
            </p>
            <Button as={Link} to={`/account/orders/${orderId}?paid=1`} variant="primary" className="mt-6">
              Review your proof
            </Button>
          </>
        ) : (
          <div role="status" className="flex flex-col items-center">
            <Spinner className="h-6 w-6 text-muted" />
            <h1 className="mt-5 text-xl font-semibold">Confirming your payment…</h1>
            <p className="mt-2 text-sm text-muted">Checking with Stripe. This takes a moment.</p>
          </div>
        )}
      </Panel>
    </div>
  );
}
