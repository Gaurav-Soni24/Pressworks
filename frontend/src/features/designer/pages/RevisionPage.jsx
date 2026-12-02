import { layoutText } from '@pressworks/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { sampleRow } from '@/components/shared/Artwork';
import { Alert, Button, ErrorState, Field, Modal, PageSpinner, Textarea, useToast } from '@/components/ui';
import { keys } from '@/lib/queryClient';
import { measureText } from '@/lib/textMeasure';
import { catalogApi, orderApi } from '@/services';
import { DesignerShell } from '../components/DesignerShell';

/**
 * After requesting changes on a proof, the customer edits their artwork here.
 * Submitting creates the next proof version (v2, v3...) for approval.
 */
export default function RevisionPage() {
  const { orderId } = useParams();
  const orderQuery = useQuery({ queryKey: keys.order(orderId), queryFn: () => orderApi.get(orderId) });
  const slug = orderQuery.data?.productSnapshot?.slug;
  const productQuery = useQuery({ queryKey: keys.product(slug), queryFn: () => catalogApi.product(slug), enabled: Boolean(slug) });

  if (orderQuery.isLoading || (slug && productQuery.isLoading)) return <PageSpinner />;
  const error = orderQuery.error ?? productQuery.error;
  if (error) return <ErrorState error={error} onRetry={() => (orderQuery.error ? orderQuery.refetch() : productQuery.refetch())} />;

  const order = orderQuery.data;
  const canRevise = order.stage === 'artwork' && order.artwork.source === 'designer' && order.artwork.design;
  if (!canRevise) {
    return (
      <div className="grid min-h-dvh place-items-center px-6">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold">This order isn't open for revisions</h1>
          <p className="mt-2 text-sm text-muted">
            Revisions are available after you request changes on a proof of artwork made in the designer.
          </p>
          <Button as={Link} to={`/account/orders/${orderId}`} variant="dark" className="mt-6">
            Back to order
          </Button>
        </div>
      </div>
    );
  }
  return <RevisionWorkspace order={order} product={productQuery.data.product} templates={productQuery.data.templates} />;
}

function RevisionWorkspace({ order, product, templates }) {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { design } = order.artwork;
  // The order's print spec was snapshotted at checkout; it wins over any later catalogue edits.
  const print = { ...product.print, ...order.productSnapshot.print };

  const submit = async () => {
    setSubmitting(true);
    try {
      const proof = await orderApi.revise(order._id, { design: pending, note: note.trim() || undefined });
      queryClient.invalidateQueries({ queryKey: keys.order(order._id) });
      queryClient.invalidateQueries({ queryKey: keys.proofs(order._id) });
      toast.success(`Proof v${proof.version} issued`, 'Review and approve it to send the job to production.');
      navigate(`/account/orders/${order._id}`);
    } catch (err) {
      toast.error('Could not submit the revision', err.errors?.[0]?.message ?? err.message);
      setSubmitting(false);
    }
  };

  return (
    <>
      <DesignerShell
        product={{ ...product, print }}
        initialDesign={{ widthMm: order.configuration.widthMm, heightMm: order.configuration.heightMm, background: design.background, elements: design.elements }}
        templates={templates}
        title={`Revise ${order.orderNumber}`}
        subtitle={`Proof v${order.currentProofVersion} · changes requested`}
        backTo={`/account/orders/${order._id}`}
        canUpload
        specs={[
          ['Size', `${order.configuration.widthMm} × ${order.configuration.heightMm} mm`],
          ['Material', order.configuration.materialLabel],
          ['Quantity', order.configuration.quantity],
        ]}
        renderActions={({ design: current }) => (
          <Button
            variant="primary"
            size="sm"
            icon={Send}
            onClick={() => {
              const overflow = current.elements.some((el) => el.type === 'text' && layoutText(el, measureText, sampleRow(current.elements)).overflow);
              if (overflow) return toast.error('Some text does not fit', 'Fix the red-outlined text boxes first.');
              setPending(current);
            }}
          >
            Submit revision
          </Button>
        )}
      />
      <Modal
        open={Boolean(pending)}
        onClose={() => !submitting && setPending(null)}
        title={`Submit as proof v${order.currentProofVersion + 1}`}
        description="We'll render a new proof from this exact artwork. You'll approve it before anything is printed."
        footer={
          <>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={submitting}>
              Keep editing
            </Button>
            <Button variant="primary" onClick={submit} loading={submitting}>
              Submit revision
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Alert tone="info" title="Price and quantity stay the same">
            Revisions change the artwork only. To change size or quantity, place a new order.
          </Alert>
          <Field label="Note for the studio" hint="Optional — e.g. what you changed.">
            {(props) => <Textarea {...props} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Field>
        </div>
      </Modal>
    </>
  );
}
