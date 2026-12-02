import { ADMIN_TRANSITIONS, STAGE_DESCRIPTIONS, STAGE_LABELS } from '@pressworks/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CornerUpLeft } from 'lucide-react';
import { useState } from 'react';
import { Button, ConfirmDialog, Field, Textarea, useToast } from '@/components/ui';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';

const BACKWARD = new Set(['artwork']);

/**
 * Only the transitions the server allows from the current stage are offered.
 * Business guards (e.g. production requires an approved proof) are enforced
 * by the API; its message is shown if a move is refused.
 */
export function AdvancePipeline({ order }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState(null);
  const [note, setNote] = useState('');
  const options = ADMIN_TRANSITIONS[order.stage] ?? [];

  const advance = useMutation({
    mutationFn: () => adminApi.advance(order._id, { to: target, note: note.trim() || undefined }),
    onSuccess: () => {
      toast.success(`Moved to ${STAGE_LABELS[target]}`, 'The customer has been notified by email.');
      queryClient.invalidateQueries({ queryKey: keys.order(order._id) });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      setTarget(null);
      setNote('');
    },
    onError: (err) => {
      toast.error('Stage not changed', err.message);
      setTarget(null);
    },
  });

  if (!options.length) {
    return (
      <p className="text-[13px] text-muted">
        {order.stage === 'quote'
          ? 'Waiting for the customer to pay. Payment moves the job to Order automatically.'
          : order.stage === 'artwork'
            ? 'Waiting for revised artwork. Issue a revised proof or wait for the customer to submit one.'
            : 'This job is complete and archived.'}
      </p>
    );
  }

  const productionBlocked = (to) => to === 'production' && order.productionFiles?.status !== 'ready';

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {options.map((to) => (
          <Button
            key={to}
            variant={BACKWARD.has(to) ? 'secondary' : 'dark'}
            icon={BACKWARD.has(to) ? CornerUpLeft : undefined}
            iconRight={BACKWARD.has(to) ? undefined : ArrowRight}
            onClick={() => setTarget(to)}
            title={productionBlocked(to) ? 'Print files must be ready first' : undefined}
          >
            {BACKWARD.has(to) ? `Back to ${STAGE_LABELS[to]}` : `Move to ${STAGE_LABELS[to]}`}
          </Button>
        ))}
      </div>
      {options.some(productionBlocked) && (
        <p className="mt-2 text-xs text-muted">Production unlocks once the customer approves a proof and print files are generated.</p>
      )}

      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        onConfirm={() => advance.mutate()}
        loading={advance.isPending}
        title={target ? `Move ${order.orderNumber} to ${STAGE_LABELS[target]}?` : ''}
        description={target ? STAGE_DESCRIPTIONS[target] : ''}
        confirmLabel="Update stage"
      >
        <Field label="Note for the job log" hint="Optional — e.g. press, operator or courier reference.">
          {(p) => <Textarea {...p} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />}
        </Field>
      </ConfirmDialog>
    </>
  );
}
