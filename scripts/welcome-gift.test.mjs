import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { FREE_BIRTHDAY_SCENES, FREE_PAINT_IDS, FREE_STORY_IDS, isStoryFree } from '../src/services/clubAccess.js';
import { WELCOME_GIFT, cleanGift, isGift, joinGifts, markGiftSeen, readGift, refreshGift, unseenGift } from '../src/services/welcomeGift.js';
import { THEMES, PICTURES } from '../src/coloring/catalog.js';
import { gifts } from '../src/gift/offers.js';
import { SCENES } from '../src/birthday/themes.js';

const online = JSON.parse(fs.readFileSync(new URL('../public/app-gift.json', import.meta.url)));
const count = (gift) => Object.values(gift).map((list) => list.length);

test('the gift holds 3 stories, 10 pictures and 3 backgrounds that are VIP elsewhere', () => {
  assert.deepEqual(count(WELCOME_GIFT), [3, 10, 3]);
  for (const id of WELCOME_GIFT.stories) assert.ok(gifts.some((g) => g.id === id) && !FREE_STORY_IDS.has(id), id);
  for (const id of WELCOME_GIFT.pictures) assert.ok(PICTURES.some((p) => p.artId === id) && !FREE_PAINT_IDS.has(id), id);
  for (const id of WELCOME_GIFT.backgrounds) assert.ok(SCENES.some((s) => s.id === id) && !FREE_BIRTHDAY_SCENES.has(id), id);
});

test('every picture in a gifted story can be painted', () => {
  for (const id of WELCOME_GIFT.stories) for (const page of THEMES.find((t) => t.id === 'story-' + id).pages) {
    assert.ok(FREE_PAINT_IDS.has(page.artId) || WELCOME_GIFT.pictures.includes(page.artId), id + ' ' + page.artId);
  }
});

test('the online list names only real items', () => {
  assert.deepEqual(cleanGift(online), online);
  for (const id of online.stories) assert.ok(gifts.some((g) => g.id === id), id);
  for (const id of online.pictures) assert.ok(PICTURES.some((p) => p.artId === id), id);
  for (const id of online.backgrounds) assert.ok(SCENES.some((s) => s.id === id), id);
});

test('the website keeps its own free and VIP items', () => {
  for (const id of WELCOME_GIFT.stories) { assert.equal(isStoryFree(id), false); assert.equal(isGift('stories', id, true), true); }
  assert.equal(isGift('stories', 'dino', true), false);
});

test('a broken list changes nothing', () => {
  for (const bad of [null, 'x', [], { stories: 'dino' }, { stories: [1, '<b>', '../x', ''] }]) assert.deepEqual(count(cleanGift(bad)), [0, 0, 0]);
  assert.deepEqual(count(joinGifts(WELCOME_GIFT, null)), [3, 10, 3]);
});

test('new gifts arrive once a day, are shown once and are never taken back', async () => {
  const saved = [globalThis.window, globalThis.fetch], store = new Map();
  globalThis.window = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
  let calls = 0, answer = { stories: ['dino'] }, sent;
  globalThis.fetch = async (url, options) => { calls++; sent = [url, options]; if (!answer) throw new Error('offline'); return { ok: true, json: async () => answer }; };
  try {
    assert.deepEqual(count(unseenGift()), [3, 10, 3]);
    markGiftSeen();
    assert.deepEqual(count(unseenGift()), [0, 0, 0]);
    answer = null;
    assert.equal(await refreshGift('2027-01-01'), false);
    assert.equal(readGift().stories.length, 3);
    answer = { stories: ['dino'] };
    assert.equal(await refreshGift('2027-01-01'), true);
    assert.deepEqual(unseenGift(), { stories: ['dino'], pictures: [], backgrounds: [] });
    assert.equal(sent[0], 'https://trendyshop.app/app-gift.json');
    assert.equal(sent[1].body, undefined);
    assert.equal(sent[1].credentials, 'omit');
    calls = 0;
    assert.equal(await refreshGift('2027-01-01'), false);
    assert.equal(calls, 0);
    markGiftSeen();
    answer = {};
    assert.equal(await refreshGift('2027-01-02'), false);
    assert.ok(readGift().stories.includes('dino'));
    assert.deepEqual(count(unseenGift()), [0, 0, 0]);
  } finally { [globalThis.window, globalThis.fetch] = saved; }
});
