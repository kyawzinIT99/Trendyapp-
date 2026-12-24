// A code normally goes out within seconds, so ten minutes without one needs a look.
export const needsHelp = (p, now = new Date()) => p.disputed
  || (!p.renewal && p.refunded < p.amount && p.code !== 'sent' && p.code !== 'revoked' && now - new Date(p.paidAt) > 600000);

// Totals for the owner's sales page. Currencies are never added together.
export function summarizeSales({ payments, given }, now = new Date()) {
  const add = rows => Object.entries(rows.reduce((sum, p) => ({ ...sum, [p.currency]: (sum[p.currency] || 0) + p.amount - p.refunded }), {}))
    .filter(([, amount]) => amount !== 0).sort(([a], [b]) => a.localeCompare(b));
  const thisMonth = p => { const d = new Date(p.paidAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); };
  return {
    month: add(payments.filter(thisMonth)), all: add(payments),
    books: payments.filter(p => !p.product.startsWith('club-') && p.refunded < p.amount).length,
    vips: new Set(payments.filter(p => p.vip?.active).map(p => p.vip.ref)).size,
    attention: payments.filter(p => needsHelp(p, now)).length,
    givenActive: given.filter(g => g.active).length,
  };
}
