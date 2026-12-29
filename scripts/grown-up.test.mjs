import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { isRight, leavesTheApp, newQuestion } from '../src/coloring/grownUp.js';

test('the question is one for a grown-up and has one right answer', () => {
  for (const r of [0, 0.5, 0.999]) {
    const q = newQuestion(() => r);
    const [a, b] = q.text.split(' × ').map(Number);
    assert.equal(a * b, q.answer);
    assert.ok(a >= 6 && a <= 9 && b >= 11 && b <= 15);
    assert.ok(isRight(q, ` ${q.answer} `));
    for (const bad of ['', '0', q.answer + 1, q.answer + 'x']) assert.ok(!isRight(q, bad));
  }
});

test('Burmese and Thai digits are accepted', () => {
  assert.ok(isRight({ answer: 108 }, '၁၀၈'));
  assert.ok(isRight({ answer: 96 }, '๙๖'));
});

test('only links that leave the app ask', () => {
  for (const origin of ['https://localhost/coloring/index.html', 'capacitor://localhost/coloring/index.html']) {
    for (const out of ['https://t.me/TrendyAppShop_bot', 'http://example.com', 'mailto:a@b.co', 'tel:+1']) assert.ok(leavesTheApp(out, origin), out);
    for (const inside of ['/privacy/', '../stories/en/dino/', '#packs', new URL('/a.pdf', origin).href, 'blob:' + origin + '/x']) assert.ok(!leavesTheApp(inside, origin), inside);
  }
});

test('the email form in the apps opens only through the grown-up step', () => {
  const code = fs.readFileSync(new URL('../src/coloring/PaidPacksSection.jsx', import.meta.url), 'utf8');
  assert.equal(code.match(/setMobileTab\('register'\)/g).length, 2);
  assert.equal(code.match(/forGrownUps\(\(\) => \{\s*setMobileTab\('register'\)/g).length, 2);
});
