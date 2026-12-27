import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { TOOLS } from '../../supabase/functions/trendy-report/actions.js';
import { DayChart, explain } from './ownerParts.jsx';
import { actionsByDay, sumActions } from './reportSummary.js';

const URL_BASE = String(import.meta.env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const OFF = 'trendy:count-off';
const NONE = { today: 0, week: 0, month: 0 };
const nice = day => new Date(day + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

async function readReport(adminSecret) {
  const res = await fetch(`${URL_BASE}/functions/v1/trendy-report`, { method: 'POST', headers: { 'x-trendy-admin-secret': adminSecret } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'That did not work. Try again.');
  return data;
}

export default function OwnerReport({ adminSecret, onWrongPassword }) {
  const [data, setData] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [counted, setCounted] = useState(() => { try { return localStorage.getItem(OFF) !== '1'; } catch { return true; } });

  async function load() {
    setBusy(true); setError('');
    try { setData({ ...await readReport(adminSecret), at: new Date() }); }
    catch (err) { setError(explain(err, onWrongPassword)); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, [adminSecret]); // eslint-disable-line react-hooks/exhaustive-deps

  function skip(off) {
    try { if (off) localStorage.setItem(OFF, '1'); else localStorage.removeItem(OFF); setCounted(!off); }
    catch { setError('This browser could not save that.'); }
  }
  const sums = data ? sumActions(data.rows, data.today) : {};
  const card = id => (sums[id] || NONE).month;
  return (
    <section data-testid="owner-report" aria-label="Report">
      <div className="own-head">
        <div><h1>Report</h1>{data && <p>Updated {data.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>}</div>
        <button type="button" className="own-btn" onClick={load} disabled={busy}><RefreshCw size={16} aria-hidden="true" /> {busy ? 'Loading…' : 'Refresh'}</button>
        {data && <div className="own-hero">
          <dl className="own-figures">
            <div className="is-lead"><dt>Cards shared, last 30 days</dt><dd>{card('card.share')}</dd></div>
            <div><dt>Videos made</dt><dd>{card('card.film')}</dd></div>
            <div><dt>Lit by friends</dt><dd>{card('card.lit')}</dd></div>
            <div><dt>Page opened</dt><dd>{card('card.open')}</dd></div>
          </dl>
          <DayChart title="Everything used, last 30 days" one="use" many="uses" days={actionsByDay(data.rows, data.today)} />
        </div>}
      </div>
      {error && <p className="own-alert" role="alert">{error}</p>}
      {data && <>
        <p className="own-hint">{data.first ? `Counting since ${nice(data.first)}. ` : 'Nothing counted yet. '}These are uses, not people: one person can add many. Only the website is counted, not the iPhone and Android apps.</p>
        <table className="own-uses">
          <thead><tr><th scope="col">Tool</th><th scope="col">Today</th><th scope="col">7 days</th><th scope="col">30 days</th></tr></thead>
          {TOOLS.map(([tool, list]) => <tbody key={tool}>
            <tr><th scope="rowgroup" colSpan="4">{tool}</th></tr>
            {list.map(([id, label]) => { const s = sums[id] || NONE; return <tr key={id} data-action={id}><th scope="row">{label}</th>{[s.today, s.week, s.month].map((n, i) => <td key={i} className={n ? undefined : 'is-none'}>{n}</td>)}</tr>; })}
          </tbody>)}
        </table>
      </>}
      <label className="own-check own-skip"><input type="checkbox" data-testid="report-skip" checked={!counted} onChange={e => skip(e.target.checked)} />
        <span>Do not count this browser<small>Keeps your own tests out. On your other phones, open trendyshop.app/?count=off once in each browser you use.</small></span></label>
    </section>
  );
}
