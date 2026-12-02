import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, FileText, MessageSquareText, PenLine, ShieldCheck, Upload } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { ProofStatusBadge } from '@/components/shared/Pipeline';
import { Alert, Button, ConfirmDialog, EmptyState, Field, Modal, Panel, PanelHeader, Textarea, useToast } from '@/components/ui';
import { proofPreviewUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { bytes, dateTime } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { assetApi, orderApi } from '@/services';

const SOURCE_LABELS = { designer: 'From your design', upload: 'Your uploaded file', admin: 'Issued by our studio', reorder: 'Reorder of approved artwork' };

const changeSchema = z.object({ message: z.string().trim().min(5, 'Tell us what to change (at least 5 characters)').max(1000) });

function useInvalidateOrder(orderId) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: keys.order(orderId) });
    queryClient.invalidateQueries({ queryKey: keys.proofs(orderId) });
    queryClient.invalidateQueries({ queryKey: keys.dashboard });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  };
}

function ProofCanvas({ proof }) {
  const [failed, setFailed] = useState(false);
  if (proof.previewKey && !failed) {
    return (
      <div className="grid min-h-72 place-items-center bg-sunken p-4 sm:p-8 [background-image:radial-gradient(rgb(22_24_26/0.07)_1px,transparent_1px)] [background-size:14px_14px]">
        <img
          src={proofPreviewUrl(proof._id)}
          alt={`Proof version ${proof.version}`}
          onError={() => setFailed(true)}
          className="max-h-[60vh] w-auto max-w-full shadow-pop"
        />
      </div>
    );
  }
  return (
    <div className="flex min-h-56 flex-col items-center justify-center gap-3 bg-sunken p-8 text-center">
      <FileText className="h-8 w-8 text-muted" aria-hidden />
      <div>
        <p className="font-medium">{proof.upload?.originalName ?? `Proof v${proof.version}`}</p>
        <p className="text-[13px] text-muted">
          {proof.upload?.extension?.toUpperCase()} artwork — open the file to review it at full fidelity.
        </p>
      </div>
      <Button size="sm" icon={Download} onClick={() => orderApi.proofFile(proof._id, proof.version)}>
        Download proof v{proof.version}
      </Button>
    </div>
  );
}

