import { ACTIONS } from './actions.js';

const ORIGINS = new Set(['https://trendyshop.app', 'https://www.trendyshop.app']);
const DAY = 86400000, BANGKOK = 7 * 3600000;

function sameText(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let different = x.length ^ y.length;
  for (let i = 0; i < x.length; i += 1) different |= x[i] ^ (y[i % (y.length || 1)] ?? 0);
  return different === 0;
}
export const bangkokDay = (time, back = 0) => new Date(time + BANGKOK - back * DAY).toISOString().slice(0, 10);

// A visitor's page sends one action name and nothing else. The owner, with the admin password, reads the totals.
export function createReportHandler({ store, adminSecret, now = Date.now, perMinute = 600 }) {
  let minute = 0, used = 0;
  return async function handle(request) {
    const origin = request.headers.get('origin') || '';
    const headers = { Vary: 'Origin', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': ORIGINS.has(origin) ? origin : 'https://trendyshop.app',
      'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, x-trendy-admin-secret' };
    const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return answer(405, { error: 'Not allowed.' });
    try {
      const secret = request.headers.get('x-trendy-admin-secret');
      if (secret !== null) {
        if (!adminSecret || !sameText(secret, adminSecret)) return answer(401, { error: 'Unauthorized admin request.' });
        const time = now(), rows = await store.since(bangkokDay(time, 29));
        return answer(200, { today: bangkokDay(time), first: await store.first(), rows: rows.map(({ day, action, n }) => ({ day, action, n: Number(n) })) });
      }
      if (!ORIGINS.has(origin)) return answer(403, { error: 'Not allowed.' });
      if (Number(request.headers.get('content-length')) > 40) return answer(413, { error: 'Not allowed.' });
      const action = (await request.text()).trim();
      if (!ACTIONS.has(action)) return answer(400, { error: 'Not allowed.' });
      // A brake for a runaway page. It counts requests, never who sent them.
      const m = Math.floor(now() / 60000);
      if (m !== minute) { minute = m; used = 0; }
      used += 1;
      if (used > perMinute) return answer(429, { error: 'Too many.' });
      await store.add(action);
      return new Response(null, { status: 204, headers });
    } catch (error) {
      console.error('report failed', error?.name);
      return answer(500, { error: 'The server could not answer. Try again.' });
    }
  };
}
