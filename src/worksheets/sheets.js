// Draws one worksheet on a canvas. The same drawing is used for the preview and the printed PDF.
// Every sheet is laid out on a page 1000 units wide.
import { PAPER_SIZES } from '../coloring/catalog.js';
import { drawIllustration } from '../coloring/illustrations.js';
import { FONT_LATIN, FONT_MYANMAR } from '../coloring/pageRenderer.js';
import { startOf, writeText } from './letters.js';
import { outline } from './outlines.js';
import { ART_NAMES, say } from './words.js';

const INK = '#16203f';
const FAMILY = `"${FONT_LATIN}", "${FONT_MYANMAR}", "Noto Sans", "Noto Sans Thai", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif`;
const LEFT = 70, RIGHT = 930, WIDE = RIGHT - LEFT;

function text(ctx, value, x, y, size, { weight = 600, align = 'left', color = INK, max = 0 } = {}) {
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
  do { ctx.font = `${weight} ${size}px ${FAMILY}`; size -= 1; } while (max && size > 9 && ctx.measureText(value).width > max);
  ctx.fillText(value, x, y);
}

// Pip, the same chick as in Pip's World books, as an outline to colour. Drawn with y pointing up.
export function drawPip(ctx, x, y, scale) {
  const turn = (dx, dy, deg, draw) => { ctx.save(); ctx.translate(dx, dy); ctx.rotate(deg * Math.PI / 180); draw(); ctx.restore(); };
  const shape = (points, width = 2.5, close = true, fill = '#fff') => {
    ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const p of points.slice(1)) (p.length === 2 ? ctx.lineTo(...p) : ctx.bezierCurveTo(...p));
    if (close) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    ctx.lineWidth = width; ctx.stroke();
  };
  const oval = (a, b, w, h, fill = '#fff', width = 2.4) => { ctx.beginPath(); ctx.ellipse(a, b, w, h, 0, 0, 7); ctx.fillStyle = fill; ctx.fill(); if (width) { ctx.lineWidth = width; ctx.stroke(); } };
  const box = (a, b, w, h, r, width = 2.4) => { ctx.beginPath(); ctx.roundRect(a, b, w, h, r); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = width; ctx.stroke(); };
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, -scale); ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  oval(-22, -53, 18, 8); oval(22, -53, 18, 8);
  box(-69, -30, 50, 68, 13, 3.4); box(-74, -24, 20, 28, 5);
  shape([[-48, -25], [-79, 62, -27, 79, 4, 72], [80, 81, 66, -30, 42, -44], [20, -63, -35, -58, -48, -25]], 3.6);
  for (const a of [-6, 32]) { oval(a, 25, 5, 8, INK); oval(a + 1, 28, 1.7, 1.7, '#fff', 0); }
  shape([[3, 15], [11, 22, 18, 22, 25, 15], [15, 5, 12, 5, 3, 15]]);
  shape([[-35, 53], [-72, 45, -88, 73, -37, 84], [7, 102, 58, 81, 53, 65], [32, 71, -9, 62, -35, 53]], 3.2);
  turn(-13, 87, 16, () => box(-5, -2, 11, 14, 5));
  shape([[-56, 2], [-9, -14, 32, -12, 55, 2], [58, -9], [24, -27, -22, -26, -54, -13]]);
  shape([[-41, -12], [-67, -37], [-47, -38], [-27, -20]]);
  turn(52, -12, -31, () => { box(-7, -38, 14, 92, 3); box(-7, -38, 14, 11, 3); shape([[-7, 54], [0, 73], [7, 54]]); shape([[-3, 66], [0, 73], [3, 66]], 2, true, INK); shape([[0, -26], [0, 51]], 2, false); });
  oval(45, -16, 13, 10);
  shape([[-46, -12], [-61, -36, -31, -53, -14, -25]]);
  ctx.restore();
}

function star(ctx, x, y, r, fill = '#fff', width = 4) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) { const a = i * Math.PI / 5, k = i % 2 ? r * 0.46 : r; ctx.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke();
}

