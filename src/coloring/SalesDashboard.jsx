import { useEffect, useState } from 'react';
import { Gift, RefreshCw } from 'lucide-react';
import { ownerSales } from './paidPacks.js';
import { summarizeSales } from './salesSummary.js';
import { formatPrice, PRODUCTS } from '../shop/products.js';

const day = value => value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const total = list => list.length ? list.map(([currency, amount]) => formatPrice({ currency, amount })).join(' + ') : '0';
const CODES = { sent: ['Code emailed', 'active'], pending: ['Code email waiting', 'paused'], revoked: ['Code stopped', 'cancelled'],
  missing: ['No code yet', 'cancelled'] };

function status(p) {
  if (p.disputed) return ['Disputed', 'cancelled'];
  if (p.refunded >= p.amount) return ['Refunded', 'cancelled'];
  if (p.renewal) return ['Code extended', 'active'];
  return CODES[p.code] || CODES.missing;
}

export default function SalesDashboard({ adminSecret, onSecret }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = adminSecret.length === 64;

  async function load() {
    setBusy(true);
    setError('');
    try { setData(await ownerSales(adminSecret)); }
    catch (err) { setData(null); setError(/failed to fetch|load failed|networkerror/i.test(err.message) ? 'Could not reach the server. Check your internet, then try again.' : err.message || 'Could not load sales.'); }
    finally { setBusy(false); }
  }
  // Opens by itself on a device that already remembers the password.
  useEffect(() => { if (ready) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ready]);

  const sum = data && summarizeSales(data);
  return (
    <section className="admin-card sales" data-testid="admin-sales" aria-label="Sales">
      <div className="admin-member-top">
        <h2>Sales</h2>
        <button type="button" className="cs-btn cs-btn-secondary" onClick={load} disabled={busy || !ready}>
          <RefreshCw size={15} /> {busy ? 'Loading…' : data ? 'Refresh' : 'Show sales'}
        </button>
      </div>
      {(!ready || error) && <label className="cs-field">
        <span className="cs-label">Admin password</span>
        <input type="password" value={adminSecret} autoComplete="new-password" spellCheck="false" placeholder="Paste your admin password"
          onChange={(e) => onSecret(e.target.value)} />
      </label>}
      {error && <div className="cs-failed" role="alert"><p>{error}</p></div>}
      {data && <>
        {data.testMode && <p role="status"><strong>Test mode.</strong> These are not real sales.</p>}
        {!data.complete && <p role="status">Showing the latest payments only, so older ones are not in these totals.</p>}
        <dl className="sales-totals">
          <div><dt>This month</dt><dd>{total(sum.month)}</dd></div>
          <div><dt>All time</dt><dd>{total(sum.all)}</dd></div>
          <div><dt>Books sold</dt><dd>{sum.books}</dd></div>
          <div><dt>Paying VIPs now</dt><dd>{sum.vips}</dd></div>
        </dl>
        <small className="admin-note">Money from Stripe after refunds, before Stripe fees. Free codes are not counted.</small>

        <h3>Paid by customers</h3>
        {data.payments.length === 0 ? <p className="sales-empty">No one has paid yet. The first payment will show here.</p> :
          <ul className="admin-member-list">{data.payments.map((p, i) => {
            const [label, tone] = status(p);
            const book = PRODUCTS[p.product]?.kind !== 'club';
            const plan = p.product === 'club-yearly' ? 'VIP, yearly' : 'VIP, monthly';
            return <li key={p.paidAt + i} className="admin-member-item">
              <div className="admin-member-top"><strong>{book ? PRODUCTS[p.product]?.en || p.product : plan}{p.renewal ? ' (renewal)' : ''}</strong><b>{formatPrice(p)}</b></div>
              <p className="admin-member-meta">{day(p.paidAt)}{p.email && ' · ' + p.email}</p>
              <p className="admin-member-meta"><span className={'admin-status is-' + tone}>{label}</span>{' '}
                {p.refunded > 0 && p.refunded < p.amount && formatPrice({ ...p, amount: p.refunded }) + ' refunded · '}
                {book ? (p.downloads ? `Downloaded ${p.downloads} ${p.downloads === 1 ? 'time' : 'times'}` : 'Not downloaded yet')
                  : p.vip && (p.opened ? 'Code used' : 'Code not used yet') + (p.vip.active ? ' · until ' + day(p.vip.renewsAt) : '')}</p>
            </li>;
          })}</ul>}

        <h3><Gift size={16} aria-hidden="true" /> Given by you, no Stripe payment</h3>
        <p className="admin-note">{data.given.length} given · {sum.givenActive} working now</p>
        {data.given.length > 0 && <details><summary>See who has them</summary>
          <ul className="admin-member-list">{data.given.map(g => <li key={g.id} className="admin-member-item">
            <div className="admin-member-top"><strong>{g.name || g.contact || 'No name'}</strong>
              <span className={'admin-status is-' + (g.active ? 'active' : 'cancelled')}>{g.active ? 'Working' : 'Ended'}</span></div>
            <p className="admin-member-meta">{g.name && g.contact ? g.contact + ' · ' : ''}{day(g.startedAt)} to {day(g.endsAt)} · {g.opened ? 'Code used' : 'Code not used yet'}</p>
          </li>)}</ul></details>}
      </>}
    </section>
  );
}
