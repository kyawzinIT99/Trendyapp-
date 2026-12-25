// The puzzles themselves, as plain data. The same seed always makes the same puzzle.
import { OUTLINES, outline } from './outlines.js';

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
const shuffle = (r, list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

// One box per letter as a reader sees it, so Burmese, Thai and accented words stay whole.
export function splitLetters(word) {
  const clean = word.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]/gu, '').toUpperCase();
  const parts = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(clean)].map(s => s.segment) : [...clean];
  // A vowel sign or tone mark cannot stand in a box alone.
  return parts.reduce((out, part) => { if (out.length && /^\p{M}/u.test(part)) out[out.length - 1] += part; else out.push(part); return out; }, []);
}

export const MAX_WORDS = 14;
const STEPS = { easy: [[1, 0], [0, 1]], medium: [[1, 0], [0, 1], [1, 1], [1, -1]], hard: [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]] };
const ALL = STEPS.hard;
// Random letters must never spell one of these by chance on a child's page.
const RUDE = ['ASS', 'BUM', 'COCK', 'CUM', 'CUNT', 'DAMN', 'DICK', 'DIE', 'FAG', 'FUC', 'FUK', 'GAY', 'GUN', 'HELL', 'HOE', 'KILL', 'KKK', 'NAZI', 'NIG', 'PEE', 'PISS', 'POO', 'PORN', 'RAPE', 'SEX', 'SHIT', 'SLUT', 'TIT', 'WANK', 'WTF'].map(w => [...w]);

// Spare letters for each writing system, so short words are not repeated by chance.
const SPARE = [[/\p{Script=Myanmar}/u, 'ကခဂငစဆညတထဒနပဖဗမယရလဝသဟအ'], [/\p{Script=Thai}/u, 'กขคงจชดตทนบปพมยรลวสหอ'],
  [/\p{Script=Han}/u, '日月山水火木大小天人花鸟鱼马牛羊云雨风雪心手口目石田禾竹'], [/\p{Script=Hiragana}/u, 'あいうえおかきくけこさしすせそたちつてとなにのはひふまみもやゆよらりるれろわん'],
  [/\p{Script=Katakana}/u, 'アイウエオカキクケコサシスセソタチツテトナニノハヒフマミモヤユヨラリルレロワン'], [/\p{Script=Hangul}/u, '가나다라마바사아자차카타파하고노도로모보소오조구누두루무부수우주기니디리미비시이지'],
  [/\p{Script=Cyrillic}/u, 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЯ'], [/\p{Script=Greek}/u, 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'], [/\p{Script=Arabic}/u, 'ابتثجحخدرزسشصطعغفقكلمنهوي'],
  [/\p{Script=Devanagari}/u, 'कखगघचछजटडतदनपबमयरलवसह'], [/\p{Script=Hebrew}/u, 'אבגדהוזחטיכלמנסעפצקרשת']];

export function findAll(grid, letters) {
  const hits = [];
  for (let y = 0; y < grid.length; y += 1) for (let x = 0; x < grid[0].length; x += 1) for (const [dx, dy] of ALL) {
    if (letters.every((l, i) => grid[y + dy * i]?.[x + dx * i] === l)) hits.push({ x, y, dx, dy });
  }
  return hits;
}

