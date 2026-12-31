import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { counting, DOT_ART, DOTS, dotToDot, findAll, matching, maze, MAZE_SIZES, splitLetters, STORY_PLOTS, STORY_SCENES, storyOrder, WORD_ART, wordSearch } from '../src/worksheets/puzzles.js';
import { FOLDING, HUES, LEAVES, memoryCards, pictureSudoku, SECRET_SIZE, secretPicture, SECRETS, SHELVES, spotDifference, TOYS, waysToFinish } from '../src/worksheets/games.js';
import { buildSheets, forPlaying } from '../src/worksheets/build.js';
import { done, dotsReached, foundWord, letterLine, mazeMove } from '../src/worksheets/play.js';
import { ART_NAMES, KEYS, LANGUAGES, rowOf, say } from '../src/worksheets/words.js';
import { isStoryFree } from '../src/services/clubAccess.js';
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
test('dot-to-dot keeps the shape, with dots a child can tell apart', () => {
  for (const art of DOT_ART) for (const level of ['easy', 'medium', 'hard']) {
    const { points, labels } = dotToDot(level, 1, art);
    assert.ok(points.length >= 10 && points.length <= DOTS[level], `${art} ${level} ${points.length}`);
    assert.equal(labels.length, points.length);
    points.forEach((p, i) => { const q = points[(i + 1) % points.length]; assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) >= 6.5); });
  }
});
test('matching has one partner each and never straight across', () => {
  for (const level of ['easy', 'medium', 'hard']) for (let seed = 1; seed <= 100; seed += 1) {
    const { left, right, numbers } = matching(level, seed);
    assert.equal(new Set(left).size, 5); assert.deepEqual([...right].sort(), [0, 1, 2, 3, 4]); assert.ok(right.every((v, i) => v !== i));
    assert.equal(new Set(numbers).size, 5);
  }
  for (const a of WORD_ART) for (const l of LANGUAGES) assert.ok(ART_NAMES[a][l], a + l);
  for (const l of LANGUAGES) assert.equal(new Set(WORD_ART.map(a => ART_NAMES[a][l])).size, WORD_ART.length);
});
test('story pages use only free stories and list their scenes in story order', () => {
  const story = { chapters: Array.from({ length: 10 }, (_, i) => ({ n: i + 1 })) };
  for (const id of Object.keys(STORY_PLOTS)) for (const level of ['easy', 'medium', 'hard']) {
    assert.ok(isStoryFree(id));
    const scenes = storyOrder({ ...story, id }, level, 5);
    assert.equal(scenes.length, STORY_SCENES[level]); assert.ok(scenes.every((s, i) => s.place !== i + 1));
    const sorted = [...scenes].sort((a, b) => a.place - b.place).map(s => s.n);
    assert.deepEqual(sorted, [...sorted].sort((a, b) => a - b)); assert.equal(sorted[0], 1); assert.equal(sorted.at(-1), 10);
  }
});
test('every word is there in all six languages, with the same blanks to fill', () => {
  for (const key of KEYS) {
    const row = rowOf(key); assert.equal(row.length, 6, key);
    const blanks = v => (v.match(/\{\w+\}/g) || []).sort().join();
    for (const v of row) { if (key !== 'story_en') assert.ok(v.trim(), key); assert.equal(blanks(v), key === 'trace_t' ? '{word}' : blanks(row[0]), key); }
  }
});
test('the activity book is made for the child, in every language', () => {
  const story = { id: 'stars', name: {}, chapters: Array.from({ length: 10 }, (_, i) => ({ n: i })) };
  for (const lang of LANGUAGES) for (const level of ['easy', 'medium', 'hard']) {
    const child = say(lang, 'd_names').split('\n')[0];
    const book = buildSheets({ type: 'book', lang, child, age: 5, level, story, seed: 9, answers: true });
    assert.equal(book.filter(p => !p.answers).length, 14);
    const words = book.find(p => p.type === 'words').puzzle;
    assert.ok(words.answers.some(a => a.label === child), lang + ' name is hidden in the word search'); assert.deepEqual(words.skipped, []);
  }
  assert.deepEqual(buildSheets({ type: 'book', lang: 'en', child: '  ', level: 'easy', story, seed: 1 }), []);
});
test('playing a maze follows open paths only, and going back shortens the line', () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const puzzle = maze('medium', seed), sheet = { type: 'maze', puzzle };
    let path = []; for (const i of puzzle.route) path = mazeMove(puzzle, path, i);
    assert.deepEqual(path, puzzle.route); assert.ok(done(sheet, path));
    let quick = []; puzzle.route.forEach((i, n) => { if (n % 3 === 0 || n === puzzle.route.length - 1) quick = mazeMove(puzzle, quick, i); });
    assert.deepEqual(quick, puzzle.route);
    assert.deepEqual(mazeMove(puzzle, path.slice(0, -1), puzzle.route[2]), puzzle.route.slice(0, 3));
    assert.deepEqual(mazeMove(puzzle, [0], puzzle.w * puzzle.h - 1), [0], 'no jumping to the star');
  }
});
test('playing a word search finds words from either end', () => {
  const puzzle = wordSearch(WORDS, 'hard', 4), n = puzzle.grid.length;
  puzzle.answers.forEach((a, i) => {
    const from = [a.x, a.y], to = [a.x + a.dx * (a.length - 1), a.y + a.dy * (a.length - 1)];
    assert.equal(foundWord(puzzle, letterLine(from, to, n)), i); assert.equal(foundWord(puzzle, letterLine(to, from, n)), i);
  });
  assert.equal(foundWord(puzzle, [[0, 0]]), -1);
});
test('every square of a secret picture has the right answer for its colour', () => {
  for (const [name, rows] of Object.entries(SECRETS)) { const all = rows.split(' '); assert.equal(all.length, SECRET_SIZE, name); for (const row of all) { assert.equal(row.length, SECRET_SIZE, name + ' ' + row); assert.ok([...row].every(c => HUES[c]), row); } }
  for (const art of Object.keys(SECRETS)) for (const level of ['easy', 'medium', 'hard']) for (let seed = 1; seed <= 20; seed += 1) {
    const { cells, key, sums } = secretPicture(level, seed, art);
    assert.equal(new Set(key.map(k => k.total)).size, key.length); assert.equal(sums.length, SECRET_SIZE ** 2);
    sums.forEach((sum, i) => {
      const [a, b] = sum.split(/[+×]/).map(Number), value = sum.includes('+') ? a + b : sum.includes('×') ? a * b : a;
      assert.equal(value, key.find(k => k.hue === cells[i]).total, sum); if (b !== undefined) assert.ok(a > 0 && b > 0);
    });
  }
});
test('spot the difference has exactly the promised changes', () => {
  for (const level of ['easy', 'medium', 'hard']) for (let seed = 1; seed <= 100; seed += 1) {
    const { first, second, changes } = spotDifference(level, seed), [rows, cols, n] = SHELVES[level];
    assert.equal(first.length, rows * cols); assert.equal(second.length, rows * cols); assert.equal(changes.length, n);
    first.forEach((toy, i) => assert.equal(JSON.stringify(toy) !== JSON.stringify(second[i]), changes.includes(i)));
    for (const shelf of [first, second]) { assert.equal(new Set(shelf.map(t => t.art)).size, shelf.length); assert.ok(shelf.every(t => TOYS.includes(t.art))); }
  }
});
test('every picture sudoku has one way to finish it', () => {
  for (const level of ['easy', 'medium', 'hard']) for (let seed = 1; seed <= 40; seed += 1) {
    const { n, bw, bh, cells, solution, empty, art } = pictureSudoku(level, seed);
    assert.equal(new Set(art).size, n); assert.ok(empty.length >= n); assert.equal(waysToFinish(cells, n, bw, bh), 1);
    cells.forEach((v, i) => assert.ok(v === null || v === solution[i]));
    for (let k = 0; k < n; k += 1) {
      assert.equal(new Set(solution.slice(k * n, k * n + n)).size, n); assert.equal(new Set(solution.filter((_, i) => i % n === k)).size, n);
      assert.equal(new Set(solution.filter((_, i) => Math.floor(Math.floor(i / n) / bh) * bh + Math.floor(i % n / bw) === k)).size, n);
    }
  }
});
test('memory cards come in pairs, one of them with the name', () => {
  for (const level of ['easy', 'medium', 'hard']) for (let seed = 1; seed <= 50; seed += 1) {
    const { pairs, order } = memoryCards(level, seed);
    assert.equal(order.length, 12); assert.equal(pairs.filter(p => p.name).length, 1); assert.equal(new Set(pairs.map(p => p.art)).size, 6); assert.equal(new Set(pairs.map(p => p.n)).size, 6);
    pairs.forEach((_, i) => assert.deepEqual(order.filter(c => c.pair === i).map(c => c.side).sort(), [0, 1]));
  }
});
test('the fold-up book folds into the right order', () => {
  // After the cut and the folds, the panels follow each other along the bottom row and back along the top.
  const loop = [...FOLDING.bottom, ...[...FOLDING.top].reverse()], cover = loop.indexOf(0);
  assert.deepEqual(loop.map((_, i) => loop[(cover + i) % 8]), [0, 1, 2, 3, 4, 5, 6, 7]); assert.equal(LEAVES.length, 8);
  // The cover has to be on an outside corner, or it ends up inside the book.
  assert.equal(FOLDING.bottom[3], 0);
  const sheets = buildSheets({ type: 'mini', lang: 'en', child: 'Mia' });
  assert.deepEqual(sheets.map(s => s.type), ['mini', 'fold']); assert.deepEqual(forPlaying(sheets).map(s => s.n), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(buildSheets({ type: 'mini', lang: 'en', child: ' ' }), []);
});

test('a page played on screen is bolder, and a printed page is drawn as before', async () => {
  const { bolder } = await import('../src/worksheets/bolder.js');
  class Page { #w = 1; #f = ''; strokeStyle = '#000000'; get lineWidth() { return this.#w; } set lineWidth(v) { this.#w = v; } get font() { return this.#f; } set font(v) { this.#f = v; } getTransform() { return { a: 1.4, b: 0 }; } }
  const ctx = new Page(), plain = bolder(ctx, 1.4);
  ctx.lineWidth = 4; assert.equal(ctx.lineWidth, 6); ctx.lineWidth = 40; assert.equal(ctx.lineWidth, 40);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 40; assert.equal(ctx.lineWidth, 60);
  ctx.font = '500 20px X'; assert.equal(ctx.font, '700 20px X'); ctx.font = '850 20px X'; assert.equal(ctx.font, '850 20px X');
  plain(); ctx.lineWidth = 4; assert.equal(ctx.lineWidth, 4); ctx.font = '500 20px X'; assert.equal(ctx.font, '500 20px X');
  const sheets = readFileSync(new URL('../src/worksheets/sheets.js', import.meta.url), 'utf8');
  assert.match(sheets, /sheet\.play \? bolder\(/); assert.match(sheets, /drawSheet\(canvas, sheet, paperId, paper\.pxW\)/);
});

test('dots join in order, and a finger that slides on after the last dot does no harm', () => {
  const points = [[0, 0], [10, 0], [90, 0]];
  assert.deepEqual(dotsReached(points, [], 90, 0, 13), []);
  assert.deepEqual(dotsReached(points, [], 5, 0, 13), [0, 1]);
  assert.deepEqual(dotsReached(points, [0, 1], 88, 0, 13), [0, 1, 2]);
  const all = [0, 1, 2]; assert.equal(dotsReached(points, all, 88, 0, 13), all); assert.equal(dotsReached(undefined, all, 88, 0, 13), all);
});

test('a maze stays won when the finger slides on after the star', () => {
  const p = maze('easy', 7), route = p.route[0] === 0 ? p.route : [...p.route].reverse();
  const won = route.reduce((path, i) => mazeMove(p, path, i), []);
  assert.equal(won.at(-1), p.w * p.h - 1); assert.equal(mazeMove(p, won, route.at(-3)), won);
});
