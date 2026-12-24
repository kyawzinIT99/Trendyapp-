import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { workflow } from '../n8n/build-gift-code-workflow.mjs';

const js = workflow.nodes.find(n => n.name === 'Prepare gift email').parameters.jsCode;
const good = { email: 'home@example.com', code: 'CLUB-ABCD-1234', name: 'Sunshine <b>Home</b>', until: '2027-01-24T00:00:00.000Z', devices: 3, idempotencyKey: 'gift_row-1_123' };
const prepare = body => new Function('$input', js)({ first: () => ({ json: { body } }) })[0].json;

test('gift email shows the code, end date and devices, and never says it was paid', () => {
  const m = prepare(good);
  assert.equal(m.valid, true);
  assert.match(m.html, /CLUB-ABCD-1234[^]*2027-01-24[^]*3 devices/);
  assert.match(m.html, /nothing to pay/);
  assert.doesNotMatch(m.html, /<b>Home|Thank you for your payment|renews/i);
  assert.match(prepare({ ...good, name: '' }).html, /Hello,/);
});

test('bad gift requests send nothing', () => {
  for (const bad of [{ email: 'a@b.com,c@d.com' }, { email: '' }, { code: 'TRN-ABCD-1234' }, { code: '<b>' }, { until: '' }, { devices: 0 }, { devices: '3' }, { idempotencyKey: 'cs_live_1234' }]) {
    assert.deepEqual(prepare({ ...good, ...bad }), { valid: false }, JSON.stringify(bad));
  }
});

test('gift workflow is locked, keeps no history, and the saved file is current', async () => {
  assert.equal(workflow.nodes[0].parameters.authentication, 'headerAuth');
  assert.equal(workflow.nodes[0].parameters.path, 'trendy-gift-code');
  assert.equal(workflow.nodes.find(n => n.name === 'Email gift code').parameters.fromEmail, 'Trendy Studio <hello@trendyshop.app>');
  assert.equal(workflow.nodes.find(n => n.name === 'Email gift code').parameters.options.replyTo, 'SET_IN_N8N');
  assert.equal(workflow.settings.saveDataSuccessExecution, 'none');
  assert.equal(workflow.settings.saveDataErrorExecution, 'none');
  const saved = JSON.parse(await readFile(new URL('../n8n/trendy-gift-code.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved, JSON.parse(JSON.stringify(workflow)));
});
