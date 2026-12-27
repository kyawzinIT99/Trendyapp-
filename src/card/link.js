// A whole card fits in its link and nothing is stored. The picture is in ?c=, which every app keeps.
// The names are after the #, which browsers never send to a server.
import { EVENTS, eventById } from './events.js';
import { LANGS, WISHES } from './words.js';

export const MAX_LIGHTS = 20, NAME_MAX = 20, GRID = 35;

// Letters, numbers and simple marks only: no web addresses and nothing that looks like one.
export function cleanName(value) {
  return [...String(value ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\u200c\u200d '’&-]/gu, '').replace(/\s+/g, ' ')].slice(0, NAME_MAX).join('');
}

const pack = name => { let raw = ''; for (const b of new TextEncoder().encode(cleanName(name).trim())) raw += String.fromCharCode(b); return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unpack = code => cleanName(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).trim();

export function encodeCard({ event, year, lang, wish, lights, to, from }) {
  const spots = lights.slice(0, MAX_LIGHTS).map(l => l.x.toString(36) + l.y.toString(36) + l.shape + l.colour).join('');
  return `?c=${eventById(event).code}${String(year % 100).padStart(2, '0')}${LANGS.indexOf(lang)}${wish}${spots}${to || from ? `#${pack(to)}.${pack(from)}` : ''}`;
}

// Anything unexpected in ?c= gives null, and the page simply offers a new card.
export function decodeCard(search, hash = '') {
  const found = /^([a-z])(\d\d)([0-5])(\d)((?:[0-9a-z]{2}[0-3][0-5]){0,20})$/.exec(new URLSearchParams(search).get('c') || '');
  const event = found && EVENTS.find(e => e.code === found[1]);
  if (!event || +found[4] >= WISHES) return null;
  // Some apps cut the end of a long link. The card still opens then, only without the names.
  let to = '', from = '';
  try { const names = /^#([\w-]{0,170})\.([\w-]{0,170})$/.exec(hash); if (names) [to, from] = [unpack(names[1]), unpack(names[2])]; } catch { to = ''; from = ''; }
  return { event: event.id, year: 2000 + +found[2], lang: LANGS[found[3]], wish: +found[4], to, from,
    lights: (found[5].match(/.{4}/g) || []).map(s => ({ x: parseInt(s[0], 36), y: parseInt(s[1], 36), shape: +s[2], colour: +s[3] })) };
}