// Breaks a sentence into lines. Burmese, Thai, Chinese and Japanese do not put a space between every word.
function lines(ctx, value, max) {
  const words = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(value)].map(s => s.segment) : value.split(/(?<= )/);
  return words.reduce((out, word) => {
    const last = out.length - 1, stop = /^[\p{P}\p{M}]+$/u.test(word);
    if (stop || ctx.measureText(out[last] + word).width <= max) out[last] += word; else out.push(word.trimStart());
    return out;
  }, ['']).filter(l => l.trim());
}
function paragraph(ctx, value, x, y, max, size, rows, options = {}) {
  let all;
  do { ctx.font = `${options.weight || 500} ${size}px ${FAMILY}`; all = lines(ctx, value, max); size -= 1; } while (all.length > rows && size > 11);
  all.forEach((l, i) => text(ctx, l.trim(), x, y + i * (size + 1) * 1.38, size + 1, { weight: 500, ...options }));
}
const box = (ctx, x, y, w, h, r = 20) => { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke(); };

function header(ctx, sheet, title, hint) {
  const t = key => say(sheet.lang, key);
  // On screen, the bar above the page says what to do.
  if (!sheet.play) {
  text(ctx, t('name'), LEFT, 82, 22, { max: 66 });
  text(ctx, t('date'), 660, 82, 22, { max: 56 });
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(140, 86); ctx.lineTo(620, 86); ctx.moveTo(720, 86); ctx.lineTo(RIGHT, 86); ctx.stroke();
  }
  text(ctx, title, LEFT, 172, 54, { weight: 800, max: 650 });
  // Scripts with parts below the line, such as Burmese, push the hint down.
  const below = ctx.measureText(title).actualBoundingBoxDescent;
  if (!sheet.play) text(ctx, hint, LEFT, Math.max(212, 172 + below + 27), 24, { weight: 500, max: 650 });
  drawPip(ctx, 850, 190, 0.78);
}

function strokes(ctx, written, x, base, scale, { dash, color, width, numbers = false }) {
  ctx.save(); ctx.translate(x, base); ctx.scale(scale, scale);
  ctx.strokeStyle = color; ctx.lineWidth = width / scale; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash(dash ? dash.map(n => n / scale) : []);
  for (const l of written.letters) for (const s of l.strokes) { ctx.save(); ctx.translate(l.x + s.dx, s.dy); ctx.stroke(new Path2D(s.d)); ctx.restore(); }
  ctx.restore();
  if (!numbers) return;
  for (const l of written.letters) {
    const used = [];
    l.strokes.forEach((s, i) => {
      const [a, b] = startOf(s);
      let px = x + (l.x + s.dx + a) * scale, py = base + (s.dy + b) * scale;
      // Strokes that start at the same point get their numbers side by side.
      while (used.some(([ux, uy]) => Math.hypot(ux - px, uy - py) < 24)) px += 25;
      used.push([px, py]);
      ctx.beginPath(); ctx.arc(px, py, 12, 0, 7); ctx.fillStyle = INK; ctx.fill();
      text(ctx, String(i + 1), px, py + 5.5, 16, { weight: 700, align: 'center', color: '#fff' });
    });
  }
}

