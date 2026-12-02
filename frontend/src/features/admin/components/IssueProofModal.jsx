import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileCheck2 } from 'lucide-react';
import { useState } from 'react';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { Button, Field, Modal, Textarea, useToast } from '@/components/ui';
import { bytes } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { adminApi, assetApi } from '@/services';

/** Studio uploads corrected artwork (PDF, SVG, AI or PNG); it becomes the next proof version. */
export function IssueProofModal({ open, onClose, order }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState(0);

  const reset = () => {
    setFile(null);
    setNote('');
    setProgress(0);
  };

  const issue = useMutation({
    mutationFn: async () => {
      const asset = await assetApi.upload(file, 'proof', setProgress);
      return adminApi.issueProof(order._id, { uploadId: asset._id, note: note.trim() || undefined });
    },
    onSuccess: (proof) => {
      toast.success(`Proof v${proof.version} sent`, 'The customer has been emailed to review it.');
      queryClient.invalidateQueries({ queryKey: keys.order(order._id) });
      queryClient.invalidateQueries({ queryKey: keys.proofs(order._id) });
      queryClient.invalidateQueries({ queryKey: ['admin', 'jobs'] });
      reset();
      onClose();
    },
    onError: (err) => toast.error('Proof not issued', err.message),
  });

  return (
    <Modal
      open={open}
      onClose={() => {
        if (issue.isPending) return;
        reset();
        onClose();
      }}
      title="Issue revised proof"
      description={`Becomes proof v${(order.currentProofVersion ?? 0) + 1} for ${order.orderNumber}. Earlier pending versions are superseded.`}
      footer={
        <>
          <Button onClick={onClose} disabled={issue.isPending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => issue.mutate()} disabled={!file} loading={issue.isPending}>
            Send to customer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {file ? (
          <div className="flex items-center gap-3 rounded-md border border-line bg-white px-3 py-2.5">
            <FileCheck2 className="h-5 w-5 text-success" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted">{bytes(file.size)}</p>
            </div>
            <Button size="xs" variant="ghost" onClick={() => setFile(null)} disabled={issue.isPending}>
              Replace
            </Button>
          </div>
        ) : (
          <FileDropzone accept=".pdf,.svg,.ai,.png" onFile={setFile} title="Drop revised artwork" hint="PDF, SVG, AI or PNG · up to 25 MB" progress={progress} />
        )}
        <Field label="Message to the customer" hint="Explain what changed in this revision.">
          {(p) => <Textarea {...p} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />}
        </Field>
      </div>
    </Modal>
  );
}
