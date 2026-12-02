import { FileSpreadsheet, FileText } from 'lucide-react';
import { ArtworkPreview } from '@/components/shared/Artwork';
import { PriceSummary } from '@/components/shared/PriceSummary';
import { SpecList } from '@/components/ui';
import { dims, number } from '@/lib/format';
import { priceFromOrder } from '@/features/account/lib';

export function ArtworkThumb({ order, className }) {
  const design = order.artwork?.design;
  return (
    <div className={`grid place-items-center bg-sunken p-6 ${className ?? ''}`}>
      {design?.elements ? (
        <ArtworkPreview design={design} className="max-h-72 w-full" title={`${order.productSnapshot?.name} artwork`} />
      ) : (
        <div className="py-8 text-center">
          <FileText className="mx-auto h-8 w-8 text-muted" aria-hidden />
          <p className="mt-2 text-sm font-medium">{order.artwork?.upload?.originalName ?? 'Uploaded artwork'}</p>
          <p className="text-xs text-muted">{order.artwork?.upload?.extension?.toUpperCase()} file</p>
        </div>
      )}
    </div>
  );
}

export function OrderSpecs({ order }) {
  const cfg = order.configuration;
  return (
    <SpecList
      items={[
        ['Order', <span key="o" className="font-mono">{order.orderNumber}</span>],
        ['Product', order.productSnapshot?.name],
        ['Size', dims(cfg)],
        ['Material', cfg.materialLabel],
        ['Quantity', <span key="q" className="num">{number(cfg.quantity)}</span>],
        order.reorderOf?.orderNumber && ['Reorder of', <span key="r" className="font-mono">{order.reorderOf.orderNumber}</span>],
      ]}
    />
  );
}

export function VariableDataNote({ order }) {
  if (!order.variableData?.rowCount) return null;
  return (
    <div className="flex items-start gap-3 rounded-md border border-line bg-white px-4 py-3">
      <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
      <p className="text-[13px] text-ink-2">
        <strong className="text-ink">{number(order.variableData.rowCount)} rows</strong> from {order.variableData.asset?.originalName ?? 'your CSV'} — one
        artwork per row using {order.variableData.columns?.map((c) => `{{${c}}}`).join(', ')}.
      </p>
    </div>
  );
}

export function OrderTotals({ order }) {
  return <PriceSummary price={priceFromOrder(order)} />;
}
