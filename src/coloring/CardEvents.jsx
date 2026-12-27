import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { daysUntil, EVENTS, EVENTS_URL, inSeason, keepEvents, yearFor } from '../card/events.js';
import { explain, Tag } from './ownerParts.jsx';

const LANGUAGES = [['zh', 'Chinese'], ['th', 'Thai'], ['ko', 'Korean'], ['ja', 'Japanese']];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = monthDay => `${+monthDay.slice(3)} ${MONTHS[monthDay.slice(0, 2) - 1]}`;
const EMPTY = { name: {}, greeting: {}, scene: 'sky', year: false, show: true, from: '', day: '', to: '' };

async function ask(adminSecret, body) {
  const res = await fetch(EVENTS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-trendy-admin-secret': adminSecret }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'That did not work. Try again.');
  keepEvents(data.events);
}

function status(event) {
  if (!event.show) return ['off', 'Hidden'];
  if (!event.from) return ['wait', 'When nothing else is on'];
  return inSeason(event) ? ['good', 'Showing now'] : ['off', `In ${daysUntil(event)} days`];
}

// The real card, drawn with what is typed.
function Preview({ draft }) {
  const canvas = useRef(null);
  useEffect(() => {
    let live = true;
    Promise.all([import('../card/scene.js'), import('./pageRenderer.js')]).then(async ([scene, fonts]) => {
      const [img] = await Promise.all([scene.loadFamily(), fonts.loadColoringFonts().catch(() => {})]);
      if (!live || !canvas.current) return;
      const sky = draft.scene === 'sky' ? [[1, 32], [1, 9], [12, 1], [17, 23], [23, 1], [34, 9], [34, 32]] : [[17, 2], [15, 8], [20, 11], [13, 15], [22, 18], [17, 17], [11, 23], [24, 25], [18, 25], [9, 31]];
      scene.createScene(canvas.current, img, 0.5)({ design: { ...draft, greeting: { en: draft.greeting.en || 'Your greeting' } }, year: yearFor(), lang: 'en', wish: draft.year ? 0 : 1, to: '', from: '', lights: sky.map(([x, y], i) => ({ x, y, shape: i % 4, colour: (i * 5) % 6 })) }, { time: 1.2 });
    }).catch(() => {});
    return () => { live = false; };
  }, [draft.scene, draft.year, draft.greeting.en]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} className="own-card" width="540" height="675" role="img" aria-label="How the card looks" />;
}

function EventForm({ start, busy, error, onSave, onCancel }) {
  const [draft, setDraft] = useState(start);
  const [always, setAlways] = useState(Boolean(start.id) && !start.from);
  const top = useRef(null);
  useEffect(() => { top.current?.scrollIntoView({ block: 'start' }); }, []);
  const set = (key, value) => setDraft(old => ({ ...old, [key]: value }));
  const write = (key, lang, value) => setDraft(old => ({ ...old, [key]: { ...old[key], [lang]: value } }));
  // A date box needs a year. The event itself comes back every year, so only the day and month are kept.
  const year = new Date().getFullYear(), inYear = md => (md ? `${year + (draft.day && md < draft.from ? 1 : 0)}-${md}` : '');
  const text = (key, lang, label, max, placeholder) => <label className="own-field">{label}<input data-testid={`event-${key}-${lang}`} value={draft[key][lang] || ''} maxLength={max} placeholder={placeholder} onChange={e => write(key, lang, e.target.value)} /></label>;
  const date = (key, label) => <label className="own-field">{label}<input type="date" required data-testid={'event-' + key} value={inYear(draft[key])} onChange={e => set(key, e.target.value.slice(5))} /></label>;
  return <div className="own-give" ref={top}>
    <form className="own-form" data-testid="event-form" onSubmit={e => { e.preventDefault(); if (!busy) onSave(always ? { ...draft, from: '', day: '', to: '' } : draft); }}>
      {text('name', 'en', 'Name', 24, 'Valentine’s Day')}
      {text('name', 'my', 'Name in Burmese', 24, 'ချစ်သူများနေ့')}
      {text('greeting', 'en', 'Greeting on the card', 40, 'Happy Valentine’s Day')}
      {text('greeting', 'my', 'Greeting in Burmese', 40, '')}
      {!always && <>{date('from', 'Show from')}{date('day', 'The day itself')}{date('to', 'Show until')}</>}
      <label className="own-field">Picture<select data-testid="event-scene" value={draft.scene} onChange={e => set('scene', e.target.value)}><option value="sky">Fireworks over the lake</option><option value="tree">Snowy tree</option></select></label>
      <div className="own-wide">
        <label className="own-check"><input type="checkbox" checked={draft.year} onChange={e => set('year', e.target.checked)} /> Write the year under the greeting</label>
        <label className="own-check"><input type="checkbox" checked={always} onChange={e => setAlways(e.target.checked)} /> No dates. Show it when nothing else is on.</label>
        <p className="own-hint">It comes back on the same dates every year. If the day moves, change the dates here.</p>
        <details className="own-more"><summary>Other languages</summary><div className="own-langs">{LANGUAGES.map(([id, label]) => [text('name', id, `Name in ${label}`, 24, ''), text('greeting', id, `Greeting in ${label}`, 40, '')])}</div><p className="own-hint">If you leave these empty, the card uses English.</p></details>
      </div>
      {error && <p className="own-alert" role="alert">{error}</p>}
      <div className="own-send"><button type="button" className="own-btn" onClick={onCancel}>Cancel</button><button type="submit" className="own-btn is-main" data-testid="event-save" disabled={busy || !draft.name.en?.trim() || !draft.greeting.en?.trim()}>{busy ? 'Saving…' : 'Save event'}</button></div>
    </form>
    <Preview draft={draft} />
  </div>;
}

export default function CardEvents({ adminSecret, onWrongPassword }) {
  const [ready, setReady] = useState(false), [editing, setEditing] = useState(null), [removing, setRemoving] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [good, setGood] = useState('');
  async function run(body, done) {
    setBusy(true); setError(''); setGood('');
    try { await ask(adminSecret, body); setEditing(null); setRemoving(''); setReady(true); setGood(done); }
    catch (err) { setError(explain(err, onWrongPassword)); }
    finally { setBusy(false); }
  }
  useEffect(() => { run({ action: 'list' }, ''); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const order = e => (!e.from ? 2000 : inSeason(e) ? daysUntil(e) - 1000 : daysUntil(e));
  const events = EVENTS.filter(e => !e.removed).sort((a, b) => order(a) - order(b));
  return <section aria-label="Card events">
    <div className="own-head"><div><h1>Card events</h1><p>The celebrations people can send at trendyshop.app/card. The menu and the shop follow this list.</p></div>
      {!editing && <button type="button" className="own-btn" data-testid="event-add" disabled={!ready} onClick={() => { setGood(''); setError(''); setEditing(EMPTY); }}><Plus size={16} aria-hidden="true" /> Add an event</button>}</div>
    {good && <p className="own-good own-gap" role="status">{good}</p>}
    {error && !editing && <p className="own-alert own-gap" role="alert">{error}</p>}
    {!ready && busy && <p className="own-hint">Opening your events…</p>}
    {editing ? <EventForm key={editing.id || 'new'} start={editing} busy={busy} error={error} onCancel={() => { setEditing(null); setError(''); }} onSave={event => run({ action: 'save', event }, `${event.name.en} is saved. Visitors see it within a few minutes.`)} />
      : ready && <ul className="own-members">{events.map(e => { const [tone, label] = status(e); return <li key={e.id} className="own-event" data-testid={'owner-event-' + e.id}>
        <div><strong>{e.name.en}</strong><small>{e.greeting.en}</small></div>
        <div>{e.from ? `${nice(e.from)} to ${nice(e.to)}` : 'No dates'}<small>{e.from ? `The day: ${nice(e.day)}` : ''}</small></div>
        <Tag tone={tone}>{label}</Tag>
        <div className="own-actions">{removing === e.id ? <>
          <span className="own-hint">Remove it? Cards already sent still open.</span>
          <button type="button" className="own-btn is-danger" data-testid="event-remove-yes" disabled={busy} onClick={() => run({ action: 'remove', event: e }, `${e.name.en} is removed.`)}>Yes, remove</button>
          <button type="button" className="own-btn" disabled={busy} onClick={() => setRemoving('')}>Keep it</button></> : <>
          <button type="button" className="own-btn" disabled={busy} onClick={() => { setGood(''); setError(''); setEditing({ ...EMPTY, ...e }); }}><Pencil size={16} aria-hidden="true" /> Edit</button>
          <button type="button" className="own-btn" disabled={busy} onClick={() => run({ action: 'save', event: { ...e, show: !e.show } }, e.show ? `${e.name.en} is hidden.` : `${e.name.en} can be shown again.`)}>{e.show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />} {e.show ? 'Hide' : 'Show'}</button>
          <button type="button" className="own-btn is-quiet" disabled={busy} aria-label={`Remove ${e.name.en}`} onClick={() => setRemoving(e.id)}><Trash2 size={16} aria-hidden="true" /> Remove</button></>}
        </div></li>; })}</ul>}
    {!editing && <p className="own-gap"><a href="/card/" target="_blank" rel="noopener">See the card page <ExternalLink size={14} aria-hidden="true" /></a></p>}
  </section>;
}
