import test from 'node:test';
import assert from 'node:assert/strict';
import { createCardEventsHandler } from '../supabase/functions/trendy-card-events/handler.js';
import { EVENTS, eventsNow, layOver } from '../src/card/events.js';
import { decodeCard, encodeCard } from '../src/card/link.js';

const SECRET = 'a'.repeat(64);
function setup() {
  const rows = [];
  const handle = createCardEventsHandler({ adminSecret: SECRET, store: { list: async () => rows.map(r => ({ ...r })), put: async row => { const i = rows.findIndex(r => r.id === row.id); if (i >= 0) rows[i] = row; else rows.push(row); } } });
  const post = async (body, secret = SECRET) => { const res = await handle(new Request('https://x/', { method: 'POST', headers: { 'x-trendy-admin-secret': secret, origin: 'https://trendyshop.app' }, body: typeof body === 'string' ? body : JSON.stringify(body) })); return { status: res.status, ...(await res.json()) }; };
  return { rows, handle, post };
}
const valentine = { name: { en: "Valentine's Day", my: 'ချစ်သူများနေ့' }, greeting: { en: "Happy Valentine's Day" }, scene: 'sky', year: false, show: true, from: '02-01', day: '02-14', to: '02-15' };

test('only the owner can change events, and visitors can only read', async () => {
  const { rows, handle, post } = setup();
  for (const bad of ['', 'b'.repeat(64), SECRET + 'a', SECRET.slice(1)]) assert.equal((await post({ action: 'save', event: valentine }, bad)).status, 401);
  assert.equal(rows.length, 0);
  const locked = createCardEventsHandler({ adminSecret: '', store: {} });
  assert.equal((await locked(new Request('https://x/', { method: 'POST', body: '{}' }))).status, 401);
  assert.deepEqual(await (await handle(new Request('https://x/'))).json(), { events: [] });
  assert.equal((await handle(new Request('https://x/', { method: 'DELETE' }))).status, 405);
});

test('add, edit, hide and remove, and cards already sent still open', async () => {
  const { post } = setup();
  let got = await post({ action: 'save', event: valentine });
  assert.equal(got.status, 200); assert.equal(got.events[0].id, 'valentine-s-day'); assert.equal(got.events[0].code, 'b');
  layOver(got.events);
  assert.equal(eventsNow(new Date('2027-02-10T12:00'))[0].id, 'valentine-s-day');
  const link = encodeCard({ event: 'valentine-s-day', year: 2027, lang: 'en', wish: 0, lights: [], to: 'Mia', from: '' });
  const open = () => { const url = new URL('https://x/card/' + link); return decodeCard(url.search, url.hash); };
  assert.equal(open().to, 'Mia');
  assert.equal((await post({ action: 'save', event: valentine })).status, 409);
  got = await post({ action: 'save', event: { ...got.events[0], day: '02-13', show: false } });
  assert.equal(got.events[0].code, 'b'); layOver(got.events);
  assert.equal(eventsNow(new Date('2027-02-10T12:00'))[0].id, 'any-day');
  got = await post({ action: 'remove', event: got.events[0] });
  assert.equal(got.events[0].removed, true); layOver(got.events);
  assert.equal(open().event, 'valentine-s-day');
  assert.equal((await post({ action: 'save', event: { ...valentine, name: { en: 'Eid' } } })).events[1].code, 'c');
  layOver([]); assert.equal(EVENTS.length, 3); assert.equal(open(), null);
});

test('built-in events keep their letter and voice', async () => {
  const { post } = setup(), ny = EVENTS.find(e => e.id === 'new-year');
  const got = await post({ action: 'save', event: { ...ny, code: 'z', voice: 'x', to: '01-20', extra: '<script>' } });
  assert.deepEqual([got.events[0].code, got.events[0].voice, got.events[0].to, got.events[0].extra], ['n', 'happy-new-year', '01-20', undefined]);
  assert.equal((await post({ action: 'remove', event: EVENTS.find(e => e.id === 'christmas') })).events[1].show, false);
});

test('wrong dates, missing words and code are refused or cleaned', async () => {
  const { post } = setup(), say = async change => (await post({ action: 'save', event: { ...valentine, ...change } }));
  for (const bad of [{ from: '13-01' }, { day: '02-30' }, { to: '' }, { day: '06-01' }, { name: {} }, { greeting: { my: 'x' } }]) assert.equal((await say(bad)).status, 400);
  assert.equal((await say({ greeting: { en: '<b>Hi</b> '.repeat(20) } })).events[0].greeting.en.includes('<'), false);
  assert.equal((await post('x'.repeat(7000))).status, 413); assert.equal((await post('nope')).status, 400);
  assert.equal((await post({ action: 'save', event: { ...valentine, id: 'ghost' } })).status, 404);
});
