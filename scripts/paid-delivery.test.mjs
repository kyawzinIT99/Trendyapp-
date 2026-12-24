import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { workflow } from '../n8n/build-paid-delivery-workflow.mjs';
import { CHECKOUT_PRODUCTS } from '../supabase/functions/trendy-paid-packs/stripe.js';

const js = name => workflow.nodes.find(n => n.name === name).parameters.jsCode;
const good = { email: 'mum@example.com', code: 'CLUB-ABCD-1234', product: 'club-monthly', idempotencyKey: 'cs_test_123456',
  amount: 14900, currency: 'thb', until: '2027-01-24T00:00:00.000Z', test: true };
const prepare = (body, data = {}) => new Function('$input', '$getWorkflowStaticData', js('Prepare messages'))(
  { first: () => ({ json: { body } }) }, () => data)[0].json;
const mark = (key, data) => new Function('$', '$getWorkflowStaticData', js('Remember it was sent'))(
  () => ({ first: () => ({ json: { key } }) }), () => data);

test('customer gets the code, owner gets the sale without the code', () => {
  const m = prepare(good);
  assert.equal(m.valid, true);
  assert.equal(m.duplicate, false);
  assert.match(m.subject, /^\[TEST\] /);
  assert.match(m.html, /CLUB-ABCD-1234/);
  assert.match(m.html, /149 THB/);
  assert.match(m.html, /want to cancel\? Reply to this email/);
  assert.match(m.telegram, /CUSTOMER HAS PAID[^]*149 THB[^]*mum@example\.com/);
  assert.doesNotMatch(m.telegram, /CLUB-/);
});

test('every product on sale has a message, and bad requests send nothing', () => {
  for (const [product, p] of Object.entries(CHECKOUT_PRODUCTS)) {
    assert.equal(prepare({ ...good, product, code: p.kind === 'club' ? good.code : 'TRN-ABCD-1234', amount: p.amount, currency: p.currency }).valid, true, product);
  }
  for (const bad of [{ email: 'a@b.com,c@d.com' }, { email: 'x' }, { product: 'other' }, { product: 'toString' }, { code: 'TRN-ABCD-1234' },
    { code: '<b>' }, { amount: 0 }, { amount: '14900' }, { currency: 'xxx' }, { idempotencyKey: '' }, { test: false }, { test: undefined }, { until: '' }]) {
    assert.deepEqual(prepare({ ...good, ...bad }), { valid: false, duplicate: false }, JSON.stringify(bad));
  }
});

test('a repeated request is recognised after the email went out', () => {
  const data = { sent: { old: 1 } };
  mark(good.idempotencyKey, data);
  assert.deepEqual(Object.keys(data.sent), [good.idempotencyKey]);
  assert.equal(prepare(good, data).duplicate, true);
  assert.equal(prepare({ ...good, idempotencyKey: 'cs_test_another' }, data).duplicate, false);
});

test('workflow answers before Telegram, keeps no history, and the saved file is current', async () => {
  const next = n => workflow.connections[n].main.map(o => o.map(t => t.node));
  assert.deepEqual(next('Email code to customer'), [['Remember it was sent'], ['Respond email failed']]);
  assert.equal(workflow.nodes.find(n => n.name === 'Email code to customer').parameters.fromEmail, 'Trendy Studio <hello@trendyshop.app>');
  assert.deepEqual(next('Respond accepted'), [['Tell owner on Telegram']]);
  assert.equal(workflow.settings.saveDataSuccessExecution, 'none');
  assert.equal(workflow.settings.saveDataErrorExecution, 'none');
  assert.equal(workflow.nodes[0].parameters.authentication, 'headerAuth');
  const saved = JSON.parse(await readFile(new URL('../n8n/trendy-paid-delivery.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved, JSON.parse(JSON.stringify(workflow)));
});