export function wordSearch(lines, level, seed) {
  const seen = new Set();
  const words = [], skipped = [];
  for (const line of lines) {
    const label = line.trim(), letters = splitLetters(label), key = letters.join('');
    if (!label || seen.has(key)) continue;
    seen.add(key);
    if (letters.length < 2 || letters.length > 14 || words.length >= MAX_WORDS) skipped.push(label); else words.push({ label, letters });
  }
  if (!words.length) return { words: [], skipped, grid: [], answers: [] };
  const total = words.reduce((n, w) => n + w.letters.length, 0);
  const longest = Math.max(...words.map(w => w.letters.length));
  const latin = words.every(w => w.letters.every(l => /^[\p{Script=Latin}\p{N}]\p{M}*$/u.test(l)));
  const filler = latin ? [...'EEEAAAIIOOTTNNSSRRLLDDCCUGMPBHFYWKVJXQZ'] : [...new Set([...words.flatMap(w => w.letters), ...SPARE.filter(([script]) => words.some(w => script.test(w.label))).flatMap(([, letters]) => [...letters])])];
  const base = Math.max(level === 'easy' ? 8 : level === 'medium' ? 10 : 12, longest, Math.ceil(Math.sqrt(total * 1.7)));
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const r = random(seed + attempt * 7919), size = base + Math.floor(attempt / 60);
    const grid = Array.from({ length: size }, () => Array(size).fill(null));
    const answers = [];
    const placed = [...words].sort((a, b) => b.letters.length - a.letters.length).every(({ label, letters }) => {
      const spots = [];
      for (const [dx, dy] of STEPS[level]) for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
        const ex = x + dx * (letters.length - 1), ey = y + dy * (letters.length - 1);
        if (ex < 0 || ey < 0 || ex >= size || ey >= size) continue;
        if (letters.every((l, i) => [null, l].includes(grid[y + dy * i][x + dx * i]))) spots.push([x, y, dx, dy]);
      }
      if (!spots.length) return false;
      // Pick the direction first, so words do not all lie the same way.
      const [ax, ay] = pick(r, spots).slice(2);
      const [x, y, dx, dy] = pick(r, spots.filter(s => s[2] === ax && s[3] === ay));
      letters.forEach((l, i) => { grid[y + dy * i][x + dx * i] = l; });
      answers.push({ label, x, y, dx, dy, length: letters.length });
      return true;
    });
    if (!placed) continue;
    const wanted = grid.map(row => [...row]);
    const full = grid.map(row => row.map(l => l ?? pick(r, filler)));
    // Every word must be there exactly once, apart from words that sit inside another or read the same both ways.
    // Change the random letters of any extra copy, or of a rude word, until none are left.
    const watched = [...words.map(w => w.letters), ...(latin ? RUDE : [])];
    const allowed = watched.map(w => findAll(wanted, w).map(h => Object.values(h).join()));
    for (let round = 0; round < 300; round += 1) {
      const extra = watched.flatMap((w, i) => findAll(full, w).filter(h => !allowed[i].includes(Object.values(h).join())).map(h => [h, w.length]));
      if (!extra.length) return { words, skipped, grid: full, answers };
      for (const [{ x, y, dx, dy }, length] of extra) {
        const loose = Array.from({ length }, (_, i) => [x + dx * i, y + dy * i]).filter(([a, b]) => wanted[b][a] === null);
        if (loose.length) { const [a, b] = pick(r, loose); full[b][a] = pick(r, filler); }
      }
    }
  }
  return { words: [], skipped: words.map(w => w.label), grid: [], answers: [] };
}

export const MAZE_SIZES = { easy: [8, 9], medium: [13, 15], hard: [20, 23] };
// Each cell keeps which sides are open: 1 up, 2 right, 4 down, 8 left. Every maze has exactly one way through.
export function maze(level, seed) {
  const [w, h] = MAZE_SIZES[level], r = random(seed);
  const open = Array(w * h).fill(0), stack = [0], seen = new Set([0]);
  const sides = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
  let route = [];
  while (stack.length) {
    const at = stack.at(-1), x = at % w, y = Math.floor(at / w);
    if (at === w * h - 1) route = [...stack];
    const next = shuffle(r, sides).find(([dx, dy]) => x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && !seen.has(at + dx + dy * w));
    if (!next) { stack.pop(); continue; }
    const to = at + next[0] + next[1] * w;
    open[at] |= next[2]; open[to] |= next[3];
    seen.add(to); stack.push(to);
  }
  return { w, h, open, route };
}

export const COUNT_ART = ['fish', 'flower', 'butterfly', 'balloons', 'apple', 'cupcake', 'icecream', 'turtle', 'car', 'boat'];
const MOST = { easy: 5, medium: 9, hard: 12 };
export function counting(level, seed, art = COUNT_ART) {
  const r = random(seed), most = MOST[level], pictures = shuffle(r, art);
  const numbers = shuffle(r, Array.from({ length: most }, (_, i) => i + 1));
  const count = Array.from({ length: 4 }, (_, i) => ({ art: pictures[i % pictures.length], n: numbers[i] }));
  const made = new Set(), sums = [];
  while (sums.length < 4) {
    const a = 1 + Math.floor(r() * (most - 1)), b = 1 + Math.floor(r() * (most - a));
    if (made.has(a + '+' + b)) continue;
    made.add(a + '+' + b);
    sums.push({ art: pictures[(4 + sums.length) % pictures.length], a, b });
  }
  return { count, sums };
}

