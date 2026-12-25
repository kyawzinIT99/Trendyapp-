// Shared pens and helpers for drawing worksheets.
import { drawIllustration } from '../coloring/illustrations.js';
import { FONT_LATIN, FONT_MYANMAR } from '../coloring/pageRenderer.js';
import { startOf } from './letters.js';
import { say } from './words.js';

export const SITE = import.meta.env?.VITE_MOBILE_APP === '1' ? 'Trendy Studio' : 'trendyshop.app';
export const INK = '#16203f';
export const FAMILY = `"${FONT_LATIN}", "${FONT_MYANMAR}", "Noto Sans", "Noto Sans Thai", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif`;
export const LEFT = 70, RIGHT = 930, WIDE = RIGHT - LEFT;

export function text(ctx, value, x, y, size, { weight = 600, align = 'left', color = INK, max = 0 } = {}) {
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
  do { ctx.font = `${weight} ${size}px ${FAMILY}`; size -= 1; } while (max && size > 9 && ctx.measureText(value).width > max);
  ctx.fillText(value, x, y);
}

// Pip, the same chick as in Pip's World books, as an outline to colour. Drawn with y pointing up.
// Pip as Trendy's own character: the logo's turquoise star, coral and gold brush, and deep green.
// colour: false = outline to colour, 'open' = everyday face, 'happy' = eyes shut in a smile.
const DRESS = { body: '#fff6e2', beret: '#17805f', scarf: '#27cbe0', bag: '#f4bd4a', beak: '#f59a3c', cheek: '#ffb9a8', star: '#27d3e6', brush: '#f0694f', gold: '#e9b44c', hair: '#f6c65b' };
export function drawPip(ctx, x, y, scale, colour = false) {
  const c = part => colour ? DRESS[part] : '#fff';
  const turn = (dx, dy, deg, draw) => { ctx.save(); ctx.translate(dx, dy); ctx.rotate(deg * Math.PI / 180); draw(); ctx.restore(); };
  const shape = (points, width = 2.5, close = true, fill = '#fff') => {
    ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const p of points.slice(1)) (p.length === 2 ? ctx.lineTo(...p) : ctx.bezierCurveTo(...p));
    if (close) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    ctx.lineWidth = width; ctx.stroke();
  };
  const oval = (a, b, w, h, fill = '#fff', width = 2.4) => { ctx.beginPath(); ctx.ellipse(a, b, w, h, 0, 0, 7); ctx.fillStyle = fill; ctx.fill(); if (width) { ctx.lineWidth = width; ctx.stroke(); } };
  const box = (a, b, w, h, r, width = 2.4, fill = '#fff') => { ctx.beginPath(); ctx.roundRect(a, b, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = width; ctx.stroke(); };
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, -scale); ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  oval(-22, -53, 18, 8, c('beak')); oval(22, -53, 18, 8, c('beak'));
  box(-69, -30, 50, 68, 13, 3.4, c('bag')); box(-74, -24, 20, 28, 5, 2.4, c('bag'));
  shape([[-48, -25], [-79, 62, -27, 79, 4, 72], [80, 81, 66, -30, 42, -44], [20, -63, -35, -58, -48, -25]], 3.6, true, c('body'));
  if (colour) { ctx.fillStyle = DRESS.cheek; for (const a of [-20, 47]) { ctx.beginPath(); ctx.ellipse(a, 12, 8, 5, 0, 0, 7); ctx.fill(); } }
  if (colour === 'happy') for (const a of [-6, 32]) shape([[a - 8, 23], [a - 4, 33, a + 4, 33, a + 8, 23]], 3.6, false);
  else for (const a of [-6, 32]) { oval(a, 25, 5, 8, INK); oval(a + 1, 28, 1.7, 1.7, '#fff', 0); }
  shape([[3, 15], [11, 22, 18, 22, 25, 15], [15, 5, 12, 5, 3, 15]], 2.5, true, c('beak'));
  shape([[-35, 53], [-72, 45, -88, 73, -37, 84], [7, 102, 58, 81, 53, 65], [32, 71, -9, 62, -35, 53]], 3.2, true, c('beret'));
  turn(-13, 87, 16, () => box(-5, -2, 11, 14, 5, 2.4, c('beret')));
  shape([[-56, 2], [-9, -14, 32, -12, 55, 2], [58, -9], [24, -27, -22, -26, -54, -13]], 2.5, true, c('scarf'));
  shape([[-41, -12], [-67, -37], [-47, -38], [-27, -20]], 2.5, true, c('scarf'));
  if (colour) {
    turn(-1, 76, 9, () => { ctx.scale(1, -1); star(ctx, 0, 0, 13, DRESS.star, 2.6); });
    turn(52, -12, -31, () => {
      shape([[-5, 32], [-9, 8, -4, -30, 0, -44], [4, -30, 9, 8, 5, 32]], 2.6, true, DRESS.brush);
      shape([[-6, 32], [-8, 49], [8, 49], [6, 32]], 2.6, true, DRESS.gold);
      shape([[-8, 49], [-15, 64, -4, 70, 3, 86], [6, 74, 17, 64, 8, 49]], 2.6, true, DRESS.hair);
      shape([[0, 53], [-2, 62, 1, 68, 3, 73]], 1.8, false);
    });
  } else turn(52, -12, -31, () => { box(-7, -38, 14, 92, 3, 2.4, '#fff'); box(-7, -38, 14, 11, 3, 2.4, '#fff'); shape([[-7, 54], [0, 73], [7, 54]], 2.5, true, '#fff'); shape([[-3, 66], [0, 73], [3, 66]], 2, true, INK); shape([[0, -26], [0, 51]], 2, false); });
  oval(45, -16, 13, 10, c('body'));
  shape([[-46, -12], [-61, -36, -31, -53, -14, -25]], 2.5, true, c('body'));
  ctx.restore();
}

