import { useEffect, useState } from 'react';
import { RefreshCw, Search, Star } from 'lucide-react';
import { adminCheckPayment, ownerSales } from './paidPacks.js';
import { Contact, day, explain, Tag } from './ownerParts.jsx';
import { bestBooks, needsHelp, paymentsByDay, summarizeSales } from './salesSummary.js';
import { formatPrice, PRODUCTS } from '../shop/products.js';

const when = value => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const METHODS = { card: 'card', apple_pay: 'Apple Pay', google_pay: 'Google Pay', link: 'Link' };
const GIVEN = { telegram: 'Telegram', qr: 'QR or bank transfer' };
const CODES = { sent: ['Code emailed', 'good'], pending: ['Sending code', 'wait'], revoked: ['Code stopped', 'off'], missing: ['No code yet', 'wait'] };
const nameOf = id => id === 'club-yearly' ? 'VIP, yearly' : id === 'club-monthly' ? 'VIP, monthly' : PRODUCTS[id]?.en || id;

function status(p) {
  if (p.disputed) return ['Disputed', 'bad'];
  if (p.refunded >= p.amount) return ['Refunded', 'off'];
  if (p.renewal) return ['Code extended', 'good'];
  const [label, tone] = CODES[p.code] || CODES.missing;
  return needsHelp(p) ? ['Code not sent', 'bad'] : [label, tone];
}
const use = p => p.product.startsWith('club-')
  ? (p.opened ? 'Code used' : 'Code not used yet') + (p.vip?.active ? ', until ' + day(p.vip.renewsAt) : '')
  : p.downloads ? `Downloaded ${p.downloads} ${p.downloads === 1 ? 'time' : 'times'}` : 'Not downloaded yet';

const Money = ({ list }) => list.length ? list.map(([currency, amount]) => <span key={currency}>{formatPrice({ currency, amount })}</span>) : <span>0</span>;

const Cover = ({ id }) => PRODUCTS[id]?.image
  ? <img className="own-cover" src={PRODUCTS[id].image} alt="" width="44" height="62" loading="lazy" />
  : <span className="own-cover is-vip" aria-hidden="true"><Star size={20} /></span>;

