/** Rebuilds a PriceSummary-compatible breakdown from an order's stored pricing snapshot. */
export function priceFromOrder(order) {
  const p = order.pricing ?? {};
  const quantity = order.configuration?.quantity ?? 0;
  return {
    ...p,
    quantity,
    unitGross: Math.round((p.unitNet ?? 0) * (1 + (p.vatRate ?? 0))),
    savings: ((p.listUnitNet ?? p.unitNet ?? 0) - (p.unitNet ?? 0)) * quantity,
    nextTier: null,
  };
}

/** "gloss-vinyl" → "Gloss vinyl" */
export const prettyKey = (key) => (key ? key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, ' ') : '—');

export const isPaid = (order) => order.payment?.status === 'paid';
export const canReorder = (order) => Boolean(order.approvedProof);
