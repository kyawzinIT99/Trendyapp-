import { useState } from 'react';
import { KeyRound, Send } from 'lucide-react';
import { buildTelegramPrefillUrl, ownerIssueClubKey } from './paidPacks.js';
import { buildCustomerReplyMessage } from './customerMessage.js';
import { ownerLink } from './ownerLink.js';
import { CopyButton, day, EmailCode, explain } from './ownerParts.jsx';

const DURATIONS = [[7, '7 days'], [14, '14 days'], [30, '1 month'], [60, '2 months'], [90, '3 months'], [180, '6 months'], [365, '1 year']];
const PEOPLE = [[0, 'One person or family (3 devices)'], [10, 'Organization, up to 10 people'], [20, 'Organization, up to 20 people'], [100, 'Organization, up to 100 people']];

export default function GiveCode({ adminSecret, onWrongPassword }) {
  const params = ownerLink(window.location);
  const mode = params.get('mode');
  const asked = ['ref', 'contact', 'name'].some(key => params.has(key));
  const [days, setDays] = useState(() => {
    const wanted = Number(params.get('days'));
    return DURATIONS.some(([d]) => d === wanted) ? wanted : params.get('plan') === 'club-yearly' ? 365 : 30;
  });
  const [people, setPeople] = useState(0);
  const [name, setName] = useState((params.get('name') || '').slice(0, 80));
  const [contact, setContact] = useState((params.get('contact') || '').slice(0, 80));
  const [free, setFree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState(null);
  const [my, setMy] = useState(false);
  // The card drops the code once the form is changed for the next person.
  const filled = [name, contact, days, people].join('|');
  const text = issued && buildCustomerReplyMessage({ ...issued.reply, my });

  async function create(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setIssued(null);
    try {
      const res = await ownerIssueClubKey({ adminSecret, memberName: name, contact, durationDays: days, maxDevices: people || undefined, confirmNotStripe: true, confirmFreeGift: free });
      setIssued({ filled, code: res.memberCode, note: `Free VIP${res.maxDevices ? ` for up to ${res.maxDevices} people` : ''}, works until ${day(res.renewsAt)}`, reply: { code: res.memberCode, isClubMode: true, renewsAt: res.renewsAt, people: res.maxDevices } });
      setFree(false);
    } catch (err) {
      setError(explain(err, onWrongPassword));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Give a code">
      <div className="own-head"><div><h1>Give a code</h1><p>For gifts, charity and helping a customer. People who pay with Stripe get their code by email.</p></div></div>
      {asked && <p className="own-note" data-testid="admin-inquiry"><strong>{params.get('name') || params.get('contact') || 'Someone'} sent a request.</strong> A request is not a payment. Make a code only if you want to give it free.</p>}
      {mode === 'translate' && <p className="own-note">Trendy no longer gives new Translate codes. Codes you already gave keep working.</p>}
      {mode === 'pack' && <p className="own-note">Books are sold only through Stripe. The customer pays on trendyshop.app and gets the book code by email.</p>}
      <div className="own-give">
      <form className="own-form" onSubmit={create}>
        <label className="own-field">Who is it for
          <select data-testid="admin-people-select" value={people} onChange={(e) => { setPeople(Number(e.target.value)); setFree(false); }}>
            {PEOPLE.map(([n, label]) => <option key={n} value={n}>{label}</option>)}
          </select>
        </label>
        <label className="own-field">How long
          <select data-testid="admin-duration-select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {DURATIONS.map(([d, label]) => <option key={d} value={d}>{label}</option>)}
          </select>
        </label>
        <label className="own-field">{people ? 'Organization name' : 'Name'} <input data-testid="admin-name-input" value={name} maxLength={80} placeholder="Person, school or charity" onChange={(e) => setName(e.target.value)} /></label>
        <label className="own-field">Email, Telegram or phone
          <input data-testid="admin-contact-input" value={contact} maxLength={80} placeholder="name@example.com or @telegram" onChange={(e) => { setContact(e.target.value); setFree(false); }} />
        </label>
        {people > 0 && <p className="own-hint">Everyone uses the same code. Each phone or computer takes one place, and new ones stop at {people}.</p>}
        <div className="own-send">
          <label className="own-check"><input type="checkbox" data-testid="admin-free-gift" checked={free} disabled={busy} onChange={(e) => setFree(e.target.checked)} /> This is a free gift. The person has not paid.</label>
          <button type="submit" className="own-btn is-main" data-testid="admin-owner-issue" disabled={busy || !free || !contact.trim() || (people > 0 && !name.trim())}><KeyRound size={16} aria-hidden="true" /> {busy ? 'Making the code…' : 'Make free VIP code'}</button>
        </div>
        {error && <p className="own-alert" role="alert">{error}</p>}
      </form>
      <div className="own-pass" aria-hidden="true">
        <p><img src="/icon-192.png" alt="" width="40" height="40" /> Trendy VIP</p>
        <strong>{name.trim() || (people ? 'Organization name' : 'Their name')}</strong>
        <code>{(issued?.filled === filled && issued.code) || 'CLUB-••••-••••'}</code>
        <p><span>{DURATIONS.find(([d]) => d === days)[1]}</span><span>{`Up to ${people || 3} ${people ? 'people' : 'devices'}`}</span></p>
      </div>
      </div>

      {issued && <div className="own-result" data-testid="admin-issued-result" aria-live="polite">
        <p>{issued.note}</p>
        <code>{issued.code}</code>
        <EmailCode key={issued.code} adminSecret={adminSecret} code={issued.code} contact={contact} />
        <h2>Or send this message yourself</h2>
        <label className="own-check"><input type="checkbox" checked={my} onChange={(e) => setMy(e.target.checked)} /> Add Burmese to the message</label>
        <textarea className="admin-reply-preview" readOnly rows={14} value={text} aria-label="Message for the customer" />
        <div className="own-actions">
          <CopyButton text={text}>Copy message</CopyButton>
          <CopyButton text={issued.code}>Copy code only</CopyButton>
          <a className="own-btn" href={buildTelegramPrefillUrl(text)} target="_blank" rel="noopener noreferrer"><Send size={16} aria-hidden="true" /> Open Telegram</a>
        </div>
      </div>}
    </section>
  );
}
