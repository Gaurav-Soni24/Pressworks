import { calculatePrice } from '@pressworks/shared';
import { Check, Download, FileSpreadsheet, X } from 'lucide-react';
import { useState } from 'react';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { PriceSummary } from '@/components/shared/PriceSummary';
import { Alert, Badge, Button, Modal } from '@/components/ui';
import { number } from '@/lib/format';
import { assetApi } from '@/services';

function downloadTemplate(variables) {
  const blob = new Blob([`${variables.join(',')}\n`], { type: 'text/csv' });
  const href = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href, download: 'variable-data-template.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/**
 * Variable-data step: the customer attaches the CSV that fills each
 * {{placeholder}}. Columns and row count are checked here for fast feedback
 * and again on the server, where one artwork file per row is generated.
 */
export function VariableDataModal({ open, onClose, variables, product, configuration, onConfirm, submitting }) {
  const [csv, setCsv] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  const upload = async (file) => {
    setError(null);
    setCsv(null);
    try {
      setCsv(await assetApi.upload(file, 'csv', setProgress));
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(0);
    }
  };

  const columns = csv?.csv?.columns ?? [];
  const missing = variables.filter((v) => !columns.includes(v));
  const rows = csv?.csv?.rowCount ?? 0;
  const belowMin = csv && rows < product.quantity.min;
  const aboveMax = csv && rows > product.quantity.max;
  const ready = csv && !missing.length && !belowMin && !aboveMax;
  const price = csv ? calculatePrice(product, { ...configuration, quantity: rows }) : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Attach your variable data"
      description="Each CSV row becomes one printed piece — names and numbers are fitted to their placeholders automatically."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Back to design
          </Button>
          <Button variant="primary" disabled={!ready} loading={submitting} onClick={() => onConfirm(csv)}>
            Continue to checkout
          </Button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
        <div className="space-y-4">
          <div>
            <p className="text-[13px] font-medium text-ink-2">Your design needs these columns</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {variables.map((v) => {
                const ok = columns.includes(v);
                return (
                  <Badge key={v} tone={!csv ? 'neutral' : ok ? 'success' : 'danger'} className="font-mono">
                    {csv && (ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />)}
                    {v}
                  </Badge>
                );
              })}
            </div>
            <Button variant="link" size="sm" icon={Download} className="mt-2" onClick={() => downloadTemplate(variables)}>
              Download a CSV template with these columns
            </Button>
          </div>

          <FileDropzone accept=".csv,text/csv" onFile={upload} progress={progress} title="Drop your CSV here" hint="First row must be the column names · up to 2,000 rows" />

          {error && <Alert tone="danger" title="That file didn't work">{error}</Alert>}
          {csv && (
            <div className="flex items-start gap-3 rounded-md border border-line bg-white px-4 py-3">
              <FileSpreadsheet className="mt-0.5 h-5 w-5 text-success" aria-hidden />
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium">{csv.originalName}</p>
                <p className="num text-muted">
                  {number(rows)} rows · columns: {columns.join(', ')}
                </p>
              </div>
            </div>
          )}
          {csv && missing.length > 0 && <Alert tone="danger" title="Missing columns">Add {missing.map((m) => `“${m}”`).join(', ')} to the header row and upload again.</Alert>}
          {belowMin && <Alert tone="warning" title="Not enough rows">This product has a minimum of {product.quantity.min} pieces per order.</Alert>}
          {aboveMax && <Alert tone="warning" title="Too many rows">The maximum is {number(product.quantity.max)} pieces per order — split it into two orders.</Alert>}
        </div>

        <div className="rounded-lg border border-line bg-sunken/50 p-4">
          {price ? (
            <PriceSummary price={price} compact />
          ) : (
            <p className="text-sm text-muted">Quantity is set by your CSV — the price updates as soon as it's attached.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