const shortDay = date => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function DayChart({ payments }) {
  const [picked, setPicked] = useState(null);
  const days = paymentsByDay(payments);
  const top = Math.max(...days.map(d => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const shown = days[picked];
  return (
    <figure className="own-chart">
      <figcaption>Payments, last 30 days
        <strong>{shown ? `${shown.count} on ${shortDay(shown.date)}` : total ? `${total} in total` : 'None yet'}</strong></figcaption>
      <div className="own-bars" onMouseLeave={() => setPicked(null)}>
        {days.map((d, i) => <button key={i} type="button" aria-label={`${shortDay(d.date)}: ${d.count} ${d.count === 1 ? 'payment' : 'payments'}`}
          onMouseEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onBlur={() => setPicked(null)} onClick={() => setPicked(i)}>
          {d.count > 0 && <span style={{ height: d.count / top * 100 + '%' }} />}</button>)}
      </div>
      <p aria-hidden="true"><span>{shortDay(days[0].date)}</span><span>Today</span></p>
    </figure>
  );
}

function PaymentLookup({ adminSecret, onWrongPassword }) {
  const [ref, setRef] = useState('');
  const [state, setState] = useState({});
  async function check(event) {
    event.preventDefault();
    setState({ busy: true });
    try {
      const r = await adminCheckPayment(adminSecret, ref.trim());
      const test = ref.trim().startsWith('cs_test_') ? 'Test payment. ' : '';
      setState({ text: test + (['verified', 'partially_refunded'].includes(r.payment)
        ? `Paid: ${nameOf(r.product)}, ${formatPrice({ currency: r.currency, amount: r.netAmount })} after refunds. ${r.delivery === 'sent' ? 'The code was emailed.' : 'The code has not been emailed yet.'}`
        : r.payment === 'refunded' ? 'Refunded.' : r.payment === 'revoked' ? 'Access was stopped.' : 'Paid in Stripe, but Trendy has not recorded it yet.') });
    } catch (err) {
      setState({ error: explain(err, onWrongPassword) });
    }
  }
  return (
    <details className="own-more"><summary>Check one Stripe payment by its ID</summary>
      <form onSubmit={check}>
        <label className="own-field">Checkout ID from Stripe
          <span className="own-row">
            <input value={ref} maxLength={175} placeholder="cs_live_…" onChange={(e) => { setRef(e.target.value); setState({}); }} />
            <button type="submit" className="own-btn" disabled={state.busy || !/^cs_(test|live)_/.test(ref.trim())}><Search size={16} aria-hidden="true" /> {state.busy ? 'Checking…' : 'Check payment'}</button>
          </span>
        </label>
        {state.text && <p role="status">{state.text}</p>}
        {state.error && <p className="own-alert" role="alert">{state.error}</p>}
      </form>
    </details>
  );
}

export default function SalesDashboard({ adminSecret, onWrongPassword }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setBusy(true);
    setError('');
    try { setData({ ...await ownerSales(adminSecret), at: new Date() }); }
    catch (err) { setError(explain(err, onWrongPassword)); }
    finally { setBusy(false); }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [adminSecret]);

  const sum = data && summarizeSales(data);
  const best = data ? bestBooks(data.payments) : [];
  return (
    <section data-testid="admin-sales" aria-label="Sales">
      <div className="own-head">
        <div><h1>Sales</h1>{data && <p>Updated {data.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>}</div>
        <button type="button" className="own-btn" onClick={load} disabled={busy}><RefreshCw size={16} aria-hidden="true" /> {busy ? 'Loading…' : 'Refresh'}</button>
        {data && <div className="own-hero">
          <dl className="own-figures">
            <div className="is-lead"><dt>Money this month</dt><dd><Money list={sum.month} /></dd></div>
            <div><dt>All time</dt><dd><Money list={sum.all} /></dd></div>
            <div><dt>Books sold</dt><dd>{sum.books}</dd></div>
            <div><dt>Paying VIPs now</dt><dd>{sum.vips}</dd></div>
          </dl>
          <DayChart payments={data.payments} />
          <p className="own-hint">Money from Stripe after refunds, before Stripe fees. Free codes are not counted.</p>
        </div>}
      </div>
      {error && <p className="own-alert" role="alert">{error}</p>}
      {!data && busy && <p className="own-empty">Loading your sales…</p>}
      {data && <>
        {data.testMode && <p className="own-alert">Test mode. These are not real sales.</p>}
        {sum.attention > 0 && <p className="own-alert" role="alert"><strong>Please check:</strong> {sum.attention} paid {sum.attention === 1 ? 'order has' : 'orders have'} a problem, marked in red below.</p>}
        {!data.complete && <p className="own-hint">Only the latest payments are shown, so older ones are not in these totals.</p>}
        {best.length > 0 && <>
          <h2>Best-selling books</h2>
          <ol className="own-best">{best.map(b => <li key={b.product}><Cover id={b.product} /><div><strong>{nameOf(b.product)}</strong><small>{b.count} sold</small></div></li>)}</ol>
        </>}

        <h2>Paid by customers</h2>
        {data.payments.length === 0 ? <p className="own-empty">No one has paid yet. The first payment will show here.</p> :
          <table className="own-table is-paid">
            <thead><tr><th>Bought</th><th>Customer</th><th>Telegram</th><th>Paid by</th><th>Status</th><th className="is-num">Amount</th></tr></thead>
            <tbody>{data.payments.map((p, i) => {
              const [label, tone] = status(p);
              return <tr key={p.paidAt + i}>
                <td data-label="Bought"><div className="own-item"><Cover id={p.product} /><div><strong>{nameOf(p.product)}{p.renewal && ' (renewal)'}</strong><small>{when(p.paidAt)}</small></div></div></td>
                <td data-label="Customer">{p.name || 'No name given'}<small><Contact value={p.email} empty="No email" /></small></td>
                <td data-label="Telegram"><Contact value={p.telegram && /^[a-z]/i.test(p.telegram) && !/[./:]/.test(p.telegram) ? '@' + p.telegram : p.telegram} /></td>
                <td data-label="Paid by">Stripe{p.method && ', ' + (METHODS[p.method] || p.method.replaceAll('_', ' '))}</td>
                <td data-label="Status"><Tag tone={tone}>{label}</Tag><small>{use(p)}</small></td>
                <td data-label="Amount" className="is-num"><strong>{formatPrice(p)}</strong>{p.refunded > 0 && p.refunded < p.amount && <small>{formatPrice({ ...p, amount: p.refunded })} refunded</small>}</td>
              </tr>;
            })}</tbody>
          </table>}

        <h2>Free codes from you <span>{data.given.length} given, {sum.givenActive} working now</span></h2>
        {data.given.length === 0 ? <p className="own-empty">You have not given any free codes.</p> :
          <table className="own-table">
            <thead><tr><th>Given to</th><th>Contact</th><th>Asked through</th><th>Dates</th><th>Status</th></tr></thead>
            <tbody>{data.given.map(g => <tr key={g.id}>
              <td data-label="Given to"><strong>{g.name || 'No name'}</strong></td>
              <td data-label="Contact"><Contact value={g.contact} /></td>
              <td data-label="Asked through">{GIVEN[g.channel] || 'Owner page'}</td>
              <td data-label="Dates">{day(g.startedAt)} to {day(g.endsAt)}</td>
              <td data-label="Status"><Tag tone={g.active ? 'good' : 'off'}>{g.active ? 'Working' : 'Ended'}</Tag><small>{g.opened ? 'Code used' : 'Code not used yet'}</small></td>
            </tr>)}</tbody>
          </table>}
        <PaymentLookup adminSecret={adminSecret} onWrongPassword={onWrongPassword} />
      </>}
    </section>
  );
}
