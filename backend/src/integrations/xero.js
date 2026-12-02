import { invoiceNumberFor } from '../services/invoiceService.js';

/**
 * Xero-ready data shape. Today this powers a CSV that imports directly through
 * Xero's "Import sales invoices" screen. The same `toXeroInvoice` mapping is
 * what a future live sync would POST to the Xero Accounting API
 * (PUT /api.xro/2.0/Invoices) — only the transport is missing, not the data model.
 */
export const XERO_SALES_ACCOUNT = '200';
export const XERO_TAX_TYPE = 'OUTPUT2'; // UK 20% VAT on income

export function toXeroInvoice(order) {
  const date = new Date(order.payment.paidAt).toISOString().slice(0, 10);
  const lineItems = [
    {
      Description: `${order.productSnapshot.name} ${order.configuration.widthMm}x${order.configuration.heightMm}mm ${order.configuration.materialLabel} (${order.orderNumber})`,
      Quantity: order.configuration.quantity,
      UnitAmount: order.pricing.unitNet / 100,
      AccountCode: XERO_SALES_ACCOUNT,
      TaxType: XERO_TAX_TYPE,
    },
  ];
  if (order.pricing.setupFee) {
    lineItems.push({ Description: `Setup & pre-press (${order.orderNumber})`, Quantity: 1, UnitAmount: order.pricing.setupFee / 100, AccountCode: XERO_SALES_ACCOUNT, TaxType: XERO_TAX_TYPE });
  }
  return {
    Type: 'ACCREC',
    Contact: { Name: order.customer?.company || order.customer?.name, EmailAddress: order.customer?.email },
    InvoiceNumber: invoiceNumberFor(order),
    Reference: order.orderNumber,
    Date: date,
    DueDate: date, // paid at checkout
    CurrencyCode: order.pricing.currency,
    LineAmountTypes: 'Exclusive',
    Status: 'PAID',
    LineItems: lineItems,
  };
}

const CSV_HEADERS = ['*ContactName', 'EmailAddress', '*InvoiceNumber', 'Reference', '*InvoiceDate', '*DueDate', 'Description', '*Quantity', '*UnitAmount', '*AccountCode', '*TaxType', 'Currency'];

const cell = (value) => {
  const s = String(value ?? '');
  // Quote, and neutralise spreadsheet formula injection.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function toXeroCsv(orders) {
  const rows = [CSV_HEADERS.join(',')];
  for (const order of orders) {
    const inv = toXeroInvoice(order);
    for (const line of inv.LineItems) {
      rows.push(
        [inv.Contact.Name, inv.Contact.EmailAddress, inv.InvoiceNumber, inv.Reference, inv.Date, inv.DueDate, line.Description, line.Quantity, line.UnitAmount.toFixed(2), line.AccountCode, line.TaxType, inv.CurrencyCode]
          .map(cell)
          .join(','),
      );
    }
  }
  return rows.join('\n');
}