function drawTrace(ctx, sheet, H) {
  const written = writeText(sheet.word), fit = WIDE - 24;
  ctx.font = `500 134px ${FAMILY}`;
  const wide = Math.max(1, written ? written.width : ctx.measureText(sheet.word).width);
  const top = 262, bottom = H - 80, unit = (bottom - top) / 7;
  const big = Math.min(unit * 1.16 / 100, fit / wide), small = Math.min(unit * 0.52 / 100, big);
  // Numbers only help while there is room to read them.
  const numbers = Boolean(written) && big > 0.95;
  header(ctx, sheet, say(sheet.lang, 'trace_t', { word: sheet.word }), say(sheet.lang, numbers ? 'trace_n' : 'trace_h'));
  const copies = Math.max(1, Math.floor((fit + 60) / (wide * small + 60)));
  const row = (base, scale, n, model) => {
    ctx.strokeStyle = '#9aa7c4'; ctx.lineWidth = 2; ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(LEFT, base); ctx.lineTo(RIGHT, base); ctx.moveTo(LEFT, base - 100 * scale); ctx.lineTo(RIGHT, base - 100 * scale); ctx.stroke();
    ctx.setLineDash([10, 9]); ctx.beginPath(); ctx.moveTo(LEFT, base - 50 * scale); ctx.lineTo(RIGHT, base - 50 * scale); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < n; i += 1) {
      const x = LEFT + 12 + i * (wide * scale + 60);
      if (!written) { ctx.font = `500 ${134 * scale}px ${FAMILY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = model ? '#aab5cf' : '#d3dbea'; ctx.fillText(sheet.word, x, base); continue; }
      if (model) strokes(ctx, written, x, base, scale, { color: '#cdd6e8', width: Math.min(24, 20 * scale) });
      strokes(ctx, written, x, base, scale, model ? { color: INK, width: 3, dash: [1, 9] } : { color: '#5c6a8c', width: 5, dash: [1, 11] });
      if (model && numbers) strokes(ctx, written, x, base, scale, { color: 'transparent', width: 1, numbers });
    }
  };
  row(top + unit * 1.42, big, 1, true);
  for (let i = 0; i < 5; i += 1) row(top + unit * (2.75 + i), small, i < 3 ? copies : i === 3 ? 1 : 0, false);
}

function drawWords(ctx, sheet, H) {
  const { grid, words, answers } = sheet.puzzle, n = grid.length;
  header(ctx, sheet, sheet.title || say(sheet.lang, 'words_t'), say(sheet.lang, sheet.answers ? 'answers' : 'words_' + sheet.level));
  if (!n) return;
  const perRow = 3, lines = Math.ceil(words.length / perRow), listH = lines * 42 + 20;
  const size = Math.min(WIDE, H - 270 - 90 - listH), cell = size / n, x0 = 500 - size / 2, y0 = 262;
  if (sheet.answers) for (const a of answers) {
    ctx.beginPath(); ctx.lineCap = 'round'; ctx.strokeStyle = '#cfd8ea'; ctx.lineWidth = cell * 0.72;
    ctx.moveTo(x0 + (a.x + 0.5) * cell, y0 + (a.y + 0.5) * cell); ctx.lineTo(x0 + (a.x + a.dx * (a.length - 1) + 0.5) * cell, y0 + (a.y + a.dy * (a.length - 1) + 0.5) * cell); ctx.stroke();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(x0 - 8, y0 - 8, size + 16, size + 16, 20); ctx.stroke();
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) text(ctx, grid[y][x], x0 + (x + 0.5) * cell, y0 + (y + 0.5) * cell + cell * 0.2, cell * 0.56, { align: 'center', max: cell * 0.92 });
  const ticks = {};
  words.forEach((w, i) => {
    const x = LEFT + (i % perRow) * (WIDE / perRow), y = y0 + size + 62 + Math.floor(i / perRow) * 42;
    ticks[w.label] = [x, y];
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y - 19, 20, 20);
    if (sheet.answers) { ctx.beginPath(); ctx.moveTo(x + 4, y - 9); ctx.lineTo(x + 9, y - 4); ctx.lineTo(x + 17, y - 16); ctx.lineWidth = 3; ctx.stroke(); }
    text(ctx, w.label, x + 32, y, 26, { max: WIDE / perRow - 44 });
  });
  return { x0, y0, cell, ticks };
}

function drawMaze(ctx, sheet, H) {
  const { w, h, open, route } = sheet.puzzle;
  header(ctx, sheet, say(sheet.lang, 'maze_t'), say(sheet.lang, sheet.answers ? 'answers' : 'maze_h'));
  const cell = Math.min((WIDE - 90) / w, (H - 380 - 100) / h), x0 = 500 - w * cell / 2, y0 = 352;
  const at = i => [x0 + (i % w + 0.5) * cell, y0 + (Math.floor(i / w) + 0.5) * cell];
  if (sheet.answers) {
    ctx.beginPath(); ctx.strokeStyle = '#a9b7d4'; ctx.lineWidth = cell * 0.26; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.moveTo(at(0)[0], y0 - cell * 0.4); route.forEach(i => ctx.lineTo(...at(i))); ctx.lineTo(at(w * h - 1)[0], y0 + h * cell + cell * 0.4); ctx.stroke();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(4, cell * 0.1); ctx.lineCap = 'round'; ctx.beginPath();
  open.forEach((sides, i) => {
    const x = x0 + (i % w) * cell, y = y0 + Math.floor(i / w) * cell;
    if (!(sides & 1) && i !== 0) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
    if (!(sides & 8)) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
    if (i % w === w - 1) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
    if (i >= w * (h - 1) && i !== w * h - 1) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
  });
  ctx.stroke();
  drawPip(ctx, at(0)[0] + 4, y0 - 46, 0.5);
  star(ctx, at(w * h - 1)[0], y0 + h * cell + 42, 34);
  return { x0, y0, cell };
}

function group(ctx, art, n, x, y, w, h) {
  let best = [0, 1];
  for (let cols = 1; cols <= n; cols += 1) { const s = Math.min(w / cols, h / Math.ceil(n / cols), 130); if (s > best[0]) best = [s, cols]; }
  const [s, cols] = best, rows = Math.ceil(n / cols);
  for (let i = 0; i < n; i += 1) {
    const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
    drawIllustration(ctx, art, { x: x + (w - inRow * s) / 2 + (i % cols) * s + s * 0.05, y: y + (h - rows * s) / 2 + row * s + s * 0.05, w: s * 0.9, h: s * 0.9 }, 1.1);
  }
}

function drawCount(ctx, sheet, H) {
  const { count, sums } = sheet.puzzle;
  header(ctx, sheet, say(sheet.lang, 'count_t'), say(sheet.lang, sheet.answers ? 'answers' : 'count_h'));
  const y0 = 262, bw = (WIDE - 30) / 2, avail = H - y0 - 90, bh = avail * 0.29, sh = avail * 0.095;
  const boxes = [];
  const answer = (x, y, s, value) => { boxes.push({ x, y, s, value }); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, s, s, 12); ctx.stroke(); if (sheet.answers) text(ctx, String(value), x + s / 2, y + s * 0.7, s * 0.56, { align: 'center', weight: 700 }); };
  count.forEach((c, i) => {
    const x = LEFT + (i % 2) * (bw + 30), y = y0 + Math.floor(i / 2) * (bh + 22);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 20); ctx.stroke();
    group(ctx, c.art, c.n, x + 14, y + 14, bw - 124, bh - 28);
    answer(x + bw - 98, y + bh - 98, 82, c.n);
  });
  const top = y0 + 2 * (bh + 22) + 6;
  sums.forEach((s, i) => {
    const y = top + i * sh, mid = y + sh / 2 + 13;
    group(ctx, s.art, s.a, LEFT, y, 250, sh - 8); text(ctx, '+', 345, mid, 40, { align: 'center', weight: 700 });
    group(ctx, s.art, s.b, 370, y, 250, sh - 8);
    text(ctx, `${s.a} + ${s.b} =`, 830, mid - 2, 34, { align: 'right', weight: 700 });
    const box = Math.min(74, sh - 14); answer(850, y + (sh - 8 - box) / 2, box, s.a + s.b);
  });
  return { boxes };
}

// Places a drawing's own -105 to 105 square on the page.
const place = (x, y, size) => ([a, b]) => [x + (a + 105) * size / 210, y + (b + 105) * size / 210];
function path(ctx, points) { ctx.beginPath(); points.forEach(p => ctx.lineTo(...p)); ctx.closePath(); ctx.lineJoin = 'round'; ctx.setLineDash([]); }

// How much of its square a drawing really fills, so it can be printed as large as the page allows.
const extents = new Map();
function extent(art) {
  if (extents.has(art)) return extents.get(art);
  const canvas = document.createElement('canvas'), n = 210; canvas.width = n; canvas.height = n;
  const c = canvas.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#fff'; c.fillRect(0, 0, n, n); drawIllustration(c, art, { x: 0, y: 0, w: n, h: n }, 0.6);
  const { data } = c.getImageData(0, 0, n, n), found = [n, n, 0, 0];
  for (let i = 0; i < n * n; i += 1) if (data[i * 4] < 200) { const x = i % n, y = Math.floor(i / n); found[0] = Math.min(found[0], x); found[1] = Math.min(found[1], y); found[2] = Math.max(found[2], x); found[3] = Math.max(found[3], y); }
  extents.set(art, found); return found;
}

function drawDots(ctx, sheet, H) {
  const { art, points, labels } = sheet.puzzle, t = (k, v) => say(sheet.lang, k, v);
  header(ctx, sheet, t('dots_t'), sheet.answers ? t('answers') : t('dots_h', { n: points.length }));
  const [x1, y1, x2, y2] = extent(art), room = H - 262 - 90, size = 210 * Math.min((WIDE - 60) / (x2 - x1), (room - 60) / (y2 - y1));
  const x = 500 - (x1 + x2) / 2 * size / 210, y = 262 + room / 2 - (y1 + y2) / 2 * size / 210, to = place(x, y, size);
  drawIllustration(ctx, art, { x, y, w: size, h: size }, 0.55);
  if (sheet.solved) return undefined;
  // Take the outside line away and leave the dots in its place.
  path(ctx, outline(art).map(to)); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * size / 210; ctx.stroke();
  if (sheet.answers) { path(ctx, points.map(to)); ctx.strokeStyle = '#a9b7d4'; ctx.lineWidth = 9; ctx.stroke(); }
  const number = points.length > 40 ? 18 : 22;
  points.map(to).forEach(([a, b], i) => { ctx.beginPath(); ctx.arc(a, b, i ? 5.5 : 9, 0, 7); ctx.fillStyle = INK; ctx.fill(); });
  labels.map(to).forEach(([a, b], i) => {
    ctx.font = `700 ${number}px ${FAMILY}`; ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.textAlign = 'center'; ctx.strokeText(i + 1, a, b + number * 0.35);
    text(ctx, String(i + 1), a, b + number * 0.35, number, { weight: 700, align: 'center' });
  });
  return { points: points.map(to) };
}

function drawMatch(ctx, sheet, H) {
  const { kind, left, right, numbers } = sheet.puzzle, t = k => say(sheet.lang, k);
  header(ctx, sheet, t('match_t'), t(sheet.answers ? 'answers' : 'match_' + kind));
  const top = 262, row = (H - top - 90) / 5, size = Math.min(row - 34, 176), mid = i => top + (i + 0.5) * row, a = 352, b = 648;
  if (sheet.answers) right.forEach((from, i) => { ctx.beginPath(); ctx.moveTo(a, mid(from)); ctx.lineTo(b, mid(i)); ctx.strokeStyle = '#a9b7d4'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke(); });
  for (let i = 0; i < 5; i += 1) {
    const y = mid(i), art = left[right[i]];
    if (kind === 'number') group(ctx, left[i], numbers[i], LEFT, y - row / 2 + 12, 250, row - 24);
    else drawIllustration(ctx, left[i], { x: 195 - size / 2, y: y - size / 2, w: size, h: size }, 1.1);
    if (kind === 'shadow') { path(ctx, outline(art).map(place(805 - size / 2, y - size / 2, size))); ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fill(); ctx.stroke(); }
    else text(ctx, kind === 'number' ? String(numbers[right[i]]) : ART_NAMES[art][sheet.lang] || ART_NAMES[art].en, 805, y + (kind === 'number' ? 30 : 14), kind === 'number' ? 86 : 42, { align: 'center', weight: 750, max: 240 });
    for (const x of [a, b]) { ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fillStyle = INK; ctx.fill(); }
  }
  return { a, b, top, row };
}

function drawMirror(ctx, sheet, H) {
  const { art, help } = sheet.puzzle;
  header(ctx, sheet, say(sheet.lang, 'mirror_t'), say(sheet.lang, 'mirror_' + help));
  const size = Math.min(WIDE, H - 262 - 100), x = 500 - size / 2, y = 262 + (H - 262 - 100 - size) / 2;
  // The middle of the drawing stays on the fold line.
  const [x1, y1, x2, y2] = extent(art), scale = Math.min((size - 40) / 2 / Math.max(105 - x1, x2 - 105), (size - 40) / (y2 - y1)), draw = () => drawIllustration(ctx, art, { x: 500 - 105 * scale, y: y + size / 2 - (y1 + y2) / 2 * scale, w: 210 * scale, h: 210 * scale }, 0.55);
  if (help === 'trace') { ctx.save(); ctx.beginPath(); ctx.rect(500, y, size / 2, size); ctx.clip(); draw(); ctx.fillStyle = 'rgb(255 255 255 / .8)'; ctx.fillRect(500, y, size / 2, size); ctx.restore(); }
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, size / 2, size); ctx.clip(); draw(); ctx.restore();
  if (help === 'grid') { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = '#b9c4d9'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i <= 12; i += 1) { const d = i * size / 12; ctx.moveTo(x + d, y); ctx.lineTo(x + d, y + size); ctx.moveTo(x, y + d); ctx.lineTo(x + size, y + d); } ctx.stroke(); ctx.restore(); }
  ctx.strokeStyle = '#5c6a8c'; ctx.lineWidth = 3; ctx.setLineDash([14, 12]); ctx.beginPath(); ctx.moveTo(500, y); ctx.lineTo(500, y + size); ctx.stroke(); ctx.setLineDash([]);
}

const pictures = new Map();
export const pictureUrl = id => new URL(`../coloring-art/${id}.png`, location.href).href;
export const picturesFor = sheet => sheet.type === 'story' ? sheet.scenes.map(s => s.artId) : [];
// Story pictures have to arrive before the page can be drawn.
export const loadPictures = sheet => Promise.all(picturesFor(sheet).filter(id => !pictures.has(id)).map(async id => { const image = new Image(); image.src = pictureUrl(id); await image.decode(); pictures.set(id, image); }));

function drawStory(ctx, sheet, H) {
  const { scenes } = sheet, t = k => say(sheet.lang, k), reads = sheet.lang === 'my' ? 'my' : 'en';
  header(ctx, sheet, sheet.name[reads], t(sheet.answers ? 'answers' : 'story_h'));
  const cols = scenes.length === 4 ? 2 : 3, rows = Math.ceil(scenes.length / cols), end = rows < 3, words = end ? 84 : 72;
  const space = (H - 262 - 86) - (end ? 270 : 0), pic = Math.min(cols === 2 ? 330 : 262, space / rows - words - 14), cell = WIDE / cols;
  scenes.forEach((s, i) => {
    const cx = LEFT + (i % cols + 0.5) * cell, x = cx - pic / 2, y = 258 + Math.floor(i / cols) * (pic + words + 14), image = pictures.get(s.artId);
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, pic, pic, 16); ctx.clip(); if (image) ctx.drawImage(image, x, y, pic, pic); ctx.restore();
    box(ctx, x, y, pic, pic, 16);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - 10, y - 10, 62, 62, 14); ctx.fill(); box(ctx, x - 10, y - 10, 62, 62, 14);
    if (sheet.answers) text(ctx, String(s.place), x + 21, y + 35, 40, { align: 'center', weight: 800 });
    paragraph(ctx, s.story[reads], cx, y + pic + 28, cell - 24, end ? 20 : 18, 3, { align: 'center' });
  });
  if (!end) return;
  const y = H - 86 - 256;
  text(ctx, t('story_end'), LEFT, y + 20, 25, { weight: 700, max: WIDE });
  box(ctx, LEFT, y + 36, WIDE, 214);
}

function balloon(ctx, x, y, r) {
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + r * 1.32); ctx.bezierCurveTo(x - r * 0.5, y + r * 1.9, x + r * 0.5, y + r * 2.1, x, y + r * 2.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + r * 1.15); ctx.lineTo(x - r * 0.2, y + r * 1.4); ctx.lineTo(x + r * 0.2, y + r * 1.4); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.2, 0, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
}
function drawBirthday(ctx, sheet, H) {
  const { word, age } = sheet, t = (k, v) => say(sheet.lang, k, v), half = (WIDE - 24) / 2, R = LEFT + half + 24;
  header(ctx, sheet, t('bday_t', { name: word }), t('bday_h'));
  const room = H - 262 - 86, a = room * 0.17, b = room * 0.4, c = room - a - b - 48, y1 = 262, y2 = y1 + a + 24, y3 = y2 + b + 24;
  const label = (value, x, y, w) => paragraph(ctx, value, x + 20, y + 36, w - 40, 23, 2, { weight: 700 });
  // The name, to trace
  const written = writeText(word);
  ctx.font = `500 134px ${FAMILY}`;
  const wide = Math.max(1, written ? written.width : ctx.measureText(word).width), ink = ctx.measureText(word), up = written ? 104 : ink.actualBoundingBoxAscent, down = written ? 36 : ink.actualBoundingBoxDescent;
  const scale = Math.min(a * 0.9 / (up + down), (WIDE - 40) / wide), base = y1 + (a + (up - down) * scale) / 2, x0 = 500 - wide * scale / 2;
  if (written) { strokes(ctx, written, x0, base, scale, { color: '#cdd6e8', width: 20 * scale }); strokes(ctx, written, x0, base, scale, { color: INK, width: 3, dash: [1, 9] }); }
  else { ctx.font = `500 ${134 * scale}px ${FAMILY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#c3cce0'; ctx.fillText(word, x0, base); }
  // A cake with room for the candles
  box(ctx, LEFT, y2, half, b); label(t('bday_cake', { n: age }), LEFT, y2, half);
  const cw = half * 0.74, ch = b * 0.17, cx = LEFT + half / 2, floor = y2 + b - 26;
  const tier = (w, h, y) => { ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(cx - w / 2, y, w, h, 14); ctx.fill(); ctx.stroke(); const n = Math.round(w / 40); ctx.beginPath(); ctx.moveTo(cx - w / 2, y + h * 0.34); for (let i = 0; i < n; i += 1) ctx.quadraticCurveTo(cx - w / 2 + (i + 0.5) * w / n, y + h * 0.78, cx - w / 2 + (i + 1) * w / n, y + h * 0.34); ctx.stroke(); };
  tier(cw, ch, floor - ch - 10); tier(cw * 0.76, ch, floor - ch * 2 - 10);
  ctx.beginPath(); ctx.roundRect(cx - cw * 0.58, floor - 12, cw * 1.16, 12, 6); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
  // Twelve balloons, to colour as many as the age
  box(ctx, R, y2, half, b); label(t('bday_balloons', { n: age }), R, y2, half);
  const bw = (half - 40) / 4, bh = (b - 88) / 3, r = Math.min(bw * 0.36, bh / 4.1);
  for (let i = 0; i < 12; i += 1) balloon(ctx, R + 20 + (i % 4 + 0.5) * bw, y2 + 78 + Math.floor(i / 4) * bh + r * 1.2, r);
  box(ctx, LEFT, y3, half, c); label(t('bday_wish'), LEFT, y3, half);
  ctx.strokeStyle = '#9aa7c4'; ctx.lineWidth = 2; ctx.beginPath(); for (let y = y3 + 112; y < y3 + c - 14; y += 52) { ctx.moveTo(LEFT + 20, y); ctx.lineTo(LEFT + half - 20, y); } ctx.stroke();
  box(ctx, R, y3, half, c); label(t('bday_gift'), R, y3, half);
}

function drawCover(ctx, sheet, H) {
  const t = (k, v) => say(sheet.lang, k, v);
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect(52, 52, 896, H - 150, 40); ctx.stroke();
  text(ctx, t('book_t', { name: sheet.word }), 500, 220, 78, { align: 'center', weight: 850, max: 800 });
  text(ctx, t('book_h'), 500, 282, 28, { align: 'center', weight: 500, max: 780 });
  drawPip(ctx, 500, 370 + (H - 760) / 2 + 40, (H - 760) / 190);
  const art = ['butterfly', 'rocket', 'cupcake', 'turtle', 'balloons'], size = 144, y = H - 330;
  art.forEach((a, i) => drawIllustration(ctx, a, { x: 95 + i * 166, y, w: size, h: size }, 1.1));
  [[140, 390, 34], [858, 400, 34], [190, 620, 22], [882, 690, 22]].forEach(([x, yy, r]) => star(ctx, x, yy, r));
}
function drawAward(ctx, sheet, H) {
  const t = (k, v) => say(sheet.lang, k, v), mid = H / 2 - 30;
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(52, 52, 896, H - 150, 40); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(70, 70, 860, H - 186, 28); ctx.stroke();
  drawIllustration(ctx, 'trophy', { x: 360, y: 120, w: 280, h: 280 }, 1.1); star(ctx, 250, 270, 46); star(ctx, 750, 270, 46);
  text(ctx, t('award_t', { name: sheet.word }), 500, mid - 70, 72, { align: 'center', weight: 850, max: 780 });
  text(ctx, t('award_h'), 500, mid, 30, { align: 'center', weight: 500, max: 760 });
  drawPip(ctx, 500, mid + 225, 2.1);
  const y = H - 200; ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(140, y); ctx.lineTo(450, y); ctx.moveTo(550, y); ctx.lineTo(860, y); ctx.stroke();
  text(ctx, t('date'), 295, y + 34, 22, { align: 'center' }); text(ctx, t('signed'), 705, y + 34, 22, { align: 'center', max: 300 });
}

const DRAW = { trace: drawTrace, words: drawWords, maze: drawMaze, count: drawCount, dots: drawDots, match: drawMatch, mirror: drawMirror, story: drawStory, birthday: drawBirthday, cover: drawCover, award: drawAward };
export function drawSheet(canvas, sheet, paperId, width) {
  const paper = PAPER_SIZES[paperId], H = 1000 * paper.ptH / paper.ptW;
  canvas.width = width; canvas.height = Math.round(width * paper.ptH / paper.ptW);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.setTransform(width / 1000, 0, 0, width / 1000, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1000, H + 2);
  const layout = DRAW[sheet.type](ctx, sheet, H);
  text(ctx, import.meta.env?.VITE_MOBILE_APP === '1' ? 'Trendy Studio' : 'trendyshop.app', 500, H - 38, 17, { align: 'center', weight: 500, color: '#5c6a8c' });
  // Where the answers go, for playing on screen.
  return layout;
}

// The page's colours without the see-through channel, zipped by the browser.
async function packed(canvas) {
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height), rgb = new Uint8Array(data.length / 4 * 3);
  for (let from = 0, to = 0; from < data.length; from += 4, to += 3) { rgb[to] = data[from]; rgb[to + 1] = data[from + 1]; rgb[to + 2] = data[from + 2]; }
  return new Uint8Array(await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}

export async function sheetsToPdf(sheets, paperId, onProgress = () => {}) {
  const { PDFDocument, concatTransformationMatrix, drawObject, popGraphicsState, pushGraphicsState } = await import('pdf-lib');
  const paper = PAPER_SIZES[paperId], pdf = await PDFDocument.create(), canvas = document.createElement('canvas');
  pdf.setTitle('Trendy worksheets'); pdf.setAuthor('Trendy Studio');
  for (const [i, sheet] of sheets.entries()) {
    await loadPictures(sheet);
    drawSheet(canvas, sheet, paperId, paper.pxW);
    const page = pdf.addPage([paper.ptW, paper.ptH]);
    if (typeof CompressionStream === 'function') {
      // The device packs the picture itself. pdf-lib would unpack and pack every PNG again, which is slow on phones.
      const image = pdf.context.register(pdf.context.stream(await packed(canvas), { Type: 'XObject', Subtype: 'Image', Width: canvas.width, Height: canvas.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'FlateDecode' }));
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(paper.ptW, 0, 0, paper.ptH, 0, 0), drawObject(page.node.newXObject('Sheet', image)), popGraphicsState());
    } else {
      const blob = await new Promise((yes, no) => canvas.toBlob(b => b ? yes(b) : no(new Error('Could not draw the page')), 'image/png'));
      page.drawImage(await pdf.embedPng(await blob.arrayBuffer()), { x: 0, y: 0, width: paper.ptW, height: paper.ptH });
    }
    onProgress((i + 1) / sheets.length);
  }
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}
