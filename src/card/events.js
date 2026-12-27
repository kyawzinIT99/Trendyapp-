import base from './events.json' with { type: 'json' };

// The three built-in celebrations. The owner's changes from the owner page are laid over them. See EVENTS.md.
export const EVENTS = [...base];
export const eventById = id => EVENTS.find(e => e.id === id) || EVENTS[0];
export const inLang = (words, lang) => words[lang] || words.en;

const URL_BASE = String(import.meta.env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
export const EVENTS_URL = URL_BASE ? `${URL_BASE}/functions/v1/trendy-card-events` : '';
const CACHE = 'trendy_card_events_v1', FRESH = 5 * 60000;

const good = e => e && /^[a-z]$/.test(e.code) && typeof e.id === 'string' && e.name?.en && e.greeting?.en && ['sky', 'tree'].includes(e.scene) && (!e.from || [e.from, e.day, e.to].every(d => /^\d\d-\d\d$/.test(d)));
export function layOver(changes) {
  const next = [...base];
  for (const e of Array.isArray(changes) ? changes.filter(good) : []) { const i = next.findIndex(b => b.id === e.id); if (i >= 0) next[i] = e; else next.push(e); }
  EVENTS.splice(0, EVENTS.length, ...next);
}
export function keepEvents(events) {
  layOver(events);
  try { localStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), events })); } catch { /* private browsing */ }
}
const saved = (() => { try { return JSON.parse(localStorage.getItem(CACHE)); } catch { return null; } })();
if (saved) layOver(saved.events);

let loading = null;
// Asks for the owner's changes at most once a page. Offline or in trouble, the page keeps what it already has.
export function loadEvents() {
  if (!EVENTS_URL || import.meta.env?.VITE_MOBILE_APP === '1' || (saved && Date.now() - saved.at < FRESH && Date.now() >= saved.at)) return Promise.resolve();
  loading ||= fetch(EVENTS_URL, { signal: AbortSignal.timeout(5000) }).then(r => (r.ok ? r.json() : null)).then(d => { if (Array.isArray(d?.events)) keepEvents(d.events); }).catch(() => {});
  return loading;
}

const DAY = 86400000;
const at = (monthDay, year) => { const [m, d] = monthDay.split('-').map(Number); return Date.UTC(year, m - 1, d); };
const today = now => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

export function inSeason(event, now = new Date()) {
  if (!event.from) return false;
  const t = today(now), y = now.getFullYear(), from = at(event.from, y), to = at(event.to, y);
  return from <= to ? t >= from && t <= to : t >= from || t <= to;
}
export function daysUntil(event, now = new Date()) { const t = today(now), next = at(event.day, now.getFullYear()); return ((next >= t ? next : at(event.day, now.getFullYear() + 1)) - t) / DAY; }

// What the page offers now, the nearest day first. Out of season, the everyday card is there.
export function eventsNow(now = new Date()) {
  const shown = EVENTS.filter(e => e.show), season = shown.filter(e => inSeason(e, now)).sort((a, b) => daysUntil(a, now) - daysUntil(b, now));
  return season.length ? season : shown.filter(e => !e.from);
}
// The year a card is for: late December already greets the next one.
export const yearFor = (now = new Date()) => now.getFullYear() + (now.getMonth() > 5 ? 1 : 0);