export const DOTS = { easy: 15, medium: 30, hard: 50 };
// The butterfly's feelers put too many dots in one place.
export const DOT_ART = Object.keys(OUTLINES).filter(a => a !== 'butterfly');
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inside = ([x, y], poly) => poly.reduce((on, [ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length]; return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !on : on; }, false);
// Keeps the points that matter most to the shape, never two too close to tell apart. Labels go where nothing else is.
export function dotToDot(level, seed, art = pick(random(seed), DOT_ART)) {
  const all = outline(art), dots = [...all], n = DOTS[level], gap = level === 'hard' ? 6.5 : 9;
  const at = i => dots[(i + dots.length) % dots.length];
  while (dots.length > n || dots.some((d, i) => far(d, at(i + 1)) < gap)) {
    let worst = 0, least = Infinity;
    dots.forEach((b, i) => {
      const a = at(i - 1), c = at(i + 1), change = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
      const crowded = Math.min(far(a, b), far(b, c)) < gap;
      if (dots.length <= n && !crowded) return;
      if (change < least) { least = change; worst = i; }
    });
    dots.splice(worst, 1);
  }
  const top = dots.reduce((best, d, i) => d[1] < dots[best][1] ? i : best, 0);
  const points = [...dots.slice(top), ...dots.slice(0, top)], labels = [];
  points.forEach(([x, y], i) => {
    let best, least = Infinity;
    for (const r of [6.4, 8, 10]) for (let k = 0; k < 24; k += 1) {
      const p = [x + Math.cos(k * Math.PI / 12) * r, y + Math.sin(k * Math.PI / 12) * r];
      let cost = (r - 6.4) * 0.6 + (inside(p, points) ? 3 : 0) + (Math.abs(p[0]) > 108 || Math.abs(p[1]) > 108 ? 40 : 0);
      points.forEach((d, j) => { if (j !== i) cost += Math.max(0, 6.6 - far(d, p)) * 9 + (far(d, p) < r ? 4 : 0); });
      labels.forEach(l => { cost += Math.max(0, 7.4 - far(l, p)) * 12; });
      if (cost < least) { least = cost; best = p; }
    }
    labels.push(best);
  });
  return { art, points, labels };
}

export const WORD_ART = ['fish', 'turtle', 'rocket', 'house', 'car', 'cupcake', 'icecream', 'apple', 'cat', 'bunny', 'butterfly', 'elephant', 'balloons', 'owl', 'panda', 'boat', 'train', 'cake', 'flower', 'rainbow'];
// Five on the left, the same five mixed on the right, and never one straight across from its partner.
export function matching(level, seed) {
  const r = random(seed), left = shuffle(r, level === 'hard' ? WORD_ART : level === 'medium' ? COUNT_ART : Object.keys(OUTLINES)).slice(0, 5);
  let right = left.map((_, i) => i);
  while (right.some((v, i) => v === i)) right = shuffle(r, right);
  return { kind: { easy: 'shadow', medium: 'number', hard: 'word' }[level], left, right, numbers: shuffle(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 5) };
}

export const MIRROR_ART = ['butterfly', 'owl', 'panda', 'trophy', 'icecream', 'astronaut', 'ufo'];
export const mirror = (level, seed) => ({ art: pick(random(seed), MIRROR_ART), help: { easy: 'trace', medium: 'grid', hard: 'none' }[level] });

export const STORY_SCENES = { easy: 4, medium: 6, hard: 9 };
// Stories with a plot, and the scenes whose order a child can work out. In the others the scenes could go in any order.
export const STORY_PLOTS = {
  stars: { easy: [1, 4, 8, 10], medium: [1, 3, 4, 5, 6, 10], hard: [1, 2, 3, 4, 5, 6, 8, 9, 10] },
  sea: { easy: [1, 2, 7, 10], medium: [1, 2, 4, 7, 9, 10], hard: [1, 2, 3, 4, 5, 6, 7, 9, 10] },
  cake: { easy: [1, 2, 4, 10], medium: [1, 2, 4, 5, 6, 10], hard: [1, 2, 3, 4, 5, 6, 7, 9, 10] },
  valley: { easy: [1, 4, 6, 10], medium: [1, 4, 5, 6, 7, 10], hard: [1, 2, 3, 4, 5, 6, 7, 8, 10] },
};
export function storyOrder(story, level, seed) {
  const r = random(seed), chosen = STORY_PLOTS[story.id][level].map(n => story.chapters[n - 1]);
  let order = chosen.map((_, i) => i);
  while (order.some((v, i) => v === i)) order = shuffle(r, order);
  return order.map(i => ({ ...chosen[i], place: i + 1 }));
}