function ApprovalLog({ proofs }) {
  const entries = proofs
    .flatMap((p) => [
      { at: p.createdAt, key: `${p._id}-c`, text: `v${p.version} issued`, detail: SOURCE_LABELS[p.source], icon: FileText },
      p.changeRequest?.at && { at: p.changeRequest.at, key: `${p._id}-r`, text: `Changes requested on v${p.version}`, detail: `“${p.changeRequest.message}”`, icon: MessageSquareText },
      p.approvedAt && { at: p.approvedAt, key: `${p._id}-a`, text: `v${p.version} approved${p.approvedBy?.name ? ` by ${p.approvedBy.name}` : ''}`, detail: 'Print files unlocked', icon: ShieldCheck, success: true },
    ])
    .filter(Boolean)
    .sort((a, b) => new Date(b.at) - new Date(a.at));

  return (
    <ol className="space-y-3">
      {entries.map((e) => (
        <li key={e.key} className="flex gap-3">
          <e.icon className={cn('mt-0.5 h-4 w-4 shrink-0', e.success ? 'text-success' : 'text-muted')} aria-hidden />
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-ink">{e.text}</p>
            <p className="text-xs break-words text-muted">{e.detail}</p>
            <p className="num text-2xs text-faint">{dateTime(e.at)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function UploadRevisionModal({ open, onClose, orderId, onDone }) {
  const toast = useToast();
  const [progress, setProgress] = useState(0);
  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const mutation = useMutation({
    mutationFn: async () => {
      const asset = await assetApi.upload(file, 'artwork', setProgress);
      return orderApi.revise(orderId, { uploadId: asset._id, ...(note.trim() && { note: note.trim() }) });
    },
    onSuccess: (proof) => {
      toast.success(`Proof v${proof.version} issued`, 'Review it below and approve when it looks right.');
      setFile(null);
      setNote('');
      onDone();
      onClose();
    },
    onError: (err) => {
      setProgress(0);
      toast.error('Upload failed', err.message);
    },
  });

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      title="Upload revised artwork"
      description="PDF, SVG, AI or PNG. A new proof version is generated from your file."
      footer={
        <>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!file} loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Issue new proof
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FileDropzone accept=".pdf,.svg,.ai,.png" onFile={setFile} progress={progress} title={file ? file.name : 'Drop your artwork here'} hint={file ? bytes(file.size) : 'PDF, SVG, AI or PNG'} />
        <Field label="Note for the studio" hint="Optional">
          {(props) => <Textarea {...props} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />}
        </Field>
      </div>
    </Modal>
  );
}

/**
 * The proofing workspace: versioned previews, the approval gate, change
 * requests and revisions. Only the newest pending version can be decided.
 */
export function ProofWorkspace({ order, proofs }) {
  const toast = useToast();
  const invalidate = useInvalidateOrder(order._id);
  const [selectedId, setSelectedId] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [changesOpen, setChangesOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  const latest = proofs[0];
  const selected = proofs.find((p) => p._id === selectedId) ?? latest;
  const canDecide = selected && selected._id === latest?._id && latest.status === 'pending';
  const needsRevision = order.stage === 'artwork' && latest?.status === 'changes_requested';

  const form = useForm({ resolver: zodResolver(changeSchema), defaultValues: { message: '' } });

  const approve = useMutation({
    mutationFn: () => orderApi.approveProof(latest._id),
    onSuccess: () => {
      toast.success(`Proof v${latest.version} approved`, 'Print files are being generated for production.');
      setConfirmOpen(false);
      invalidate();
    },
    onError: (err) => toast.error('Approval failed', err.message),
  });

  const requestChanges = useMutation({
    mutationFn: ({ message }) => orderApi.requestChanges(latest._id, message),
    onSuccess: () => {
      toast.success('Change request sent', 'Revise your artwork to issue the next proof version.');
      setChangesOpen(false);
      form.reset();
      invalidate();
    },
    onError: (err) => toast.error('Could not send request', err.message),
  });

  if (!proofs.length) {
    return (
      <Panel>
        <PanelHeader title="Proof" />
        <EmptyState
          icon={FileText}
          title={order.payment?.status === 'paid' ? 'Your proof is being prepared' : 'Proof issued after payment'}
          description={
            order.payment?.status === 'paid'
              ? 'We render proof v1 from your artwork automatically. Refresh in a moment.'
              : 'Complete checkout and proof v1 is generated straight from your artwork for you to approve.'
          }
        />
      </Panel>
    );
  }

  return (
    <Panel className="overflow-hidden">
      <PanelHeader
        title={`Proof v${selected.version}`}
        description={SOURCE_LABELS[selected.source]}
        actions={<ProofStatusBadge status={selected.status} />}
      />

      {proofs.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto border-b border-line px-5 py-2.5" role="tablist" aria-label="Proof versions">
          {proofs.map((p) => (
            <button
              key={p._id}
              type="button"
              role="tab"
              aria-selected={p._id === selected._id}
              onClick={() => setSelectedId(p._id)}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                p._id === selected._id ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-white text-ink-2 hover:border-ink/40',
              )}
            >
              <span className="font-mono">v{p.version}</span>
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  { pending: 'bg-accent', approved: 'bg-success', changes_requested: 'bg-warning', superseded: 'bg-faint' }[p.status],
                )}
                aria-hidden
              />
            </button>
          ))}
        </div>
      )}

      <ProofCanvas proof={selected} />

      <div className="grid gap-6 p-5 md:grid-cols-[1fr_240px]">
        <div className="space-y-4">
          {selected.note && (
            <Alert tone="info" icon={MessageSquareText} title="Note from the studio">
              {selected.note}
            </Alert>
          )}
          {selected.changeRequest?.message && (
            <Alert tone="warning" icon={MessageSquareText} title="Your change request">
              {selected.changeRequest.message}
            </Alert>
          )}

          {canDecide && (
            <div className="space-y-3">
              <p className="text-sm text-ink-2">
                Check spelling, numbers and positioning carefully. <strong className="text-ink">What you approve is exactly what we print.</strong>
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button variant="primary" icon={CheckCircle2} onClick={() => setConfirmOpen(true)}>
                  Approve proof v{latest.version}
                </Button>
                <Button icon={MessageSquareText} onClick={() => setChangesOpen(true)}>
                  Request changes
                </Button>
              </div>
            </div>
          )}

          {selected.status === 'approved' && (
            <Alert tone="success" icon={ShieldCheck} title={`Approved${selected.approvedBy?.name ? ` by ${selected.approvedBy.name}` : ''}`}>
              {dateTime(selected.approvedAt)} — this exact version is what goes to print.
            </Alert>
          )}

          {selected._id !== latest._id && (
            <p className="text-[13px] text-muted">
              You are viewing an older version.{' '}
              <button type="button" className="font-medium text-ink underline underline-offset-2" onClick={() => setSelectedId(latest._id)}>
                Jump to v{latest.version}
              </button>
            </p>
          )}

          {needsRevision && (
            <div className="rounded-md border border-line bg-white p-4">
              <p className="text-sm font-semibold">Ready to revise?</p>
              <p className="mt-1 text-[13px] text-muted">Your changes become proof v{latest.version + 1}. Nothing is printed until you approve it.</p>
              <div className="mt-3">
                {order.artwork?.source === 'designer' ? (
                  <Button as={Link} to={`/account/orders/${order._id}/revise`} variant="primary" icon={PenLine}>
                    Edit artwork
                  </Button>
                ) : (
                  <Button variant="primary" icon={Upload} onClick={() => setUploadOpen(true)}>
                    Upload revised file
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="md:border-l md:border-line md:pl-5">
          <p className="eyebrow mb-3">Approval log</p>
          <ApprovalLog proofs={proofs} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => approve.mutate()}
        loading={approve.isPending}
        title={`Approve proof v${latest.version}?`}
        confirmLabel="Approve for print"
      >
        <p className="text-sm text-ink-2">
          What you approve is exactly what we print. Production print files unlock after approval and the job moves to the production queue. This
          can’t be undone.
        </p>
      </ConfirmDialog>

      <Modal
        open={changesOpen}
        onClose={() => !requestChanges.isPending && setChangesOpen(false)}
        title={`Request changes to v${latest.version}`}
        description="Be specific — our studio and your next revision will work from this."
        footer={
          <>
            <Button onClick={() => setChangesOpen(false)} disabled={requestChanges.isPending}>
              Cancel
            </Button>
            <Button variant="primary" loading={requestChanges.isPending} onClick={form.handleSubmit((values) => requestChanges.mutate(values))}>
              Send request
            </Button>
          </>
        }
      >
        <form onSubmit={form.handleSubmit((values) => requestChanges.mutate(values))}>
          <Field label="What should change?" error={form.formState.errors.message?.message} required>
            {(props) => <Textarea {...props} {...form.register('message')} rows={5} placeholder="e.g. Make the event name larger and change the year to 2027." />}
          </Field>
        </form>
      </Modal>

      <UploadRevisionModal open={uploadOpen} onClose={() => setUploadOpen(false)} orderId={order._id} onDone={invalidate} />
    </Panel>
  );
}
