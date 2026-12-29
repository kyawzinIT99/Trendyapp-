import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('an app address without a file name opens that page, not an error', async () => {
  const source = await readFile(new URL('./build-mobile.mjs', import.meta.url), 'utf8');
  const script = /<script>(location\.replace\(.*?)<\/script>/.exec(source)[1].replaceAll('\\\\', '\\');
  const open = (url) => {
    let to = '';
    const { pathname, search, hash } = new URL(url, 'https://localhost');
    new Function('location', script)({ pathname, search, hash, replace: (next) => { to = next; } });
    return to;
  };
  assert.equal(open('/'), '/coloring/index.html');
  assert.equal(open('/index.html?lang=my'), '/coloring/index.html?lang=my');
  assert.equal(open('/privacy/'), '/privacy/index.html');
  assert.equal(open('/stories/en/stars'), '/stories/en/stars/index.html');
  assert.equal(open('/coloring/?paint=1#vip-unlock'), '/coloring/index.html?paint=1#vip-unlock');
});

test('the Facebook film with book prices stays out of the phone apps', async () => {
  const source = await readFile(new URL('./build-mobile.mjs', import.meta.url), 'utf8');
  assert.match(source, /rmSync\(path\.join\(OUT_DIR, 'film'\), \{ recursive: true, force: true \}\)/);
  assert.ok(source.indexOf("'film'") < source.indexOf('npx cap sync'));
});

test('the phone apps carry no live AI translator and no story order code', async () => {
  const read = (file) => readFile(new URL(file, import.meta.url), 'utf8');
  const config = await read('../vite.config.js');
  assert.ok(config.indexOf('input.translate') > config.indexOf('if (!isMobile)'));
  assert.doesNotMatch(config, /^\s+translate:/m);
  assert.doesNotMatch(await read('../src/coloring/PaidPacksSection.jsx'), /translate\/index\.html/);
  assert.match(await read('../server/story-pages.js'), /isMobile \? '' : `\s+for \(const orderTgBtn/);
  assert.doesNotMatch(await read('../ios/App/App/Info.plist'), /Live Translate/);
});
