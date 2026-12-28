import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { QUICK } from '../src/english/quick.js';
import { STORIES } from '../src/english/stories.js';
import { GAMES, letters, PACKS, pairCards, pieces, quiz, SIZE, wordSearch } from '../src/english/words.js';
import INDEX from '../src/english/packs/index.js';
import { ALT } from '../src/english/term/alt.js';
import { AGES, DAYS, MISSIONS, nextStep, onSpot, POTS, stepsLeft, WEEKS, wordsKnown } from '../src/english/missions.js';
import { dayDone, firstWrong, PLAN, planOf, rememberRound, sentence, shuffled, wordsOf } from '../src/english/progress.js';

const root = new URL('../', import.meta.url), here = p => existsSync(new URL(p, root));
const spoken = v => { const [, week, n] = v.match(/^(t-\d+-\d+)-(\d+)$/) || []; return week ? INDEX[week]?.[n - 1] > 3000 : here(`src/english/voice/${v}.mp3`); };

test('there are sixteen missions for each age, and every picture and recording is there', () => {
  for (const a of AGES) assert.equal(MISSIONS.filter(m => m.age === a.id).length, 16, a.id);
  assert.equal(new Set(MISSIONS.map(m => m.id)).size, MISSIONS.length);
  for (const m of MISSIONS) {
    assert.ok(m.title && m.about && m.end && m.try && m.words.length >= 3, m.id);
    for (const art of [m.art, ...m.steps.map(s => s.art), ...m.steps.flatMap(s => s.pics ? s.options.map(o => o[0]) : [])].filter(Boolean)) assert.ok(here(`public/painted/${art}.webp`), art);
    for (const s of m.steps) {
      if (s.voice) assert.ok(spoken(s.voice), s.voice);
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
  assert.equal(ways, 74);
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

// The same checks for every quick game, story and real-life day, wherever it is used.
const word = new Set(PACKS.flatMap(p => p.words.map(w => w.word))), pic = a => assert.ok(here(`public/painted/${a}.webp`), a), voice = v => assert.ok(v && spoken(v), v);
function goodQuick(g, age) {
  assert.equal(g.items.length, 6, g.name); g.items.map(i => i.art).filter(Boolean).forEach(pic);
  for (const i of g.items) {
    if (g.id === 'look') { voice(i.voice); assert.equal(Boolean(i.why), !i.yes, i.text); }
    else if (g.id === 'odd') { assert.equal(new Set(i.words).size, 4); for (const w of i.words) assert.ok(word.has(w), w); }
    else if (g.id === 'fix') { assert.equal(i.text.split(' ').filter(w => w.replace(/[.,?!]/g, '') === i.wrong).length, 1, i.text); assert.notEqual(i.wrong, i.right); assert.ok(i.right && i.why); }
    else if (g.id === 'gap') { assert.equal(i.text.split('___').length, 2, i.text); assert.equal(new Set(i.options).size, 3); assert.ok(i.options.every(Boolean) && i.why, i.text); }
    else { assert.equal(g.id, 'say'); voice(i.voice); assert.ok(i.when); assert.equal(i.wrong.length, age === 'a5' ? 0 : 2, i.line); for (const [line, why] of i.wrong) assert.ok(line && line !== i.line && why, i.line); }
  }
  if (g.id === 'look') { const yes = g.items.filter(i => i.yes).length; assert.ok(yes >= 2 && yes <= 5, g.items[0].text); }
}
function goodStory(s) {
  assert.equal(s.scenes.length, 4); assert.equal(new Set(s.scenes.map(x => x.art)).size, 4, s.title); assert.ok(s.title && s.asks.length >= 2);
  for (const x of s.scenes) { pic(x.art); voice(x.voice); }
  for (const q of s.asks) if (q.pics) { assert.equal(new Set(q.pics).size, 3); q.pics.forEach(pic); voice(q.voice); } else { assert.equal(q.options.length, 3); assert.ok(!q.options[0][1]); for (const o of q.options.slice(1)) assert.ok(o[1], o[0]); }
}

test('each age has thirteen weeks, 91 days, that open one day at a time', () => {
  assert.equal(PLAN, 91);
  for (const a of AGES) {
    const days = DAYS[a.id]; assert.equal(days.length, PLAN); assert.equal(WEEKS[a.id].length, 13); assert.ok(WEEKS[a.id].every(Boolean));
    assert.deepEqual(days.filter(d => d.mission).map(d => d.mission), MISSIONS.filter(m => m.age === a.id).map(m => m.id));
    for (const d of days) {
      assert.equal([d.mission, d.acts, d.remember, d.story, d.tale, d.quick, d.pack].filter(Boolean).length, 1);
      if (!d.mission) { assert.ok(d.name); pic(d.art); }
      if (d.story) assert.deepEqual([d.name, d.art], [STORIES[a.id].title, STORIES[a.id].scenes[0].art]);
      if (d.tale) goodStory(d.tale); if (d.quick) goodQuick(d.quick, a.id);
      if (d.pack) assert.ok(PACKS.some(p => p.id === d.pack) && GAMES.some(g => g[0] === d.game), d.name);
      if (d.acts) { assert.equal(d.acts.length, 3); assert.equal(new Set(d.acts.map(x => x[0])).size, 3, d.name); }
      for (const [art, words, v] of d.acts || []) { assert.ok(words); pic(art); if (a.id === 'a5') voice(v); }
    }
    for (let w = 2; w < 13; w += 1) { const week = days.slice(w * 7, w * 7 + 7); assert.ok(week[0].mission && week[6].remember, a.id + w); }
    const games = days.filter(d => d.pack).map(d => d.pack + d.game); assert.equal(new Set(games).size, games.length);
    assert.deepEqual(planOf({ [a.id]: { d: 14, on: '2026-12-31' } }, a.id, '2027-01-01'), { d: 14, wait: false }); // Someone who finished two weeks goes on to day 15.
    let plan = {}; const date = n => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10);
    for (let n = 0; n < PLAN; n += 1) { assert.deepEqual(planOf(plan, a.id, date(n)), { d: n, wait: false }); plan = dayDone(plan, a.id, date(n)); assert.equal(planOf(plan, a.id, date(n)).wait, true); assert.equal(dayDone(plan, a.id, date(n)), plan); }
    assert.equal(planOf(plan, a.id, date(PLAN)).d, PLAN); assert.equal(dayDone(plan, a.id, date(PLAN)), plan);
  }
  for (const bad of [null, { a5: 3 }, { a5: { d: 'x' } }, { a5: { d: 99 } }]) assert.deepEqual(planOf(bad, 'a5'), { d: 0, wait: false });
});

test('every picture has words for a screen reader, and no two lines share one recording', () => {
  assert.deepEqual(Object.keys(ALT).sort(), readdirSync(new URL('public/painted/', root)).filter(f => f.endsWith('.webp') && !f.startsWith('cosy-world')).map(f => f.slice(0, -5)).sort());
  const heard = new Map(), look = v => { if (Array.isArray(v)) v.forEach(look); else if (v && typeof v === 'object') { if (typeof v.voice === 'string' && v.voice.startsWith('t-')) { const line = v.line || v.text || v.ask; assert.ok(!heard.has(v.voice), v.voice); heard.set(v.voice, line); } Object.values(v).forEach(look); } };
  look(MISSIONS); look(DAYS); 
  for (const d of Object.values(DAYS).flat()) for (const a of d.acts || []) if (a[2]?.startsWith('t-')) { assert.ok(!heard.has(a[2])); heard.set(a[2], a[1]); }
  assert.equal(heard.size, Object.values(INDEX).flat().length);
  for (const [week, sizes] of Object.entries(INDEX)) { const file = new URL(`src/english/packs/${week}.bin`, root), data = readFileSync(file); assert.equal(statSync(file).size, sizes.reduce((a, b) => a + b, 0)); let at = 0; for (const size of sizes) { assert.ok(data.subarray(at, at + 3).toString() === 'ID3' || data[at] === 255, week); at += size; } }
});

test('the Telegram bot only points to the page, keeps nothing, and leaves the rest to the shop', () => {
  const answer = new Function(readFileSync(new URL('n8n/english-missions.js', root), 'utf8') + ';return answerEnglish;')();
  const says = (text, more = {}) => ({ message: { text, chat: { id: 77, type: 'private' }, from: { is_bot: false }, ...more } });
  for (const t of ['/english', '/start english', 'English', '/english@TrendyAppShop_bot', '/daily5', '/stopdaily']) assert.equal(answer(says(t)).english.chatId, '77', t);
  for (const t of ['/start', '/shop', '/start book_reef', 'hi', 'Do you have English books?', '', '/feedback it is broken']) assert.equal(answer(says(t)), null, t);
  assert.equal(answer(says('english', { reply_to_message: {} })), null); assert.equal(answer({}), null);
});

test('word games: every word has its picture, voice and riddle, and every game can be finished', () => {
  const all = PACKS.flatMap(p => p.words); assert.equal(all.length, 48); assert.equal(new Set(all.map(w => w.word)).size, 48); assert.equal(new Set(all.map(w => w.art)).size, 48); assert.equal(GAMES.length, 6);
  for (const w of all) { assert.ok(here(`public/painted/${w.art}.webp`), w.art); assert.ok(here(`src/english/voice/${w.voice}.mp3`), w.voice); assert.ok(w.says.toLowerCase().endsWith(w.word)); assert.ok(w.riddle && !w.riddle.toLowerCase().includes(w.word), w.word); }
  for (const p of PACKS) for (let i = 0; i < 40; i += 1) {
    const q = quiz(p.words, shuffled); assert.equal(q.length, 6); for (const one of q) { assert.equal(new Set(one.options.map(o => o.word)).size, 4); assert.ok(one.options.some(o => o.word === one.word) && !one.options.some(o => o.word === one.not)); }
    assert.equal(pairCards(p.words, shuffled).length, 12);
    for (const w of p.words) { const l = letters(w.word, shuffled), whole = w.word.replace(' ', ''); assert.notEqual(l.join(''), whole); assert.deepEqual([...l].sort(), [...whole].sort()); }
    const j = pieces(shuffled); assert.deepEqual([...j].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]); assert.ok(j.filter((n, at) => n !== at).length > 5);
  }
});

test('quick games: three for each age, all with a picture, one right answer and Pip’s voice', () => {
  voice('odd');
  for (const a of AGES) { const games = QUICK[a.id]; assert.deepEqual(games.map(g => g.id), ['look', a.id === 'a5' ? 'odd' : 'fix', 'say']); for (const g of games) { pic(g.art); goodQuick(g, a.id); } }
});

test('word search: every word is in the square once, in line, and can be found', () => {
  for (const p of PACKS) for (let i = 0; i < 60; i += 1) {
    const { grid, spots } = wordSearch(p.words); assert.equal(grid.length, SIZE * SIZE); assert.ok(grid.every(l => /^[a-z]$/.test(l)));
    const lines = Array.from({ length: SIZE }, (_, n) => [grid.slice(n * SIZE, (n + 1) * SIZE).join(''), grid.filter((_, c) => c % SIZE === n).join('')]).flat();
    for (const w of p.words) { const word = w.word.replace(' ', ''); assert.equal(spots[word].map(c => grid[c]).join(''), word); assert.equal(lines.reduce((n, l) => n + l.split(word).length - 1, 0), 1, word); }
  }
});
test('stories: one for each age, with pictures, Pip’s voice, and one right answer', () => { voice('order'); for (const a of AGES) goodStory(STORIES[a.id]); });
