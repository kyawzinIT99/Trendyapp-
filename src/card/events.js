import list from './events.json' with { type: 'json' };

// Each celebration is one entry in events.json. See EVENTS.md.
export const EVENTS = list;
export const eventById = id => EVENTS.find(e => e.id === id) || EVENTS[0];

const DAY = 86400000;
const at = (monthDay, year) => { const [m, d] = monthDay.split('-').map(Number); return Date.UTC(year, m - 1, d); };
const today = now => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

function inSeason(event, now) {
  if (!event.from) return false;
  const t = today(now), y = now.getFullYear(), from = at(event.from, y), to = at(event.to, y);
  return from <= to ? t >= from && t <= to : t >= from || t <= to;
}
function wait(event, now) { const t = today(now), next = at(event.day, now.getFullYear()); return ((next >= t ? next : at(event.day, now.getFullYear() + 1)) - t) / DAY; }

// What the page offers now, the nearest day first. Out of season, the everyday card is there.
export function eventsNow(now = new Date()) {
  const shown = EVENTS.filter(e => e.show), season = shown.filter(e => inSeason(e, now)).sort((a, b) => wait(a, now) - wait(b, now));
  return season.length ? season : shown.filter(e => !e.from);
}
// The year a card is for: late December already greets the next one.
export const yearFor = (now = new Date()) => now.getFullYear() + (now.getMonth() > 5 ? 1 : 0);
