import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { EVENTS, eventsNow, yearFor } from '../src/card/events.js';
import { cleanName, decodeCard, encodeCard } from '../src/card/link.js';
import { keys, LANGS } from '../src/card/words.js';

const lights = Array.from({ length: 20 }, (_, i) => ({ x: i, y: 35 - i, shape: i % 4, colour: i % 6 }));
const open = link => { const url = new URL('https://trendyshop.app/card/' + link); return decodeCard(url.search, url.hash); };

test('a card comes back from its link exactly, in every language and event', () => {
  for (const event of EVENTS) for (const lang of LANGS) {
    const card = { event: event.id, year: 2027, lang, wish: 2, lights, to: 'မေသူ', from: 'José 小明' };
    assert.deepEqual(open(encodeCard(card)), card);
  }
});

test('names are never in the part of the link that a server sees', () => {
  const link = encodeCard({ event: 'new-year', year: 2027, lang: 'en', wish: 0, lights, to: 'Mia', from: 'Leo' });
  const plain = encodeCard({ event: 'new-year', year: 2027, lang: 'en', wish: 0, lights, to: '', from: '' });
  assert.equal(link.split('#')[0], plain);
});

test('a cut or changed link never breaks the page', () => {
  const link = encodeCard({ event: 'christmas', year: 2026, lang: 'my', wish: 1, lights, to: 'မေသူ', from: 'မေသူ' });
  for (let i = link.indexOf('#'); i < link.length; i += 1) assert.equal(open(link.slice(0, i)).lights.length, 20);
  for (const bad of ['', '?c=', '?c=q2700', '?c=n2790', '?c=n2700zz99', '?c=n2700<script>']) assert.equal(open(bad), null);
  assert.equal(open('?c=n2700#%%%.x').to, '');
});

test('a name cannot carry a web address or code', () => {
  assert.equal(cleanName('http://bad.example/<b>'), 'httpbadexampleb');
  assert.equal([...cleanName('ก'.repeat(50))].length, 20);
});

test('events are complete, and the right one is offered on the day', () => {
  assert.equal(new Set(EVENTS.map(e => e.code)).size, EVENTS.length);
  for (const e of EVENTS) {
    for (const lang of LANGS) assert.ok(e.name[lang] && e.greeting[lang], e.id + lang);
    if (e.voice) assert.ok(existsSync(new URL(`../src/card/pip-${e.voice}.mp3`, import.meta.url)));
  }
  const on = day => eventsNow(new Date(day + 'T12:00'))[0].id;
  assert.equal(on('2026-12-20'), 'christmas'); assert.equal(on('2026-12-27'), 'new-year');
  assert.equal(on('2027-01-01'), 'new-year'); assert.equal(on('2027-03-01'), 'any-day');
  assert.equal(yearFor(new Date('2026-12-27T12:00')), 2027); assert.equal(yearFor(new Date('2027-01-02T12:00')), 2027);
});

test('every sentence exists in all six languages', () => { for (const [k, v] of Object.entries(keys)) assert.equal(v.filter(Boolean).length, 6, k); });

test('the page keeps the card inside its link', () => {
  assert.doesNotMatch(readFileSync(new URL('../card/index.html', import.meta.url), 'utf8'), /property="og:url"|rel="canonical"/);
});
