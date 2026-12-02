import { useQuery } from '@tanstack/react-query';
import { ErrorState, Modal, SkeletonRows, SpecList, Table, TD, TH, THead, TR } from '@/components/ui';
import { adminApi } from '@/services';

/** Shows the exact Xero invoice payload this order maps to (the future live-sync body). */
export function XeroPreviewModal({ open, onClose, orderId }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'xero', orderId],
    queryFn: () => adminApi.xeroPreview(orderId),
    enabled: open,
  });

  return (
    <Modal open={open} onClose={onClose} title="Accounting export" description="Xero-ready invoice shape for this order." size="lg">
      {error ? (
        <ErrorState error={error} />
      ) : isLoading || !data ? (
        <SkeletonRows rows={4} />
      ) : (
        <div className="space-y-5">
          <SpecList
            items={[
              ['Type', data.Type],
              ['Contact', `${data.Contact.Name}${data.Contact.EmailAddress ? ` · ${data.Contact.EmailAddress}` : ''}`],
              ['Invoice no.', <span key="inv" className="font-mono">{data.InvoiceNumber}</span>],
              ['Reference', <span key="ref" className="font-mono">{data.Reference}</span>],
              ['Date / due', `${data.Date} / ${data.DueDate}`],
              ['Currency', data.CurrencyCode],
              ['Amounts', data.LineAmountTypes],
              ['Status', data.Status],
            ]}
          />
          <div className="overflow-hidden rounded-md border border-line">
            <Table>
              <THead>
                <tr>
                  <TH>Description</TH>
                  <TH align="right">Qty</TH>
                  <TH align="right">Unit</TH>
                  <TH>Account</TH>
                  <TH>Tax</TH>
                </tr>
              </THead>
              <tbody>
                {data.LineItems.map((line) => (
                  <TR key={line.Description}>
                    <TD className="text-[13px]">{line.Description}</TD>
                    <TD align="right" className="num">{line.Quantity}</TD>
                    <TD align="right" className="num">{line.UnitAmount.toFixed(2)}</TD>
                    <TD className="font-mono text-xs">{line.AccountCode}</TD>
                    <TD className="font-mono text-xs">{line.TaxType}</TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          </div>
          <details className="text-xs">
            <summary className="cursor-pointer text-muted hover:text-ink">Raw JSON</summary>
            <pre className="mt-2 max-h-64 overflow-auto rounded-md bg-ink p-3 font-mono text-2xs text-paper">{JSON.stringify(data, null, 2)}</pre>
          </details>
        </div>
      )}
    </Modal>
  );
}
