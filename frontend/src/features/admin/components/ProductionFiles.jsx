import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, FileArchive, FileImage, FileText, Lock, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { FilesBadge } from '@/components/shared/Pipeline';
import { Alert, Button, Panel, PanelHeader, Spinner, useToast } from '@/components/ui';
import { bytes, dateTime } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';

const ICONS = { pdf: FileText, png: FileImage, 'variable-zip': FileArchive, source: FileText };

/** Production output for a job — downloadable only once the approval gate opens. */
export function ProductionFiles({ order }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [downloading, setDownloading] = useState(null);
  const { status, files = [], generatedAt, error, directory } = order.productionFiles ?? {};

  const regenerate = useMutation({
    mutationFn: () => adminApi.regenerate(order._id),
    onSuccess: () => {
      toast.info('Regenerating print files', 'This page updates when they are ready.');
      queryClient.invalidateQueries({ queryKey: keys.order(order._id) });
    },
    onError: (err) => toast.error('Could not regenerate', err.message),
  });

  const download = async (file) => {
    setDownloading(file._id);
    try {
      await adminApi.downloadJobFile(order._id, file);
    } catch (err) {
      toast.error('Download failed', err.message);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <Panel>
      <PanelHeader
        title="Production files"
        description={directory ? <span className="font-mono text-2xs break-all">{directory.split('/').pop()}</span> : 'Generated server-side from the approved proof'}
        actions={
          <>
            <FilesBadge status={status ?? 'locked'} />
            {(status === 'ready' || status === 'failed') && (
              <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => regenerate.mutate()} loading={regenerate.isPending}>
                Regenerate
              </Button>
            )}
          </>
        }
      />
      <div className="p-5">
        {status === 'locked' && (
          <div className="flex items-start gap-3 text-sm text-muted">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>Approval gate closed. Print-ready files unlock automatically once the customer approves a proof.</p>
          </div>
        )}
        {status === 'generating' && (
          <div className="flex items-center gap-3 text-sm text-ink-2">
            <Spinner className="h-4 w-4" />
            Rendering high-resolution PDF and PNG output…
          </div>
        )}
        {status === 'failed' && <Alert tone="danger" title="Generation failed">{error ?? 'Check the artwork, then regenerate.'}</Alert>}
        {status === 'ready' && (
          <>
            <ul className="divide-y divide-line rounded-md border border-line bg-white">
              {files.map((file) => {
                const Icon = ICONS[file.kind] ?? FileText;
                return (
                  <li key={file._id} className="flex items-center gap-3 px-3 py-2.5">
                    <Icon className="h-5 w-5 shrink-0 text-muted" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{file.label}</p>
                      <p className="truncate font-mono text-2xs text-muted">
                        {file.filename} · {bytes(file.size)}
                      </p>
                    </div>
                    <Button size="sm" icon={Download} onClick={() => download(file)} loading={downloading === file._id} aria-label={`Download ${file.filename}`}>
                      <span className="hidden sm:inline">Download</span>
                    </Button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-muted">Generated {dateTime(generatedAt)}</p>
          </>
        )}
      </div>
    </Panel>
  );
}
