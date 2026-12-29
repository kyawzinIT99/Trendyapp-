import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { adminClearDevices, adminListSubscriptions, adminSetSubscriptionStatus } from './paidPacks.js';
import { buildCustomerReplyMessage } from './customerMessage.js';
import { ownerLink } from './ownerLink.js';
import { Contact, CopyButton, day, EmailCode, explain, Tag } from './ownerParts.jsx';

const working = s => s.status === 'active' && new Date(s.renewsAt) > new Date();
const TONES = { active: ['Working', 'good'], paused: ['Paused', 'wait'], cancelled: ['Stopped', 'bad'] };

export default function MemberSearch({ adminSecret, onWrongPassword }) {
  // Only the Telegram link "Did they pay?" starts with a customer. The tab itself starts with everyone.
  const [query, setQuery] = useState(() => { const link = ownerLink(window.location); return link.get('mode') === 'find' ? (link.get('contact') || '').slice(0, 80) : ''; });
  const [members, setMembers] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [my, setMy] = useState(false);

  async function find(text) {
    setBusy('find');
    setError('');
    try { setMembers((await adminListSubscriptions({ adminSecret, query: text })).subscriptions || []); }
    catch (err) { setError(explain(err, onWrongPassword)); }
    finally { setBusy(''); }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { find(query); }, []);

  async function toggle(sub) {
    setBusy(sub.id);
    setError('');
    try {
      const res = await adminSetSubscriptionStatus({ adminSecret, subscriptionId: sub.id, status: sub.status === 'active' ? 'paused' : 'active' });
      if (res?.subscription) setMembers(rows => rows.map(row => row.id === sub.id ? { ...row, ...res.subscription } : row));
    } catch (err) { setError(explain(err, onWrongPassword)); }
    finally { setBusy(''); }
  }

  async function clearPlaces(sub) {
    if (!window.confirm(`Free all places on the code for ${sub.memberName}? People still using it join again by themselves.`)) return;
    setBusy(sub.id);
    setError('');
    try {
      await adminClearDevices({ adminSecret, memberCode: sub.memberCode });
      setMembers(rows => rows.map(row => row.id === sub.id ? { ...row, devicesUsed: 0 } : row));
    } catch (err) { setError(explain(err, onWrongPassword)); }
    finally { setBusy(''); }
  }

  return (
    <section aria-label="Members">
      <div className="own-head"><div><h1>Members</h1><p>Find a lost VIP code, send it again or pause it.</p></div></div>
      <form className="own-find" data-testid="admin-member-lookup" onSubmit={(e) => { e.preventDefault(); find(query); }}>
        <label className="own-field">Name, email, Telegram, phone or code
          <span className="own-row">
            <input data-testid="admin-lookup-input" value={query} maxLength={80} onChange={(e) => setQuery(e.target.value)} />
            <button type="submit" className="own-btn is-main" data-testid="admin-lookup-submit" disabled={busy === 'find'}><Search size={16} aria-hidden="true" /> {busy === 'find' ? 'Searching…' : 'Find members'}</button>
          </span>
        </label>
      </form>
      {error && <p className="own-alert" role="alert">{error}</p>}
      {members && (members.length === 0 ? <p className="own-empty">No VIP member found.</p> : <>
        <h2>{members.length} {members.length === 1 ? 'member' : 'members'} <span>{members.filter(working).length} working now</span></h2>
        <label className="own-check"><input type="checkbox" checked={my} onChange={(e) => setMy(e.target.checked)} /> Add Burmese to the copied message</label>
        <ul className="own-members">{members.map(sub => {
          const paid = sub.channel === 'stripe';
          const [label, tone] = sub.status === 'active' && !working(sub) ? ['Ended', 'off'] : TONES[sub.status] || [sub.status, 'off'];
          return <li key={sub.id}>
            <div className="own-member">
              <div><strong>{sub.memberName || 'No name'}</strong><small><Contact value={paid ? sub.buyerEmail : sub.contact || sub.buyerEmail} empty="No contact" /></small></div>
              <div><code>{sub.memberCode}</code><small>{paid ? 'Paid with Stripe, renews' : 'Free from you, ends'} {day(sub.renewsAt)}</small>
                {sub.maxDevices > 0 && <div className="own-places"><small data-testid="admin-places">Organization: {sub.devicesUsed} of {sub.maxDevices} places used</small>
                  <i aria-hidden="true"><b style={{ width: Math.min(100, sub.devicesUsed / sub.maxDevices * 100) + '%' }} /></i></div>}</div>
              <Tag tone={tone}>{label}</Tag>
              <div className="own-actions">
                <CopyButton text={buildCustomerReplyMessage({ code: sub.memberCode, isClubMode: true, renewsAt: sub.renewsAt, renews: paid, people: sub.maxDevices, my })}>Copy message</CopyButton>
                {sub.maxDevices > 0 && sub.devicesUsed > 0 && <button type="button" className="own-btn is-quiet" disabled={busy === sub.id} onClick={() => clearPlaces(sub)}>Free up places</button>}
                {!paid && <button type="button" className="own-btn is-quiet" disabled={busy === sub.id} onClick={() => toggle(sub)}>
                  {busy === sub.id ? 'Saving…' : sub.status === 'active' ? 'Pause' : 'Turn on'}</button>}
              </div>
            </div>
            {!paid && working(sub) && <details className="own-more"><summary>Email this code</summary><EmailCode adminSecret={adminSecret} code={sub.memberCode} contact={sub.contact || ''} /></details>}
          </li>;
        })}</ul>
      </>)}
    </section>
  );
}
