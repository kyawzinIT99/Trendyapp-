import { useState } from 'react';
import { FileText, KeyRound, Mail, Send } from 'lucide-react';
import TrendyInvoiceModal from '../components/TrendyInvoiceModal.jsx';
import { buildTelegramPrefillUrl, ownerIssueClubKey } from './paidPacks.js';
import { buildCustomerReplyMessage } from './customerMessage.js';
import { CopyButton, day, EmailCode, explain, isEmail } from './ownerParts.jsx';

const DURATIONS = [[7, '7 days'], [14, '14 days'], [30, '1 month'], [60, '2 months'], [90, '3 months'], [180, '6 months'], [365, '1 year']];
const MINUTES = [[15, '15 minutes (49 THB)'], [60, '60 minutes (149 THB)'], [180, '180 minutes (399 THB)'], [5, '5 minutes (test)']];
const PEOPLE = [[0, 'One person or family (3 devices)'], [10, 'Organization, up to 10 people'], [20, 'Organization, up to 20 people'], [100, 'Organization, up to 100 people']];
const KINDS = [['club', 'Free VIP'], ['translate', 'Translate minutes']];

async function issueTranslate({ secret, minutes, refill, label }) {
  const base = (import.meta.env.VITE_SUPABASE_URL || 'https://ieromrzmwnnhvxufjyqq.supabase.co').replace(/\/$/, '');
  const code = refill.trim().toUpperCase();
  const isRefill = code.startsWith('TRANS-');
  const response = await fetch(`${base}/functions/v1/trendy-translate`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-secret': secret },
    body: JSON.stringify(isRefill ? { action: 'admin_refill_translate_credit', code, minutes }
      : { action: 'admin_issue_translate_credit', minutes, label: label || 'Customer' }),
  });
  const res = await response.json().catch(() => ({}));
  if (!response.ok || !res?.ok) throw new Error(res?.error || `The server refused this (${response.status}).`);
  const left = Math.round((res.remainingSeconds || 0) / 60);
  return { kind: 'translate', code: res.code, note: `${isRefill ? `${minutes} minutes added. ` : ''}${left} minutes left`, text: [
    isRefill ? `We added ${minutes} minutes to your Trendy Live Translate code.` : 'Your Trendy Live Translate code is ready.',
    `Your code: ${res.code}`, `Minutes left: ${left}`, '',
    'Open https://trendyshop.app/translate/, tap Refill / Code, then enter your code.', 'This code is only for Live Translate. It is not a VIP code.'].join('\n') };
}