export function star(ctx, x, y, r, fill = '#fff', width = 4) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) { const a = i * Math.PI / 5, k = i % 2 ? r * 0.46 : r; ctx.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke();
}

// Breaks a sentence into lines. Burmese, Thai, Chinese and Japanese do not put a space between every word.
function lines(ctx, value, max) {
  const words = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(value)].map(s => s.segment) : value.split(/(?<= )/);
  // An opening quote mark belongs with the word after it.
  for (let i = words.length - 2; i >= 0; i -= 1) if (/^[“「『‘（(]+$/u.test(words[i])) words.splice(i, 2, words[i] + words[i + 1]);
  return words.reduce((out, word) => {
    const last = out.length - 1, stop = /^[\p{P}\p{M}]+$/u.test(word);
    if (stop || ctx.measureText(out[last] + word).width <= max) out[last] += word; else out.push(word.trimStart());
    return out;
  }, ['']).filter(l => l.trim());
}
export function paragraph(ctx, value, x, y, max, size, rows, options = {}) {
  let all;
  do { ctx.font = `${options.weight || 500} ${size}px ${FAMILY}`; all = lines(ctx, value, max); size -= 1; } while (all.length > rows && size > 11);
  all.forEach((l, i) => text(ctx, l.trim(), x, y + i * (size + 1) * 1.38, size + 1, { weight: 500, ...options }));
}
export const box = (ctx, x, y, w, h, r = 20) => { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke(); };

export function header(ctx, sheet, title, hint) {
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

export function strokes(ctx, written, x, base, scale, { dash, color, width, numbers = false }) {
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

export function group(ctx, art, n, x, y, w, h) {
  let best = [0, 1];
  for (let cols = 1; cols <= n; cols += 1) { const s = Math.min(w / cols, h / Math.ceil(n / cols), 130); if (s > best[0]) best = [s, cols]; }
  const [s, cols] = best, rows = Math.ceil(n / cols);
  for (let i = 0; i < n; i += 1) {
    const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
    drawIllustration(ctx, art, { x: x + (w - inRow * s) / 2 + (i % cols) * s + s * 0.05, y: y + (h - rows * s) / 2 + row * s + s * 0.05, w: s * 0.9, h: s * 0.9 }, 1.1);
  }
}

// Places a drawing's own -105 to 105 square on the page.
export const place = (x, y, size) => ([a, b]) => [x + (a + 105) * size / 210, y + (b + 105) * size / 210];
export function path(ctx, points) { ctx.beginPath(); points.forEach(p => ctx.lineTo(...p)); ctx.closePath(); ctx.lineJoin = 'round'; ctx.setLineDash([]); }

// How much of its square a drawing really fills, so it can be printed as large as the page allows.
const extents = new Map();
export function extent(art) {
  if (extents.has(art)) return extents.get(art);
  const canvas = document.createElement('canvas'), n = 210; canvas.width = n; canvas.height = n;
  const c = canvas.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#fff'; c.fillRect(0, 0, n, n); drawIllustration(c, art, { x: 0, y: 0, w: n, h: n }, 0.6);
  const { data } = c.getImageData(0, 0, n, n), found = [n, n, 0, 0];
  for (let i = 0; i < n * n; i += 1) if (data[i * 4] < 200) { const x = i % n, y = Math.floor(i / n); found[0] = Math.min(found[0], x); found[1] = Math.min(found[1], y); found[2] = Math.max(found[2], x); found[3] = Math.max(found[3], y); }
  extents.set(art, found); return found;
}
