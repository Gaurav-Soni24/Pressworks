import { Download, MessageSquareWarning, ShieldCheck } from 'lucide-react';
import { ProofStatusBadge } from '@/components/shared/Pipeline';
import { Button, EmptyState, useToast } from '@/components/ui';
import { proofPreviewUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { dateTime } from '@/lib/format';
import { orderApi } from '@/services';

const SOURCE_LABELS = { designer: 'Online designer', upload: 'Customer upload', admin: 'Studio revision', reorder: 'Reorder (pre-approved)' };

/** Every proof revision with its approval log: who approved which version, when, and from where. */
export function ProofHistory({ proofs }) {
  const toast = useToast();
  if (!proofs.length) return <EmptyState title="No proofs yet" description="Proof v1 is issued automatically when the order is paid." />;

  return (
    <ol className="divide-y divide-line">
      {proofs.map((proof) => (
        <li key={proof._id} className={cn('flex flex-col gap-4 p-5 sm:flex-row', proof.status === 'superseded' && 'opacity-70')}>
          <div className="w-full shrink-0 sm:w-40">
            {proof.previewKey ? (
              <a href={proofPreviewUrl(proof._id)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-line bg-sunken">
                <img src={proofPreviewUrl(proof._id)} alt={`Proof v${proof.version}`} className="h-auto w-full" loading="lazy" />
              </a>
            ) : (
              <div className="grid aspect-4/3 place-items-center rounded-md border border-dashed border-line-strong bg-white px-3 text-center text-xs text-muted">
                {proof.upload ? `${proof.upload.extension?.toUpperCase()} artwork — no raster preview` : 'No preview'}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-semibold">v{proof.version}</span>
              <ProofStatusBadge status={proof.status} />
              <span className="text-xs text-muted">
                {SOURCE_LABELS[proof.source] ?? proof.source} · {dateTime(proof.createdAt)}
                {proof.createdBy ? ` · by ${proof.createdBy.name}` : ''}
              </span>
            </div>
            {proof.note && <p className="text-[13px] text-ink-2">{proof.note}</p>}
            {proof.status === 'approved' && (
              <div className="flex items-start gap-2 rounded-md bg-success-soft px-3 py-2 text-[13px] text-success">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <p>
                  Approved by <strong>{proof.approvedBy?.name ?? 'customer'}</strong> on {dateTime(proof.approvedAt)}
                  {proof.approvedFromIp && <span className="font-mono text-2xs"> · IP {proof.approvedFromIp}</span>}
                </p>
              </div>
            )}
            {proof.changeRequest?.message && (
              <div className="flex items-start gap-2 rounded-md border border-warning/25 bg-warning-soft px-3 py-2 text-[13px]">
                <MessageSquareWarning className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                <div>
                  <p className="font-medium text-warning">Change requested · {dateTime(proof.changeRequest.at)}</p>
                  <p className="mt-0.5 text-ink-2">“{proof.changeRequest.message}”</p>
                </div>
              </div>
            )}
            {proof.upload && (
              <Button
                size="xs"
                variant="ghost"
                icon={Download}
                onClick={() => orderApi.proofFile(proof._id, proof.version).catch((err) => toast.error('Download failed', err.message))}
              >
                {proof.upload.originalName}
              </Button>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