export default function GiveCode({ adminSecret, onWrongPassword }) {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  const asked = ['ref', 'contact', 'name'].some(key => params.has(key));
  const [kind, setKind] = useState(mode === 'translate' ? 'translate' : 'club');
  const [days, setDays] = useState(() => {
    const wanted = Number(params.get('days'));
    return DURATIONS.some(([d]) => d === wanted) ? wanted : params.get('plan') === 'club-yearly' ? 365 : 30;
  });
  const [people, setPeople] = useState(0);
  const [minutes, setMinutes] = useState(() => MINUTES.some(([m]) => m === Number(params.get('minutes'))) ? Number(params.get('minutes')) : 60);
  const [refill, setRefill] = useState((params.get('code') || '').trim().toUpperCase().slice(0, 20));
  const [name, setName] = useState((params.get('name') || '').slice(0, 80));
  const [contact, setContact] = useState((params.get('contact') || '').slice(0, 80));
  const [ref, setRef] = useState((params.get('ref') || '').slice(0, 175));
  const [paidBy, setPaidBy] = useState('');
  const [free, setFree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState(null);
  const [my, setMy] = useState(false);
  const [invoice, setInvoice] = useState(null);
  const club = kind === 'club';
  // The card drops the code once the form is changed for the next person.
  const filled = [kind, name, contact, days, people, minutes].join('|');
  const text = issued && (issued.reply ? buildCustomerReplyMessage({ ...issued.reply, my }) : issued.text);

  async function create(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setIssued(null);
    try {
      if (club) {
        const res = await ownerIssueClubKey({ adminSecret, memberName: name, contact, durationDays: days, maxDevices: people || undefined, confirmNotStripe: true, confirmFreeGift: free });
        setIssued({ kind, filled, code: res.memberCode, note: `Free VIP${res.maxDevices ? ` for up to ${res.maxDevices} people` : ''}, works until ${day(res.renewsAt)}`, reply: { code: res.memberCode, isClubMode: true, renewsAt: res.renewsAt, people: res.maxDevices } });
        setFree(false);
      } else {
        setIssued({ ...await issueTranslate({ secret: adminSecret, minutes, refill, label: name }), filled, gift: free });
        setFree(false);
      }
    } catch (err) {
      setError(explain(err, onWrongPassword));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Give a code">
      <div className="own-head"><div><h1>Give a code</h1><p>For gifts, charity and helping a customer. People who pay with Stripe get their code by email.</p></div>
        {!club && <button type="button" className="own-btn" data-testid="admin-open-invoice-btn" onClick={() => setInvoice({ open: true, data: null })}><FileText size={16} aria-hidden="true" /> Invoice</button>}
      </div>
      {asked && <p className="own-note" data-testid="admin-inquiry"><strong>{params.get('name') || params.get('contact') || 'Someone'} asked on Telegram.</strong> They have not paid. Make a code only if you want to give it free.</p>}
      {mode === 'pack' && <p className="own-note">Books are sold only through Stripe. The customer pays on trendyshop.app and gets the book code by email.</p>}
      <div className="own-kinds" role="group" aria-label="Kind of code">
        {KINDS.map(([id, label]) => <button key={id} type="button" aria-pressed={kind === id} data-testid={'admin-mode-' + id} disabled={busy}
          onClick={() => { setKind(id); setFree(false); setIssued(null); setError(''); }}>{label}</button>)}
      </div>

      <div className="own-give">
      <form className="own-form" onSubmit={create}>
        {club && <label className="own-field">Who is it for
          <select data-testid="admin-people-select" value={people} onChange={(e) => { setPeople(Number(e.target.value)); setFree(false); }}>
            {PEOPLE.map(([n, label]) => <option key={n} value={n}>{label}</option>)}
          </select>
        </label>}
        {club ? <label className="own-field">How long
          <select data-testid="admin-duration-select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {DURATIONS.map(([d, label]) => <option key={d} value={d}>{label}</option>)}
          </select>
        </label> : <label className="own-field">Minutes
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {MINUTES.map(([m, label]) => <option key={m} value={m}>{label}</option>)}
          </select>
        </label>}
        <label className="own-field">{club && people ? 'Organization name' : 'Name'} <input data-testid="admin-name-input" value={name} maxLength={80} placeholder="Person, school or charity" onChange={(e) => setName(e.target.value)} /></label>
        <label className="own-field">Email, Telegram or phone
          <input data-testid="admin-contact-input" value={contact} maxLength={80} placeholder="name@example.com or @telegram" onChange={(e) => { setContact(e.target.value); setFree(false); }} />
        </label>
        {!club && <>
          <label className="own-field">Add to an old code (optional) <input value={refill} maxLength={20} placeholder="TRANS-…" onChange={(e) => setRefill(e.target.value)} /></label>
          {!asked && !free && <>
            <label className="own-field">How they paid
              <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}><option value="">Choose one</option><option value="qr">QR or bank transfer</option><option value="manual">Cash</option></select>
            </label>
            <label className="own-field">Payment note <input data-testid="admin-ref-input" value={ref} maxLength={175} placeholder="Bank reference or receipt number" onChange={(e) => setRef(e.target.value)} /></label>
          </>}
        </>}
        {club && people > 0 && <p className="own-hint">Everyone uses the same code. Each phone or computer takes one place, and new ones stop at {people}.</p>}
        <div className="own-send">
          <label className="own-check"><input type="checkbox" data-testid="admin-free-gift" checked={free} disabled={busy} onChange={(e) => setFree(e.target.checked)} /> This is a free gift. The person has not paid.</label>
          {club ? <button type="submit" className="own-btn is-main" data-testid="admin-owner-issue" disabled={busy || !free || !contact.trim() || (people > 0 && !name.trim())}><KeyRound size={16} aria-hidden="true" /> {busy ? 'Making the code…' : 'Make free VIP code'}</button>
            : free ? <button type="submit" className="own-btn is-main" data-testid="admin-gift-translate" disabled={busy}><KeyRound size={16} aria-hidden="true" /> {busy ? 'Making the code…' : 'Make free Translate code'}</button>
            : asked ? <p className="own-hint">This person has not paid. Tick the free gift box if you want to give the minutes free.</p>
            : <button type="submit" className="own-btn is-main" data-testid="admin-issue-submit" disabled={busy || !paidBy || !ref.trim()}><KeyRound size={16} aria-hidden="true" /> {busy ? 'Making the code…' : 'Payment received, make the code'}</button>}
        </div>
        {error && <p className="own-alert" role="alert">{error}</p>}
      </form>
      <div className="own-pass" aria-hidden="true">
        <p><img src="/icon-192.png" alt="" width="40" height="40" /> {club ? 'Trendy VIP' : 'Live Translate'}</p>
        <strong>{name.trim() || (club && people ? 'Organization name' : 'Their name')}</strong>
        <code>{(issued?.filled === filled && issued.code) || (club ? 'CLUB-••••-••••' : 'TRANS-••••')}</code>
        <p><span>{club ? DURATIONS.find(([d]) => d === days)[1] : `${minutes} minutes`}</span><span>{club ? `Up to ${people || 3} ${people ? 'people' : 'devices'}` : ''}</span></p>
      </div>
      </div>

      {issued && <div className="own-result" data-testid="admin-issued-result" aria-live="polite">
        <p>{issued.note}</p>
        <code>{issued.code}</code>
        {issued.kind === 'club' && <EmailCode key={issued.code} adminSecret={adminSecret} code={issued.code} contact={contact} />}
        <h2>{issued.kind === 'club' ? 'Or send this message yourself' : 'Send this message to the person'}</h2>
        {issued.reply && <label className="own-check"><input type="checkbox" checked={my} onChange={(e) => setMy(e.target.checked)} /> Add Burmese to the message</label>}
        <textarea className="admin-reply-preview" readOnly rows={14} value={text} aria-label="Message for the customer" />
        <div className="own-actions">
          <CopyButton text={text}>Copy message</CopyButton>
          <CopyButton text={issued.code}>Copy code only</CopyButton>
          <a className="own-btn" href={buildTelegramPrefillUrl(text)} target="_blank" rel="noopener noreferrer"><Send size={16} aria-hidden="true" /> Open Telegram</a>
          {issued.kind === 'translate' && <>
            {!issued.gift && <button type="button" className="own-btn" data-testid="admin-create-invoice-btn" onClick={() => setInvoice({ open: true, data: {
              status: 'pending', currency: 'MMK', customerName: name, customerContact: contact, paymentMethod: paidBy === 'manual' ? 'Cash' : 'QR / Bank transfer', referenceCode: ref.trim(),
              items: [{ id: 'item-1', description: `Trendy Live Translate AI (${minutes} min)`, qty: 1, unitPrice: Math.round(minutes * (10000 / 60)) }] } })}><FileText size={16} aria-hidden="true" /> Create invoice</button>}
            {isEmail(contact.trim()) && <a className="own-btn" href={`mailto:${encodeURIComponent(contact.trim())}?subject=${encodeURIComponent('Your Trendy Live Translate code')}&body=${encodeURIComponent(text)}`}><Mail size={16} aria-hidden="true" /> Open email</a>}
          </>}
        </div>
      </div>}
      {invoice && <TrendyInvoiceModal open initialInvoice={invoice.data} editable lang="en" onClose={() => setInvoice(null)} />}
    </section>
  );
}
