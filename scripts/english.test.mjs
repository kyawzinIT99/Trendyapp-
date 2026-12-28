import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { AGES, MISSIONS, nextStep, onSpot, POTS, stepsLeft, wordsKnown } from '../src/english/missions.js';
import { firstWrong, rememberRound, sentence, wordsOf } from '../src/english/progress.js';

const root = new URL('../', import.meta.url), here = p => existsSync(new URL(p, root));

test('there are three missions for each age, and every picture and recording is there', () => {
  for (const a of AGES) assert.equal(MISSIONS.filter(m => m.age === a.id).length, 3, a.id);
  assert.equal(new Set(MISSIONS.map(m => m.id)).size, MISSIONS.length);
  for (const m of MISSIONS) {
    assert.ok(m.title && m.about && m.end && m.try && m.words.length >= 3, m.id);
    for (const art of [m.art, ...m.steps.map(s => s.art), ...m.steps.flatMap(s => s.pics ? s.options.map(o => o[0]) : [])].filter(Boolean)) assert.ok(here(`public/painted/${art}.webp`), art);
    for (const s of m.steps) {
      if (s.voice) assert.ok(here(`src/english/voice/${s.voice}.mp3`), s.voice);
      if (s.k === 'paint') { assert.ok(here(`public/coloring-art/${s.art}.png`)); assert.ok(POTS[s.colour]); for (const p of s.spots) assert.ok(onSpot(p.at, ...p.seed), m.id); }
      if (m.age === 'a5') assert.ok(s.voice, m.id + ' needs Pip for every line');
    }
  }
});

test('every way through every mission reaches the end, and the bar counts it right', () => {
  let ways = 0;
  const walk = (m, at, seen) => {
    if (at === null) { ways += 1; return; }
    assert.ok(at >= 0 && at < m.steps.length && !seen.includes(at), m.id + ' ' + at);
    const s = m.steps[at];
    for (const to of s.k === 'go' ? s.options.map(o => o[1]) : [undefined]) walk(m, nextStep(m, at, to), [...seen, at]);
  };
  for (const m of MISSIONS) { walk(m, 0, []); assert.ok(stepsLeft(m, 0) >= 6 && stepsLeft(m, 0) <= 8, m.id + stepsLeft(m, 0)); assert.equal(m.steps.at(-1).k, 'say'); }
  assert.equal(ways, 18);
});

test('each question has one right answer, and a wrong one says why', () => {
  for (const m of MISSIONS) for (const s of m.steps) {
    if (!['pick', 'talk'].includes(s.k)) continue;
    assert.equal(s.options.length, 3); assert.equal(new Set(s.options.map(o => o[0])).size, 3);
    if (s.k === 'talk') for (const o of s.options) assert.ok(o[1], o[0]);
    else if (!s.pics) for (const o of s.options.slice(1)) assert.ok(o[1], o[0]);
  }
});

test('a built sentence gets its marks, and an extra word never fits', () => {
  assert.equal(sentence('Did you take the cupcake ?', wordsOf('Did you take the cupcake ?')), 'Did you take the cupcake?');
  assert.equal(sentence('Don’t worry . We’ll find her together .', wordsOf('Don’t worry . We’ll find her together .')), 'Don’t worry. We’ll find her together.');
  assert.equal(firstWrong('Did you take it ?', ['Did', 'you', 'took', 'it']), 2);
  for (const m of MISSIONS) for (const s of m.steps) if (s.k === 'build') { assert.ok(s.tip && s.extra.length); for (const x of s.extra) assert.ok(!wordsOf(s.answer).includes(x)); assert.match(sentence(s.answer, wordsOf(s.answer)), /[.?!]$/); }
});

test('weak words come back first, with three different choices', () => {
  const words = wordsKnown(['red-boat', 'missing-cupcake']), box = Object.fromEntries(words.map(w => [w.word, 3])); box.clue = 0;
  assert.equal(words.length, 7); assert.equal(new Set(MISSIONS.flatMap(m => m.words.map(w => w[0]))).size, MISSIONS.flatMap(m => m.words).length);
  const round = rememberRound(words, box);
  assert.equal(round[0].word, 'clue'); assert.equal(round.length, 6);
  for (const q of round) { assert.equal(new Set(q.options).size, 3); assert.ok(q.options.includes(q.word)); }
  assert.equal(rememberRound(wordsKnown(['red-boat']), {}).length, 3);
});

test('the offline helper only looks after this page', () => {
  const sw = readFileSync(new URL('public/english/sw.js', root), 'utf8');
  assert.match(sw, /url\.origin !== self\.location\.origin/);
  assert.match(readFileSync(new URL('src/english/main.jsx', root), 'utf8'), /register\('\.\/sw\.js'\)/);
});

const bot = new Function(readFileSync(new URL('n8n/english-missions.js', root), 'utf8') + ';return { answerEnglish, dailyEnglish, GROUPS };')();
const says = (text, more = {}) => ({ day: '2027-01-01', message: { text, chat: { id: 77, type: 'private' }, from: { is_bot: false }, ...more } });

test('the Telegram bot answers only its own words, and the shop gets the rest', () => {
  const data = {};
  for (const t of ['/english', '/start english', 'English', '/english@TrendyAppShop_bot', '/daily', '/daily9']) assert.equal(bot.answerEnglish(says(t), data).english.kind, 'menu', t);
  for (const t of ['/start', '/shop', '/start book_reef', 'hi', 'Do you have English books?', '', '/feedback it is broken', '/startenglish']) assert.equal(bot.answerEnglish(says(t), data), null, t);
  assert.equal(bot.answerEnglish(says('english', { reply_to_message: {} }), data), null);
  assert.equal(bot.answerEnglish(says('/daily5', { chat: { id: -5, type: 'group' } }), data), null);
  assert.equal(bot.answerEnglish({}, data), null);
  assert.deepEqual(data.english, {});
});

test('the 7-day plan sends one a day, ends by itself, and forgets', () => {
  for (const g of Object.keys(bot.GROUPS)) {
    const data = {}, group = bot.GROUPS[g], got = [bot.answerEnglish(says('/daily' + g), data)];
    assert.deepEqual(bot.dailyEnglish(data, '2027-01-01'), []);
    for (let d = 2; d <= 12; d += 1) { got.push(...bot.dailyEnglish(data, `2027-01-${String(d).padStart(2, '0')}`)); bot.dailyEnglish(data, `2027-01-${String(d).padStart(2, '0')}`); }
    assert.equal(got.length, 7); assert.deepEqual(data.english, {});
    got.forEach((m, i) => assert.match(m.english.text, new RegExp(`Day ${i + 1} of 7`)));
    assert.deepEqual(group.plan.filter(s => s[0] === 'm').map(s => s[1]), MISSIONS.filter(m => m.age === group.age).map(m => m.id));
    for (const s of group.plan) if (s[0] === 'm') assert.equal(s[2], MISSIONS.find(m => m.id === s[1]).title);
  }
  const data = {}; bot.answerEnglish(says('/daily8'), data); assert.deepEqual(Object.keys(data.english['77']).sort(), ['d', 'g', 'on']);
  assert.match(bot.answerEnglish(says('/stopdaily'), data).english.text, /^Stopped/); assert.deepEqual(data.english, {});
});
