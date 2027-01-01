import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { ACTIONS, TOOLS } from '../supabase/functions/trendy-report/actions.js';
import { bangkokDay, createReportHandler } from '../supabase/functions/trendy-report/handler.js';
import { actionsByDay, sumActions } from '../src/coloring/reportSummary.js';

const SECRET = 'a'.repeat(64), SITE = 'https://trendyshop.app';
function setup(more = {}) {
  const added = [], asked = [];
  const store = { add: async a => { added.push(a); }, since: async day => { asked.push(day); return [{ day: '2026-12-28', action: 'card.share', n: '3', extra: 'x' }]; }, first: async () => '2026-12-28' };
  const handle = createReportHandler({ store, adminSecret: SECRET, now: () => Date.parse('2026-12-28T18:00:00Z'), ...more });
  const send = (body, headers = { origin: SITE }, method = 'POST') => handle(new Request('https://x/', { method, headers, body: method === 'POST' ? body : undefined }));
  return { added, asked, send };
}

test('only known action names from the website are counted, and nothing else is kept', async () => {
  const { added, send } = setup();
  for (const a of ACTIONS) assert.equal((await send(a)).status, 204);
  assert.equal(added.length, ACTIONS.size);
  for (const bad of ['', 'card.share Leo', '{"a":"card.share"}', '__proto__', 'constructor', 'x'.repeat(5000)]) assert.ok([400, 413].includes((await send(bad)).status), bad.slice(0, 20));
  assert.equal((await send('card.share', {})).status, 403);
  assert.equal((await send('card.share', { origin: 'https://evil.example' })).status, 403);
  assert.equal((await send('', { origin: SITE }, 'GET')).status, 405);
  assert.equal(added.length, ACTIONS.size);
});

test('only the owner reads the report', async () => {
  const { added, asked, send } = setup();
  for (const bad of ['', 'b'.repeat(64), SECRET + 'a', SECRET.slice(1)]) assert.equal((await send('', { origin: SITE, 'x-trendy-admin-secret': bad })).status, 401);
  const locked = createReportHandler({ store: {}, adminSecret: '' });
  assert.equal((await locked(new Request('https://x/', { method: 'POST', headers: { 'x-trendy-admin-secret': '' } }))).status, 401);
  assert.equal(asked.length, 0);
  const res = await send('', { origin: SITE, 'x-trendy-admin-secret': SECRET });
  // 18:00 in London is already the next day in Bangkok.
  assert.deepEqual(await res.json(), { today: '2026-12-29', first: '2026-12-28', rows: [{ day: '2026-12-28', action: 'card.share', n: 3 }] });
  assert.deepEqual(asked, ['2026-11-30']);
  assert.equal(added.length, 0);
  assert.equal(bangkokDay(Date.parse('2026-12-28T16:59:59Z')), '2026-12-28');
});

test('a runaway page is stopped, and starts again the next minute', async () => {
  let time = 0;
  const { added, send } = setup({ perMinute: 2, now: () => time });
  assert.deepEqual([(await send('card.open')).status, (await send('card.open')).status, (await send('card.open')).status], [204, 204, 429]);
  time = 60000;
  assert.equal((await send('card.open')).status, 204);
  assert.equal(added.length, 3);
});

test('the website and the report use the same names', () => {
  const used = new Set();
  for (const f of execSync('git ls-files --cached --others --exclude-standard src public', { encoding: 'utf8' }).trim().split('\n').filter(f => /\.(jsx?|html)$/.test(f)))
    for (const [, a] of readFileSync(f, 'utf8').matchAll(/tally(?:Once)?\('([^']+)'/g)) used.add(a);
  // The Telegram bot in n8n counts this one.
  used.add('english.bot');
  assert.deepEqual([...used].sort(), [...ACTIONS].sort());
  assert.equal(TOOLS.flatMap(([, l]) => l).length, ACTIONS.size);
  for (const a of ACTIONS) assert.match(a, /^[a-z]{2,12}[.][a-z]{2,12}$/);
});

test('totals add up for today, 7 days and 30 days', () => {
  const rows = [['2026-12-28', 5], ['2026-12-22', 2], ['2026-12-21', 1], ['2026-11-29', 4]].map(([day, n]) => ({ day, action: 'card.share', n }));
  assert.deepEqual(sumActions(rows, '2026-12-28'), { 'card.share': { today: 5, week: 7, month: 12 } });
  const days = actionsByDay(rows, '2026-12-28');
  assert.equal(days.length, 30);
  assert.deepEqual([days[0].count, days[22].count, days[29].count], [4, 1, 5]);
});

function page({ hostname = 'trendyshop.app', pathname = '/card/', search = '', navigator = {}, store = new Map(), waiting } = {}) {
  const sent = [], notes = [];
  const window = { trendyTallies: waiting };
  vm.runInNewContext(readFileSync('public/trendy-tally.js', 'utf8'), {
    location: { hostname, pathname, search }, navigator: { userAgent: 'Mozilla/5.0 (iPhone) Safari', ...navigator }, URLSearchParams, window, setTimeout: () => {},
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    document: { getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, remove() {} }), body: { append: n => notes.push(n.textContent) } },
    fetch: async (url, o) => { sent.push(o); return { ok: true }; },
  });
  window.trendyTallies.push('card.share');
  return { sent, notes, store };
}
test('a browser sends the action name alone, and only when it should', () => {
  const { sent } = page({ search: '?to=Leo&c=secret', waiting: ['card.open'] });
  assert.deepEqual(sent.map(o => o.body), ['card.open', 'card.share']);
  assert.equal(sent[0].credentials, 'omit'); assert.equal(sent[0].referrerPolicy, 'no-referrer');
  assert.deepEqual(page({ pathname: '/stories/my/stars/' }).sent.map(o => o.body), ['story.open', 'card.share']);
  for (const quiet of [{ hostname: 'localhost' }, { navigator: { webdriver: true } }, { navigator: { doNotTrack: '1' } }, { navigator: { globalPrivacyControl: true } }, { navigator: { userAgent: 'Googlebot/2.1' } }]) assert.equal(page(quiet).sent.length, 0);
});
test('the owner can switch a browser off and on again', () => {
  const off = page({ search: '?count=off' });
  assert.equal(off.sent.length, 0); assert.match(off.notes[0], /off/);
  assert.equal(page({ store: off.store }).sent.length, 0);
  assert.equal(page({ store: off.store, search: '?count=on' }).sent.length, 1);
  assert.match(readFileSync('public/trendy-count.js', 'utf8'), /trendy:count-off/);
});

test('the Trendy Voice page counts one Android download, and no iPhone or in-app taps', () => {
  const html = readFileSync('public/voice/index.html', 'utf8');
  assert.match(html, /<script src="\/trendy-tally\.js" defer>/);
  const code = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
  const taps = (userAgent, times = 1) => {
    const window = {}, heard = [], get = { href: 'file.apk', addEventListener: (_, f, o) => heard.push([f, o?.once]) };
    vm.runInNewContext(code, { window, navigator: { userAgent }, setTimeout: () => {}, document: { getElementById: () => get } });
    for (let i = 0; i < times; i += 1) for (const h of heard) if (h && !h.used) { h[0](); h.used = h[1]; }
    return window.trendyTallies || [];
  };
  assert.deepEqual([...taps('Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile', 3)], ['voice.download']);
  assert.equal(taps('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari').length, 0);
  assert.equal(taps('Mozilla/5.0 (Linux; Android 14; wv) FBAN/FB4A').length, 0);
});
