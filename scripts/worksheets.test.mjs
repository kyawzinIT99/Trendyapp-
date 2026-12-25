import test from 'node:test';
import assert from 'node:assert/strict';
import { counting, findAll, maze, MAZE_SIZES, splitLetters, wordSearch } from '../src/worksheets/puzzles.js';
import { LETTERS, startOf, writeText } from '../src/worksheets/letters.js';

const WORDS = ['tiger', 'elephant', 'monkey', 'parrot', 'turtle', 'panda', 'koala', 'zebra'];
test('every word is in the word search, exactly once, where the answer page says', () => {
  for (const level of ['easy', 'medium', 'hard']) for (let seed = 1; seed <= 60; seed += 1) {
    const { grid, answers, words, skipped } = wordSearch(WORDS, level, seed);
    assert.equal(words.length, 8); assert.equal(skipped.length, 0);
    assert.ok(grid.every(row => row.length === grid.length && row.every(Boolean)));
    for (const a of answers) {
      const letters = splitLetters(a.label), hits = findAll(grid, letters);
      assert.deepEqual(hits, [{ x: a.x, y: a.y, dx: a.dx, dy: a.dy }], `${level} ${seed} ${a.label}`);
      if (level === 'easy') assert.ok(a.dx + a.dy === 1 && a.dx * a.dy === 0);
      if (level === 'medium') assert.ok(a.dx === 1 || (a.dx === 0 && a.dy === 1));
    }
  }
});
test('word search copes with other languages, repeats, tricky words and bad input', () => {
  assert.deepEqual(splitLetters('မြန်မာ').join(''), 'မြန်မာ');
  for (const list of [['မြန်မာ', 'ကြောင်', 'ပန်းသီး'], ['แมว', 'หมา', 'ช้าง'], ['猫咪', '大象', '老虎'], ['café', 'niño', 'über']]) {
    const p = wordSearch(list, 'medium', 3);
    assert.equal(p.answers.length, 3);
    for (const a of p.answers) assert.ok(findAll(p.grid, splitLetters(a.label)).length >= 1);
  }
  assert.ok(splitLetters('ကြောင်းကာ').every(l => !/^\p{M}/u.test(l)));
  const p = wordSearch(['cat', 'CAT', 'cats', 'level', 'a', 'x'.repeat(15), 'ice cream', "don't"], 'hard', 9);
  assert.deepEqual(p.words.map(w => w.label), ['cat', 'cats', 'level', 'ice cream', "don't"]);
  assert.deepEqual(p.skipped, ['a', 'x'.repeat(15)]);
  assert.equal(p.answers.length, 5);
  assert.deepEqual(wordSearch(['', '!!'], 'easy', 1).grid, []);
  assert.equal(wordSearch(Array.from({ length: 20 }, (_, i) => 'word' + 'abcdefghijklmnopqrst'[i]), 'easy', 1).words.length, 14);
  assert.equal(wordSearch(Array.from({ length: 14 }, (_, i) => 'abcdefghijklm' + 'nopqrstuvwxyza'[i]), 'easy', 2).answers.length, 14);
});
test('every maze has one way from Pip to the star and no closed rooms', () => {
  for (const level of Object.keys(MAZE_SIZES)) for (let seed = 1; seed <= 40; seed += 1) {
    const { w, h, open, route } = maze(level, seed);
    const moves = i => [[1, -w], [2, 1], [4, w], [8, -1]].filter(([side]) => open[i] & side).map(([, d]) => i + d);
    const seen = new Set([0]), queue = [0];
    while (queue.length) for (const n of moves(queue.pop())) if (!seen.has(n)) { seen.add(n); queue.push(n); }
    assert.equal(seen.size, w * h);
    assert.equal(open.reduce((n, _, i) => n + moves(i).length, 0) / 2, w * h - 1, 'no loops, so only one route');
    assert.equal(route[0], 0); assert.equal(route.at(-1), w * h - 1);
    route.slice(1).forEach((to, i) => assert.ok(moves(route[i]).includes(to)));
  }
});
test('counting stays inside the chosen numbers and never repeats a sum', () => {
  for (const [level, most] of [['easy', 5], ['medium', 9], ['hard', 12]]) for (let seed = 1; seed <= 200; seed += 1) {
    const { count, sums } = counting(level, seed);
    assert.equal(new Set(count.map(c => c.n)).size, 4);
    assert.ok(count.every(c => c.n >= 1 && c.n <= most));
    assert.equal(new Set(sums.map(s => s.a + '+' + s.b)).size, 4);
    assert.ok(sums.every(s => s.a >= 1 && s.b >= 1 && s.a + s.b <= most));
  }
});
test('handwriting covers English letters, numbers and common accents', () => {
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
    assert.ok(LETTERS[c]?.length > 1, c);
    for (const d of LETTERS[c].slice(1)) assert.ok(startOf({ d }).every(Number.isFinite), c);
  }
  assert.ok(writeText('Zoë François Núñez').width > 0);
  assert.equal(writeText('í').letters[0].strokes.length, 2);
  assert.equal(writeText('မေ'), null);
  assert.equal(writeText('Łukasz'), null);
});
test('the same seed gives the same puzzle, so the answer page matches', () => {
  assert.deepEqual(wordSearch(WORDS, 'hard', 5), wordSearch(WORDS, 'hard', 5));
  assert.deepEqual(maze('hard', 5), maze('hard', 5));
  assert.notDeepEqual(maze('hard', 5).open, maze('hard', 6).open);
});
