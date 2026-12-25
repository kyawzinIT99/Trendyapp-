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

const dayKey = d => d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();

// How many payments arrived on each of the last days, oldest first, in the owner's own time zone.
export function paymentsByDay(payments, now = new Date(), days = 30) {
  const counts = new Map();
  for (const p of payments) counts.set(dayKey(new Date(p.paidAt)), (counts.get(dayKey(new Date(p.paidAt))) || 0) + 1);
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1 + i);
    return { date, count: counts.get(dayKey(date)) || 0 };
  });
}

// Books by copies sold. Fully refunded copies do not count.
export function bestBooks(payments, limit = 5) {
  const sold = new Map();
  for (const p of payments) if (!p.product.startsWith('club-') && p.refunded < p.amount) sold.set(p.product, (sold.get(p.product) || 0) + 1);
  return [...sold].map(([product, count]) => ({ product, count })).sort((a, b) => b.count - a.count).slice(0, limit);
}
