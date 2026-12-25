// More puzzles as plain data: secret picture, spot the difference, picture sudoku and memory cards.
import { random, WORD_ART } from './puzzles.js';

const pick = (r, list) => list[Math.floor(r() * list.length)];
const shuffle = (r, list) => list.map(v => [r(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
const upTo = n => Array.from({ length: n }, (_, i) => i);

// One letter for each square. Colours are in HUES.
export const HUES = { b: '#8fd0f5', r: '#e5484d', o: '#f58a24', y: '#ffd33e', g: '#4fb477', p: '#f79ac0', v: '#9b6ddb', n: '#a8703f', k: '#3a4256' };
export const SECRETS = {
  rocket: 'bbbbbrrbbbbb bbbbrrrrbbbb bbbbyyyybbbb bbbyyyyyybbb bbbyyvvyybbb bbbyyvvyybbb bbbyyyyyybbb bbbyyyyyybbb bbrryyyyrrbb brrryyyyrrrb bbbboooobbbb bbbbboobbbbb',
  flower: 'bbbbppppbbbb bbbppppppbbb bppppyyppppb bpppyyyypppb bpppyyyypppb bppppyyppppb bbbppppppbbb bbbbpggpbbbb bbgbbggbbgbb bbggbggbggbb bbbggggggbbb gggggggggggg',
  chick: 'bbbbrrrrbbbb bbbrrrrrrbbb bbbyyyyyybbb bbyyyyyyyybb bbykyyyykybb bbyyyooyyybb byyyyooyyyyb byyyyyyyyyyb byyyyyyyyyyb bbyyyyyyyybb bbbbobbobbbb ggggoggogggg',
  cake: 'bbbbbyybbbbb bbbbboobbbbb bbbbbvvbbbbb bbbppppppbbb bbbpvppvpbbb bbbnnnnnnbbb bppppppppppb bpvppvvppvpb bnnnnnnnnnnb bnnnnnnnnnnb yyyyyyyyyyyy bbbbbbbbbbbb',
  house: 'bbbbbrrbbnnb bbbbrrrrbnnb bbbrrrrrrnnb bbrrrrrrrrnb brrrrrrrrrrb rrrrrrrrrrrr byyyyyyyyyyb byvvyyyyvvyb byvvynnyvvyb byyyynnyyyyb byyyynnyyyyb gggggggggggg',
  fish: 'bbbbbbbbbbbb bbbbbooobbbb bobboooooobb boobooyookob booooyyoooob boobooyoooob bobboooooobb bbbbbooobbbb bbbbbbbbbbbb bgbbbbbbbgbb bgbgbbbgbgbb yyyyyyyyyyyy',
  boat: 'bbbbbnbbbbbb bbbbbnrbbbbb bbbbbnrrbbbb bbbyynrrrbbb bbyyynrrrrbb byyyynrrrrrb bbbbbnbbbbbb bnnnnnnnnnnb bbnnnnnnnnbb vvvvvvvvvvvv vvvvvvvvvvvv vvvvvvvvvvvv',
  butterfly: 'bbkbbbbbbkbb bbbkbbbbkbbb pppbkbbkbppp ppppbkkbpppp pyypbkkbpyyp pppppkkppppp bppppkkppppb bbvvvkkvvvbb bvvvvkkvvvvb bvyyvkkvyyvb bvvvvkkvvvvb bbvvbbbbvvbb',
};
export const SECRET_SIZE = 12;
const TABLES = [12, 15, 16, 18, 20, 24, 28, 30, 36];
export function secretPicture(level, seed, art) {
  const r = random(seed), name = art || pick(r, Object.keys(SECRETS)), cells = [...SECRETS[name].replaceAll(' ', '')];
  const hues = shuffle(r, [...new Set(cells)]);
  const totals = (level === 'easy' ? upTo(hues.length).map(i => i + 1) : shuffle(r, level === 'medium' ? [4, 5, 6, 7, 8, 9, 10] : TABLES).slice(0, hues.length).sort((a, b) => a - b));
  const key = hues.map((hue, i) => ({ hue, total: totals[i] }));
  const sums = cells.map(hue => {
    const { total } = key.find(k => k.hue === hue);
    if (level === 'easy') return String(total);
    if (level === 'medium') { const a = 1 + Math.floor(r() * (total - 1)); return `${a}+${total - a}`; }
    const a = pick(r, [2, 3, 4, 5, 6, 7, 8, 9].filter(n => total % n === 0 && total / n > 1 && total / n < 11)); return `${a}×${total / a}`;
  });
  return { art: name, cells, key, sums };
}

export const TOYS = [...WORD_ART, 'trophy', 'ufo', 'astronaut', 'airplane', 'bronto'];
export const SHELVES = { easy: [2, 4, 4], medium: [3, 4, 6], hard: [3, 5, 8] };
// Two shelves of toys. Each change is on one toy only, and big enough for a child to see.
export function spotDifference(level, seed) {
  const [rows, cols, changes] = SHELVES[level], r = random(seed), toys = shuffle(r, TOYS), n = rows * cols;
  const first = toys.slice(0, n).map(art => ({ art })), second = first.map(t => ({ ...t })), spare = toys.slice(n);
  const at = shuffle(r, upTo(n)).slice(0, changes).sort((a, b) => a - b), kinds = shuffle(r, upTo(changes).map(i => ['other', 'turned', 'gone', 'small'][i % 4]));
  at.forEach((i, c) => {
    const shelf = r() < 0.5 ? first : second, kind = kinds[c];
    if (kind === 'other') shelf[i] = { art: spare.pop() }; else shelf[i] = { ...shelf[i], [kind]: true };
  });
  return { rows, cols, first, second, changes: at };
}

export const SUDOKU = { easy: [2, 2, 10], medium: [2, 2, 6], hard: [3, 2, 18] };
const free = (cells, i, n, bw, bh) => {
  const x = i % n, y = Math.floor(i / n), used = new Set();
  for (let k = 0; k < n; k += 1) { used.add(cells[y * n + k]); used.add(cells[k * n + x]); used.add(cells[(Math.floor(y / bh) * bh + Math.floor(k / bw)) * n + Math.floor(x / bw) * bw + k % bw]); }
  return upTo(n).filter(v => !used.has(v));
};
// How many ways the page can be finished, stopping at two.
export function waysToFinish(cells, n, bw, bh) {
  let best = -1, choices = null;
  cells.forEach((v, i) => { if (v === null) { const f = free(cells, i, n, bw, bh); if (!choices || f.length < choices.length) { best = i; choices = f; } } });
  if (!choices) return 1;
  let ways = 0;
  for (const v of choices) { const next = [...cells]; next[best] = v; ways += waysToFinish(next, n, bw, bh); if (ways > 1) return 2; }
  return ways;
}
export function pictureSudoku(level, seed) {
  const [bw, bh, givens] = SUDOKU[level], n = bw * bh, r = random(seed);
  const lines = (size, bands) => shuffle(r, upTo(bands)).flatMap(b => shuffle(r, upTo(size)).map(i => b * size + i));
  const rows = lines(bh, n / bh), cols = lines(bw, n / bw), names = shuffle(r, upTo(n));
  const solution = rows.flatMap(y => cols.map(x => names[(bw * (y % bh) + Math.floor(y / bh) + x) % n]));
  const cells = [...solution];
  for (const i of shuffle(r, upTo(n * n))) {
    if (cells.filter(v => v !== null).length <= givens) break;
    const kept = cells[i]; cells[i] = null;
    if (waysToFinish(cells, n, bw, bh) !== 1) cells[i] = kept;
  }
  return { n, bw, bh, solution, cells, empty: upTo(n * n).filter(i => cells[i] === null), art: shuffle(r, ['fish', 'rocket', 'apple', 'car', 'flower', 'turtle', 'icecream', 'boat', 'house', 'balloons']).slice(0, n) };
}

export const PAIRS = 6;
// Five picture pairs, and one pair with the child's own name.
export function memoryCards(level, seed) {
  const r = random(seed), numbers = shuffle(r, [1, 2, 3, 4, 5, 6]);
  const pairs = [...shuffle(r, WORD_ART).slice(0, PAIRS - 1).map((art, i) => ({ art, n: numbers[i] })), { name: true }];
  return { kind: { easy: 'picture', medium: 'number', hard: 'word' }[level], pairs, order: shuffle(r, upTo(PAIRS * 2)).map(i => ({ pair: i >> 1, side: i % 2 })) };
}

// The fold-up book. Its cover is panel 0 and its back is panel 7.
export const LEAVES = [{ art: 'balloons' }, { art: 'rocket' }, { art: 'rainbow' }, { art: 'owl' }, { art: null }, { art: 'boat' }, { art: 'cake' }, { art: null }];
// Where each panel is printed so that folding puts them in order. The top row is upside down.
export const FOLDING = { top: [4, 3, 2, 1], bottom: [5, 6, 7, 0] };
