// Totals for the owner's sales page. Currencies are never added together.
export function summarizeSales({ payments, given }, now = new Date()) {
  const add = rows => Object.entries(rows.reduce((sum, p) => ({ ...sum, [p.currency]: (sum[p.currency] || 0) + p.amount - p.refunded }), {}))
    .filter(([, amount]) => amount !== 0).sort(([a], [b]) => a.localeCompare(b));
  const thisMonth = p => { const d = new Date(p.paidAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); };
  return {
    month: add(payments.filter(thisMonth)), all: add(payments),
    books: payments.filter(p => !p.product.startsWith('club-') && p.refunded < p.amount).length,
    vips: new Set(payments.filter(p => p.vip?.active).map(p => p.vip.ref)).size,
    givenActive: given.filter(g => g.active).length,
  };
}
