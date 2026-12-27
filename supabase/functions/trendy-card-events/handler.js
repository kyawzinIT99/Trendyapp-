const LANGS = ['en', 'my', 'zh', 'th', 'ko', 'ja'];
// Letters of the three events built into the page. A letter is never reused, because sent cards carry it.
const BUILT_IN = { christmas: 'x', 'new-year': 'n', 'any-day': 'a' };
const VOICES = { christmas: 'merry-christmas', 'new-year': 'happy-new-year' };
const ORIGINS = new Set(['https://trendyshop.app', 'https://www.trendyshop.app', 'http://127.0.0.1:5187', 'http://localhost:5187']);

class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }

function sameText(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let different = x.length ^ y.length;
  for (let i = 0; i < x.length; i += 1) different |= x[i] ^ (y[i % (y.length || 1)] ?? 0);
  return different === 0;
}
const plain = (value, max) => [...String(value ?? '').normalize('NFC').replace(/[\p{Cc}<>]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('');
function words(value, max, label) {
  const out = {};
  for (const lang of LANGS) { const text = plain(value?.[lang], max); if (text) out[lang] = text; }
  if (!out.en) throw new Refused(400, `Write the ${label} in English.`);
  return out;
}
function monthDay(value) {
  const found = /^(\d\d)-(\d\d)$/.exec(value || '');
  const date = found && new Date(Date.UTC(2028, found[1] - 1, +found[2]));
  if (!date || date.getUTCMonth() !== found[1] - 1 || date.getUTCDate() !== +found[2]) throw new Refused(400, 'Choose all three dates.');
  return value;
}

// Keeps only what the card page knows, so nothing else can reach customers.
export function cleanEvent(input) {
  const event = { show: input?.show !== false, scene: input?.scene === 'tree' ? 'tree' : 'sky', year: input?.year === true, name: words(input?.name, 24, 'name'), greeting: words(input?.greeting, 40, 'greeting') };
  if (input?.from || input?.day || input?.to) {
    Object.assign(event, { from: monthDay(input.from), day: monthDay(input.day), to: monthDay(input.to) });
    const inside = event.from <= event.to ? event.day >= event.from && event.day <= event.to : event.day >= event.from || event.day <= event.to;
    if (!inside) throw new Refused(400, 'The day must be between the first and the last date.');
  }
  return event;
}
const asEvent = row => ({ ...row.data, id: row.id, code: row.code, ...(VOICES[row.id] ? { voice: VOICES[row.id] } : {}), ...(row.removed ? { removed: true, show: false } : {}) });

export function createCardEventsHandler({ store, adminSecret }) {
  async function save(input) {
    const data = cleanEvent(input), rows = await store.list();
    let row = rows.find(r => r.id === input.id);
    if (input.id && !row && !BUILT_IN[input.id]) throw new Refused(404, 'That event is no longer there. Open the page again.');
    const id = input.id || data.name.en.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    if (!input.id) {
      if (id.length < 2) throw new Refused(400, 'Write a longer name in English.');
      row = rows.find(r => r.id === id);
      if ((row && !row.removed) || (!row && BUILT_IN[id])) throw new Refused(409, 'There is already an event with that name.');
    }
    const taken = new Set([...Object.values(BUILT_IN), ...rows.map(r => r.code)]);
    const code = row?.code || BUILT_IN[id] || [...'bcdefghijklmopqrstuvwyz'].find(c => !taken.has(c));
    if (!code) throw new Refused(409, 'All places for events are used. Edit an old event instead.');
    await store.put({ id, code, data, removed: false });
  }
  async function remove(input) {
    const row = (await store.list()).find(r => r.id === input.id);
    if (row) return store.put({ ...row, removed: true });
    if (!BUILT_IN[input.id]) throw new Refused(404, 'That event is no longer there. Open the page again.');
    return store.put({ id: input.id, code: BUILT_IN[input.id], data: cleanEvent(input), removed: true });
  }

  return async function handle(request) {
    const origin = request.headers.get('origin') || '';
    const headers = { 'Content-Type': 'application/json', Vary: 'Origin', 'Access-Control-Allow-Origin': ORIGINS.has(origin) ? origin : 'https://trendyshop.app',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, x-trendy-admin-secret' };
    const answer = (status, body, cache = 'no-store') => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Cache-Control': cache } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      if (request.method === 'GET') return answer(200, { events: (await store.list()).map(asEvent) }, 'public, max-age=60');
      if (request.method !== 'POST') throw new Refused(405, 'Not allowed.');
      if (!adminSecret || !sameText(request.headers.get('x-trendy-admin-secret') || '', adminSecret)) throw new Refused(401, 'Unauthorized admin request.');
      const text = await request.text();
      if (text.length > 6000) throw new Refused(413, 'That is too long.');
      let body; try { body = JSON.parse(text); } catch { throw new Refused(400, 'That did not work. Try again.'); }
      if (body?.action === 'save') await save(body.event || {});
      else if (body?.action === 'remove') await remove(body.event || {});
      else if (body?.action !== 'list') throw new Refused(400, 'That did not work. Try again.');
      return answer(200, { events: (await store.list()).map(asEvent) });
    } catch (error) {
      if (error instanceof Refused) return answer(error.status, { error: error.message });
      console.error('card events failed', error?.name);
      return answer(500, { error: 'The server could not save that. Try again.' });
    }
  };
}
