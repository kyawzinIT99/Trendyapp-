import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pagePolicy, protectPage } from '../server/page-protection.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('only our own scripts can run on a page', () => {
  const code = 'let a = 1;';
  const policy = pagePolicy(`<script>${code}</script><script src="/x.js"></script><script type="application/ld+json">{}</script>`);
  const scripts = policy.split('; ').find(rule => rule.startsWith('script-src'));
  assert.equal(scripts, `script-src 'self' 'wasm-unsafe-eval' https://telegram.org 'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  assert.match(policy, /object-src 'none'; base-uri 'self'; form-action 'self'/);
  assert.match(protectPage('<meta charset="utf-8"><title>x</title>'), /Content-Security-Policy[^]*name="referrer"/);
});

test('pages keep no script in a button, which the rules would block', () => {
  for (const path of ['index.html', 'coloring/index.html', 'birthday/index.html', 'gift/index.html', 'translate/index.html', 'worksheets/index.html', 'english/index.html', 'card/index.html', 'server/story-pages.js']) {
    assert.doesNotMatch(read(path), /<[a-z][^>]*\son[a-z]+="/i, path);
  }
  assert.doesNotMatch(read('src/services/trendyInvoice.js'), /<script/);
});

test('the owner page does not open inside another website', () => {
  assert.match(read('src/coloring/main.jsx'), /admin && window\.top !== window\.self/);
});

test('customers reach Trendy by Telegram or email only', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src', 'server', 'public'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
    .split('\n').filter(f => /\.(jsx?|html)$/.test(f));
  for (const file of files) {
    let text;
    try { text = read(file); } catch { continue; }
    // The card's share buttons let people write to their own friends. They never hold a number of ours.
    if (file === 'src/card/ShareIcons.jsx') { assert.doesNotMatch(text, /wa\.me\/\d|viber:\/\/(chat|add|contact)|line\.me\/(ti|R\/ti)|\+\d{6}/i, file); continue; }
    assert.doesNotMatch(text, /wa\.me\/|line\.me\/|viber:\/\//i, file);
  }
  assert.match(read('src/coloring/StudioHome.jsx'), /data-testid="footer-email"/);
});
