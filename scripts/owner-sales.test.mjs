import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaidPacksHandler } from '../supabase/functions/trendy-paid-packs/handler.js';
import { bestBooks, paymentsByDay, summarizeSales } from '../src/coloring/salesSummary.js';

const NOW = new Date('2026-12-25T05:00:00Z');
const at = iso => Date.parse(iso) / 1000;
const session = (id, more) => ({ id: 'cs_live_' + id, livemode: true, payment_status: 'paid', customer_details: { email: id + '@example.invalid', name: 'Buyer ' + id }, ...more });
const charge = (id, created, more) => ({ id: 'ch_' + id, livemode: true, paid: true, status: 'succeeded', created: at(created), amount_refunded: 0, ...more });
const sessions = [
  session('book', { mode: 'payment', payment_intent: 'pi_1', metadata: { pack_id: 'world-fuji' },
    custom_fields: [{ key: 'telegram', type: 'text', text: { value: '@fuji_fan' } }] }),
  session('vip', { mode: 'subscription', customer: 'cus_1', subscription: 'sub_1', metadata: { plan_id: 'club-monthly' } }),
  session('back', { mode: 'payment', payment_intent: 'pi_2', metadata: { pack_id: 'cozy-cute-bold-easy' } }),
  session('other', { mode: 'payment', payment_intent: 'pi_9', metadata: {} }),
  session('unpaid', { mode: 'payment', payment_status: 'unpaid', payment_intent: 'pi_8', metadata: { pack_id: 'world-fuji' } }),
];
const charges = [
  charge('renew', '2026-12-24T01:00:00Z', { amount: 14900, currency: 'thb', customer: 'cus_1', invoice: 'in_2' }),
  charge('book', '2026-12-23T01:00:00Z', { payment_method_details: { type: 'card', card: { last4: '4242', wallet: { type: 'apple_pay' } } }, amount: 200, currency: 'usd', payment_intent: 'pi_1' }),
  charge('back', '2026-12-22T01:00:00Z', { amount: 6900, currency: 'thb', payment_intent: 'pi_2', amount_refunded: 6900 }),
  charge('vip', '2026-11-24T01:00:00Z', { amount: 14900, currency: 'thb', customer: 'cus_1', invoice: 'in_1' }),
  charge('other', '2026-12-21T01:00:00Z', { amount: 99900, currency: 'thb', payment_intent: 'pi_9' }),
  charge('failed', '2026-12-21T01:00:00Z', { amount: 200, currency: 'usd', payment_intent: 'pi_1', paid: false, status: 'failed' }),
];
const subs = [
  { id: 'a', channel: 'stripe', contact: 'sub_1', member_code: 'CLUB-PAID-0001', status: 'active', renews_at: '2027-01-24T00:00:00Z', last_unlocked_at: '2026-11-25T00:00:00Z' },
  { id: 'b', channel: 'manual', contact: 'home', member_name: 'Sunshine Home', member_code: 'CLUB-GIFT-0002', status: 'active', started_at: '2026-12-01T00:00:00Z', renews_at: '2027-01-30T00:00:00Z' },
  { id: 'c', channel: 'telegram', contact: 'old', member_code: 'CLUB-GIFT-0003', status: 'active', renews_at: '2026-12-01T00:00:00Z' },
];
function make({ pageSize = 100, livemode = true } = {}) {
  const urls = [];
  const handler = createPaidPacksHandler({
    adminSecret: 'owner', now: () => NOW,
    stripeConfig: { live: true, key: 'rk_live_x', secret: 'whsec_x', prices: {}, deliver: async () => {} },
    store: { syncStripe: async () => assert.fail('must not write'), listSubscriptions: async () => subs,
      listStripeReceipts: async () => [{ session_id: 'cs_live_vip', state: 'sent' }, { session_id: 'cs_live_back', state: 'revoked' }],
      listStripeOrders: async () => [{ payment_ref: 'cs_live_book', download_count: 2 }] },
    fetchFn: async (url, options) => {
      assert.ok(!options.method || options.method === 'GET', 'only reads Stripe');
      urls.push(url);
      const u = new URL(url), rows = u.pathname.endsWith('/charges') ? charges : sessions;
      if (rows === sessions) assert.equal(u.searchParams.get('status'), 'complete');
      const from = rows.findIndex(r => r.id === u.searchParams.get('starting_after')) + 1;
      return Response.json({ object: 'list', data: rows.slice(from, from + pageSize).map(r => ({ ...r, livemode })), has_more: from + pageSize < rows.length });
    },
  });
  const call = secret => handler(new Request('https://x.test/functions/v1/trendy-paid-packs', { method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://trendyshop.app', 'x-trendy-admin-secret': secret }, body: JSON.stringify({ action: 'owner_sales' }) }));
  return { call, urls };
}

test('the sales page needs the admin password before it reads anything', async () => {
  const { call, urls } = make();
  assert.equal((await call('wrong')).status, 401);
  assert.equal((await call('')).status, 401);
  assert.equal(urls.length, 0);
});

test('sales list real Trendy payments, keep gifts apart and never show codes', async () => {
  const res = await make().call('owner');
  assert.equal(res.status, 200);
  const text = await res.text(), data = JSON.parse(text);
  assert.doesNotMatch(text, /CLUB-|TRN-|4242|cs_live_|sub_1|cus_|99900/);
  assert.equal(data.complete, true);
  assert.equal(data.testMode, false);
  assert.deepEqual(data.payments.map(p => [p.product, p.renewal, p.code, p.amount, p.refunded, p.downloads]), [
    ['club-monthly', true, 'sent', 14900, 0, 0],
    ['world-fuji', false, 'missing', 200, 0, 2],
    ['cozy-cute-bold-easy', false, 'revoked', 6900, 6900, 0],
    ['club-monthly', false, 'sent', 14900, 0, 0],
  ]);
  assert.deepEqual(data.payments.slice(0, 2).map(p => [p.name, p.telegram, p.method]), [['Buyer vip', '', ''], ['Buyer book', '@fuji_fan', 'apple_pay']]);
  assert.deepEqual(data.given.map(g => [g.name, g.contact, g.active]), [['Sunshine Home', 'home', true], ['', 'old', false]]);
  assert.deepEqual(summarizeSales(data, NOW), { month: [['thb', 14900], ['usd', 200]], all: [['thb', 29800], ['usd', 200]], books: 1, vips: 1, attention: 1, givenActive: 1 });
});

test('long lists are read in pages and a cut list says so', async () => {
  const paged = await (await make({ pageSize: 2 }).call('owner')).json();
  assert.equal(paged.payments.length, 4);
  assert.equal(paged.complete, true);
  const cut = await (await make({ pageSize: 1 }).call('owner')).json();
  assert.equal(cut.complete, false);
});

test('test-mode payments are refused, not shown as sales', async () => {
  assert.equal((await make({ livemode: false }).call('owner')).status, 502);
});

test('the 30-day chart and best sellers count only what was paid for', () => {
  const now = new Date(2026, 11, 25, 12);
  const pay = (product, daysAgo, refunded = 0) => ({ product, amount: 200, refunded, paidAt: new Date(2026, 11, 25 - daysAgo, 23, 30).toISOString() });
  const payments = [pay('world-fuji', 0), pay('world-moon', 0), pay('world-fuji', 29), pay('world-fuji', 30), pay('club-monthly', 1), pay('world-reef', 2, 200)];
  const days = paymentsByDay(payments, now);
  assert.equal(days.length, 30);
  assert.deepEqual([days[29].count, days[28].count, days[27].count, days[0].count], [2, 1, 1, 1]);
  assert.equal(days.reduce((sum, d) => sum + d.count, 0), 5);
  assert.deepEqual(bestBooks(payments), [{ product: 'world-fuji', count: 3 }, { product: 'world-moon', count: 1 }]);
  assert.deepEqual(bestBooks([]), []);
});
