import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { workflow } from '../n8n/build-vip-auto-reply-workflow.mjs';

const code = workflow.nodes.find(n => n.name === 'Check limits').parameters.jsCode;
const run = (json, data = {}) => new Function('$input', '$getWorkflowStaticData', code)({ first: () => ({ json }) }, () => data);

test('a request gets one reply per address per day, without storing the address', () => {
  const data = {};
  assert.equal(run({ buyerEmail: ' Mum@Example.com ' }, data)[0].json.email, 'mum@example.com');
  assert.deepEqual(run({ buyerEmail: 'mum@example.com' }, data), []);
  assert.doesNotMatch(JSON.stringify(data), /mum|example/);
  for (const key of Object.keys(data.replied)) data.replied[key] -= 86400001;
  assert.equal(run({ buyerEmail: 'mum@example.com' }, data).length, 1);
});

test('the daily maximum stops a flood', () => {
  const data = {};
  let sent = 0;
  for (let i = 0; i < 100; i++) sent += run({ buyerEmail: `a${i}@example.com` }, data).length;
  assert.equal(sent, 30);
});

test('bad addresses send nothing and visitor text never reaches the email', () => {
  for (const buyerEmail of ['x', 'a@b.com,c@d.com', 'a@b.com\nBcc:c@d.com', '<a@b.com>', null, ['a@b.com'], 'a'.repeat(250) + '@b.com']) {
    assert.deepEqual(run({ buyerEmail }), []);
  }
  const mail = run({ buyerEmail: 'mum@example.com', memberName: 'WIN MONEY http://bad.invalid' })[0].json;
  assert.doesNotMatch(JSON.stringify(mail), /WIN MONEY|bad\.invalid/);
  assert.match(mail.html, /149 THB[^]*1,190 THB[^]*renews automatically/);
});

test('the saved workflow file matches its source and holds no logins', async () => {
  const saved = JSON.parse(await readFile(new URL('../n8n/trendy-vip-auto-reply.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved, workflow);
  assert.ok(saved.nodes.every(n => !n.credentials));
});
