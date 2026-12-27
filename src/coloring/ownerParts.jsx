import { useState } from 'react';
import { Check, Copy, Mail } from 'lucide-react';
import { ownerEmailClubCode } from './paidPacks.js';

// Same calendar day as the message the customer gets.
export const day = value => value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
export const isEmail = value => /^[^\s@,;<>"?&]+@[^\s@,;<>"?&]+\.[^\s@,;<>"?&]+$/.test(value);

// Says what went wrong in plain words, and sends a wrong password back to sign-in.
export function explain(err, onWrongPassword) {
  const text = err?.message || '';
  if (/unauthorized admin/i.test(text)) { onWrongPassword(); return ''; }
  return /failed to fetch|load failed|networkerror/i.test(text) ? 'Could not reach the server. Check your internet, then try again.' : text || 'That did not work. Try again.';
}

// Customers type these themselves, so only a real address or Telegram name becomes a link.
export function Contact({ value, empty = 'Not given' }) {
  const text = String(value || '').trim();
  if (isEmail(text)) return <a href={'mailto:' + encodeURIComponent(text)}>{text}</a>;
  const name = /^(?:(?:https?:\/\/)?t\.me\/|@)([a-z][a-z0-9_]{4,31})$/i.exec(text)?.[1];
  return name ? <a href={'https://t.me/' + name} target="_blank" rel="noopener noreferrer">@{name}</a> : text || empty;
}

export const Tag = ({ tone, children }) => <span className={'own-tag is-' + tone}>{children}</span>;

const shortDay = date => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function DayChart({ title, days, one, many }) {
  const [picked, setPicked] = useState(null);
  const top = Math.max(...days.map(d => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const shown = days[picked];
  return (
    <figure className="own-chart">
      <figcaption>{title}
        <strong>{shown ? `${shown.count} on ${shortDay(shown.date)}` : total ? `${total} in total` : 'None yet'}</strong></figcaption>
      <div className="own-bars" onMouseLeave={() => setPicked(null)}>
        {days.map((d, i) => <button key={i} type="button" aria-label={`${shortDay(d.date)}: ${d.count} ${d.count === 1 ? one : many}`}
          onMouseEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onBlur={() => setPicked(null)} onClick={() => setPicked(i)}>
          {d.count > 0 && <span style={{ height: d.count / top * 100 + '%' }} />}</button>)}
      </div>
      <p aria-hidden="true"><span>{shortDay(days[0].date)}</span><span>Today</span></p>
    </figure>
  );
}

export function CopyButton({ text, children, main = false }) {
  const [state, setState] = useState('');
  return (
    <button type="button" className={'own-btn' + (main ? ' is-main' : '')} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setState('done'); } catch { setState('failed'); }
      setTimeout(() => setState(''), 2500);
    }}>
      {state === 'done' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      {state === 'done' ? 'Copied' : state === 'failed' ? 'Could not copy' : children}
    </button>
  );
}

export function EmailCode({ adminSecret, code, contact = '' }) {
  const [email, setEmail] = useState(isEmail(contact.trim()) ? contact.trim() : '');
  const [state, setState] = useState({});
  async function send(event) {
    event.preventDefault();
    setState({ busy: true });
    try {
      const res = await ownerEmailClubCode({ adminSecret, memberCode: code, email });
      setState({ sent: res.email });
    } catch (err) {
      setState({ error: explain(err, () => {}) || 'The admin password was not right. Sign out, then sign in again.' });
    }
  }
  return (
    <form className="own-email" data-testid="admin-email-code" onSubmit={send}>
      <label className="own-field">Email the code to
        <span className="own-row">
          <input type="email" value={email} maxLength={254} placeholder="customer@example.com" disabled={state.busy}
            onChange={(e) => { setEmail(e.target.value); setState({}); }} />
          <button type="submit" className="own-btn is-main" disabled={state.busy || Boolean(state.sent) || !isEmail(email.trim())}>
            <Mail size={16} aria-hidden="true" /> {state.busy ? 'Sending…' : state.sent ? 'Sent' : 'Email this code'}
          </button>
        </span>
      </label>
      {state.sent && <p className="own-good" role="status">Sent to {state.sent} from hello@trendyshop.app. If they cannot see it, ask them to check Spam.</p>}
      {state.error && <p className="own-alert" role="alert">{state.error}</p>}
    </form>
  );
}
