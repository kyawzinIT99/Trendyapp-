import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaidPacksHandler } from '../supabase/functions/trendy-paid-packs/handler.js';
import { createVisitorLimit, limitGroup, visitorAddress, VISITOR_LIMITS } from '../supabase/functions/trendy-paid-packs/visitorLimit.js';

const URL_ = 'https://x.supabase.co/functions/v1/trendy-paid-packs';
const from = ip => new Request(URL_, { headers: ip ? { 'cf-connecting-ip': ip } : {} });

function setup({ count } = {}) {
  const rows = new Map();
  const seen = { counted: 0, lookups: 0 };
  let time = Date.parse('2026-12-26T10:00:10Z');
  const handler = createPaidPacksHandler({
    adminSecret: 'a'.repeat(64),
    now: () => new Date(time),
    store: {
      countVisitor: count || (async (bucket, start) => {
        seen.counted++;
        const key = bucket + start;
        rows.set(key, (rows.get(key) || 0) + 1);
        return rows.get(key);
      }),
      listActivePacks: async () => [],
      findOrderByUnlockCode: async () => { seen.lookups++; return null; },
      findOrderByCode: async () => { seen.lookups++; return null; },
      findSubscriptionByCode: async () => { seen.lookups++; return null; },
    },
  });
  const ask = (body, ip = '198.51.100.7', headers = {}) => handler(new Request(URL_, {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Origin: 'https://trendyshop.app', 'cf-connecting-ip': ip, ...headers },
  }));
  return { ask, handler, rows, seen, later: ms => { time += ms; } };
}
const guess = { action: 'redeem', unlockCode: 'CLUB-AAAA-AAAA', deviceId: 'test-device-0001' };

test('one visitor is slowed down, everyone else carries on, and the limit ends by itself', async () => {
  const { ask, seen, later, rows } = setup();
  for (let i = 0; i < VISITOR_LIMITS.redeem; i++) assert.equal((await ask(guess)).status, 404);
  const refused = await ask(guess);
  assert.equal(refused.status, 429);
  assert.equal(refused.headers.get('Access-Control-Allow-Origin'), 'https://trendyshop.app');
  assert.ok(Number(refused.headers.get('Retry-After')) <= 300);
  assert.match((await refused.json()).error, /Please wait 5 minutes/);
  const { counted, lookups } = seen;
  for (let i = 0; i < 500; i++) assert.equal((await ask(guess)).status, 429);
  assert.deepEqual({ ...seen }, { counted, lookups }, 'a flood costs no database work');
  assert.equal((await ask(guess, '198.51.100.8')).status, 404);
  assert.equal((await ask({ action: 'catalog' })).status, 200, 'the shop still opens for the same visitor');
  assert.ok(![...rows.keys()].some(key => key.includes('198.51')), 'addresses are never stored');
  later(300000);
  assert.equal((await ask(guess)).status, 404);
});

test('a visitor cannot dodge the limit with a typed address', async () => {
  const { ask } = setup();
  for (let i = 0; i < VISITOR_LIMITS.redeem; i++) await ask(guess, undefined, { 'x-forwarded-for': `203.0.113.${i}` });
  assert.equal((await ask(guess, undefined, { 'x-forwarded-for': '203.0.113.250' })).status, 429);
  assert.equal(visitorAddress(from('2001:DB8:1:2:aaaa::1')), visitorAddress(from('2001:db8:1:2:bbbb::9')));
  assert.notEqual(visitorAddress(from('2001:db8:1:2::1')), visitorAddress(from('2001:db8:1:3::1')));
  assert.equal(visitorAddress(from('2001:db8::1')), '2001:db8:0:0');
});

test('VIP rechecks and a buyer waiting for payment fit inside the limits', () => {
  assert.equal(limitGroup('redeem', true), 'redeem_status');
  assert.ok(VISITOR_LIMITS.redeem_status >= 5 * 200, '200 VIP pages behind one address');
  assert.ok(VISITOR_LIMITS.verify_stripe >= 20 * 15, '15 buyers behind one address');
  assert.equal(limitGroup('owner_sales'), 'admin');
  for (const action of ['admin', 'toString', '__proto__', '', 'nonsense']) assert.equal(limitGroup(action), 'other');
});

test('Stripe messages are never counted', async () => {
  const { handler, seen } = setup();
  for (let i = 0; i < 400; i++) {
    const res = await handler(new Request(URL_, { method: 'POST', body: '{}', headers: { 'stripe-signature': 't=1,v1=bad', 'cf-connecting-ip': '198.51.100.7' } }));
    assert.notEqual(res.status, 429);
  }
  assert.equal(seen.counted, 0);
});

test('a broken or slow counter never stops a customer', async () => {
  const { ask } = setup({ count: async () => { throw new Error('down'); } });
  for (let i = 0; i < 100; i++) assert.equal((await ask(guess)).status, 404);
  const slow = createVisitorLimit({ count: () => new Promise(() => {}), timeoutMs: 20 });
  assert.equal(await slow(from('198.51.100.7'), 'checkout'), 0);
  assert.equal(await slow(from(''), 'checkout'), 0);
});
