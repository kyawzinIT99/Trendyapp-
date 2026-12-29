import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { workflow } from '../n8n/build-vip-auto-reply-workflow.mjs';
import { BOOK_SALE } from '../src/shop/products.js';

const code = workflow.nodes.find(n => n.name === 'Check limits').parameters.jsCode;
const runAt = (at, json, data = {}) => new Function('$input', '$getWorkflowStaticData', 'Date', code)({ first: () => ({ json }) }, () => data,
  at ? class extends Date { static now() { return Date.parse(at); } } : Date);
const run = (json, data) => runAt('', json, data);

test('each choice gets one reply per address per day, without storing the address', () => {
  const data = {};
  assert.equal(run({ buyerEmail: ' Mum@Example.com ' }, data)[0].json.email, 'mum@example.com');
  const again = (interest) => run({ buyerEmail: 'mum@example.com', interest }, data)[0].json;
  assert.deepEqual(again(), { skipped: 'repeat' });
  assert.deepEqual(again('vip'), { skipped: 'repeat' });
  for (const choice of ['book', 'question']) {
    assert.equal(again(choice).email, 'mum@example.com');
    assert.deepEqual(again(choice), { skipped: 'repeat' });
  }
  assert.doesNotMatch(JSON.stringify(data), /mum|example/);
  for (const key of Object.keys(data.replied)) data.replied[key] -= 86400001;
  assert.equal(run({ buyerEmail: 'mum@example.com' }, data).length, 1);
});

test('the daily maximum stops a flood', () => {
  const data = {};
  let sent = 0;
  for (let i = 0; i < 100; i++) sent += run({ buyerEmail: `a${i}@example.com` }, data)[0].json.email ? 1 : 0;
  assert.equal(sent, 30);
  assert.deepEqual(run({ buyerEmail: 'new@example.com' }, data), [{ json: { skipped: 'full' } }]);
  assert.deepEqual(workflow.connections['Send now?'].main.map(([to]) => to.node), ['Send reply', 'No new email']);
});

test('bad addresses send nothing and visitor text never reaches the email', () => {
  for (const buyerEmail of ['x', 'a@b.com,c@d.com', 'a@b.com\nBcc:c@d.com', '<a@b.com>', null, ['a@b.com'], 'a'.repeat(250) + '@b.com']) {
    assert.deepEqual(run({ buyerEmail }), []);
  }
  const mail = run({ buyerEmail: 'mum@example.com', memberName: 'WIN MONEY http://bad.invalid' })[0].json;
  assert.doesNotMatch(JSON.stringify(mail), /WIN MONEY|bad\.invalid/);
  assert.match(mail.html, /US\$10 a month[^]*US\$35 a year[^]*renews automatically/);
});

test('the email follows the choice, always covers books and VIP, and ignores anything not on our list', () => {
  const html = (interest) => run({ buyerEmail: 'mum@example.com', interest, note: 'SECRET NOTE' })[0].json;
  const first = (mail) => mail.html.indexOf('Printable books') < mail.html.indexOf('US$10') ? 'book' : 'vip';
  assert.equal(first(html('book')), 'book');
  for (const other of ['vip', 'question', undefined, '<script>', 'constructor']) assert.equal(first(html(other)), 'vip');
  for (const i of ['book', 'vip', 'question', '<script>']) {
    assert.match(html(i).html, /US\$2[^]*https:\/\/trendyshop\.app\/"|https:\/\/trendyshop\.app\/"[^]*US\$2/);
    assert.match(html(i).html, /US\$10[^]*renews automatically/);
    assert.doesNotMatch(JSON.stringify(html(i)), /SECRET NOTE|<script>/);
  }
  assert.match(html('question').html, /received your question/);
});

test('the email gives the New Year price only while the sale runs', () => {
  const html = at => runAt(at, { buyerEmail: 'mum@example.com', interest: 'book', lang: 'my' })[0].json.html;
  for (const at of ['2026-12-30T00:00:00Z', '2027-01-02T16:59:00Z']) assert.match(html(at), /US\$1 each until 2 January 2027[^]*တစ်အုပ် US\$1 /);
  assert.match(html('2027-01-02T17:01:00Z'), /US\$2 each\.[^]*တစ်အုပ် US\$2။/);
  assert.doesNotMatch(html('2027-01-02T17:01:00Z'), /US\$1 /);
  assert.equal(BOOK_SALE.until, Date.parse('2027-01-02T17:00:00Z'));
});

test('the reply is English, with Burmese only for customers using Trendy in Burmese', () => {
  const html = lang => run({ buyerEmail: 'mum@example.com', interest: 'question', lang })[0].json.html;
  for (const lang of [undefined, 'en', 'th', '<script>', ['my', 'x']]) assert.doesNotMatch(html(lang), /[\u1000-\u109f]|<script>/);
  assert.match(html('my'), /received your question[^]*[\u1000-\u109f][^]*For parents/);
});

test('the saved workflow file matches its source and holds no logins', async () => {
  const saved = JSON.parse(await readFile(new URL('../n8n/trendy-vip-auto-reply.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved, workflow);
  assert.ok(saved.nodes.every(n => !n.credentials));
});
