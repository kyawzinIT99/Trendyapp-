// Draws the newer worksheets: secret picture, spot the difference, sudoku, memory cards and the fold-up book.
import { drawIllustration } from '../coloring/illustrations.js';
import { FOLDING, HUES, LEAVES, SECRET_SIZE } from './games.js';
import { box, drawPip, extent, group, header, INK, LEFT, paragraph, SITE, star, text, WIDE } from './ink.js';
import { ART_NAMES, say } from './words.js';

const TOP = 262;
const line = (ctx, x1, y1, x2, y2, { color = INK, width = 3, dash = [] } = {}) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'butt'; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); };
// Fits what is really drawn, not its empty edges, into a box. Things can stand on the bottom of it.
function fitted(ctx, art, x, y, w, h, { stand = false, turned = false, stroke = 1 } = {}) {
  const [x1, y1, x2, y2] = extent(art), scale = Math.min(w / (x2 - x1), h / (y2 - y1)), tall = (y2 - y1) * scale, cx = x + w / 2, cy = stand ? y + h - tall / 2 : y + h / 2;
  ctx.save(); ctx.translate(cx, cy); if (turned) ctx.rotate(Math.PI);
  drawIllustration(ctx, art, { x: -(x1 + x2) / 2 * scale, y: -(y1 + y2) / 2 * scale, w: 210 * scale, h: 210 * scale }, stroke); ctx.restore();
}

export function drawSecret(ctx, sheet, H) {
  const { cells, key, sums } = sheet.puzzle, t = k => say(sheet.lang, k), n = SECRET_SIZE;
  header(ctx, sheet, t('secret_t'), t(sheet.answers ? 'answers' : 'secret_h'));
  const kw = WIDE / 3, keyH = Math.ceil(key.length / 3) * 58;
  if (!sheet.play) key.forEach((k, i) => {
    const x = LEFT + (i % 3) * kw, y = TOP + 6 + Math.floor(i / 3) * 58;
    ctx.fillStyle = HUES[k.hue]; ctx.beginPath(); ctx.roundRect(x, y, 58, 44, 10); ctx.fill(); box(ctx, x, y, 58, 44, 10);
    text(ctx, String(k.total), x + 29, y + 31, 26, { align: 'center', weight: 800, color: k.hue === 'k' ? '#fff' : INK });
    text(ctx, t('hue_' + k.hue), x + 72, y + 31, 25, { max: kw - 84 });
  });
  const y0 = sheet.play ? 250 : TOP + keyH + 14, size = Math.min(WIDE, H - y0 - 80), cell = size / n, x0 = 500 - size / 2;
  cells.forEach((hue, i) => {
    const x = x0 + (i % n) * cell, y = y0 + Math.floor(i / n) * cell;
    if (sheet.answers) { ctx.fillStyle = HUES[hue]; ctx.fillRect(x, y, cell + 0.8, cell + 0.8); }
    else text(ctx, sums[i], x + cell / 2, y + cell * 0.62, cell * 0.36, { align: 'center', weight: 650, max: cell * 0.88 });
  });
  if (!sheet.answers) for (let i = 1; i < n; i += 1) { line(ctx, x0 + i * cell, y0, x0 + i * cell, y0 + size, { color: '#9aa7c4', width: 1.8 }); line(ctx, x0, y0 + i * cell, x0 + size, y0 + i * cell, { color: '#9aa7c4', width: 1.8 }); }
  box(ctx, x0, y0, size, size, 6);
  return { x0, y0, cell };
}

export function drawSpot(ctx, sheet, H) {
  const { rows, cols, first, second, changes } = sheet.puzzle, t = (k, v) => say(sheet.lang, k, v);
  header(ctx, sheet, t('spot_t'), sheet.answers ? t('answers') : t('spot_h', { n: changes.length }));
  const gap = 26, tall = (H - TOP - 84 - gap) / 2, spots = [], cw = WIDE / cols, ch = (tall - 14) / rows;
  [first, second].forEach((toys, side) => {
    const y0 = TOP - 6 + side * (tall + gap);
    box(ctx, LEFT, y0, WIDE, tall, 18);
    for (let s = 1; s < rows; s += 1) { line(ctx, LEFT, y0 + s * ch, LEFT + WIDE, y0 + s * ch); line(ctx, LEFT, y0 + s * ch + 10, LEFT + WIDE, y0 + s * ch + 10); }
    line(ctx, LEFT, y0 + rows * ch, LEFT + WIDE, y0 + rows * ch);
    toys.forEach((toy, i) => {
      const x = LEFT + (i % cols) * cw, y = y0 + Math.floor(i / cols) * ch, w = cw - 40, h = ch - 34;
      if (!toy.gone) { const k = toy.small ? 0.55 : 1; fitted(ctx, toy.art, x + 20 + w * (1 - k) / 2, y + 32 + h * (1 - k), w * k, h * k, { stand: true, turned: toy.turned, stroke: 1 }); }
      const found = changes.indexOf(i);
      const spot = { x: x + cw / 2, y: y + ch / 2 + 5, r: Math.min(cw, ch) / 2 - 5, w: cw / 2, h: ch / 2, change: found };
      spots.push(spot);
      if (sheet.answers && found >= 0) { ctx.strokeStyle = '#8fa0c6'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(spot.x, spot.y, spot.r, 0, 7); ctx.stroke(); }
    });
  });
  return { spots };
}

export function drawSudoku(ctx, sheet, H) {
  const { n, bw, bh, solution, cells, art } = sheet.puzzle, t = k => say(sheet.lang, k), filled = sheet.filled || [];
  header(ctx, sheet, t('sudoku_t'), t(sheet.answers ? 'answers' : 'sudoku_h'));
  const keyH = 130, size = Math.min(WIDE, H - TOP - keyH - 120), cell = size / n, x0 = 500 - size / 2, y0 = TOP + 6;
  cells.forEach((v, i) => {
    const x = x0 + (i % n) * cell, y = y0 + Math.floor(i / n) * cell, own = v !== null, show = own || sheet.answers || filled.includes(i);
    if (own) { ctx.fillStyle = '#eef2f8'; ctx.fillRect(x, y, cell, cell); }
    if (show) fitted(ctx, art[solution[i]], x + cell * 0.15, y + cell * 0.15, cell * 0.7, cell * 0.7, { stroke: 0.9 });
  });
  for (let i = 1; i < n; i += 1) { line(ctx, x0 + i * cell, y0, x0 + i * cell, y0 + size, { width: i % bw ? 2 : 6 }); line(ctx, x0, y0 + i * cell, x0 + size, y0 + i * cell, { width: i % bh ? 2 : 6 }); }
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.strokeRect(x0, y0, size, size);
  // The pictures to use, each with a number that is quicker to write.
  if (!sheet.play) art.forEach((a, i) => { const w = WIDE / n, x = LEFT + i * w, y = y0 + size + 34; const s = n > 4 ? 72 : 90; fitted(ctx, a, x + w / 2 - s + 4, y, s, 90, { stroke: 1 }); text(ctx, String(i + 1), x + w / 2 + 32, y + 62, n > 4 ? 40 : 46, { align: 'center', weight: 800 }); });
  return { x0, y0, cell };
}

export function drawCards(ctx, sheet, H) {
  const { kind, pairs, order } = sheet.puzzle;
  header(ctx, sheet, say(sheet.lang, 'cards_t'), say(sheet.lang, 'cards_h'));
  const w = WIDE / 3, h = (H - TOP - 80) / 4, cards = [];
  order.forEach(({ pair, side }, i) => {
    const x = LEFT + (i % 3) * w, y = TOP + Math.floor(i / 3) * h, p = pairs[pair], cx = x + w / 2;
    cards.push({ x, y, w, h, pair });
    if (p.name) { drawPip(ctx, cx, y + h * 0.42, h / 270); text(ctx, sheet.word, cx, y + h * 0.88, 36, { align: 'center', weight: 800, max: w - 36 }); }
    else if (!side && kind === 'number') group(ctx, p.art, p.n, x + 24, y + 24, w - 48, h - 48);
    else if (!side || kind === 'picture') fitted(ctx, p.art, x + 44, y + 34, w - 88, h - 68, { stroke: 1.1 });
    else text(ctx, kind === 'number' ? String(p.n) : ART_NAMES[p.art][sheet.lang] || ART_NAMES[p.art].en, cx, y + h / 2 + (kind === 'number' ? 42 : 16), kind === 'number' ? 120 : 46, { align: 'center', weight: 800, max: w - 36 });
  });
  const cut = { color: '#5c6a8c', width: 2.5, dash: [12, 9] };
  for (let i = 0; i <= 3; i += 1) line(ctx, LEFT + i * w, TOP, LEFT + i * w, TOP + 4 * h, cut);
  for (let i = 0; i <= 4; i += 1) line(ctx, LEFT, TOP + i * h, LEFT + WIDE, TOP + i * h, cut);
  return { cards };
}

// One page of the little book, drawn 1000 units wide.
function leaf(ctx, sheet, n, H) {
  const t = k => say(sheet.lang, k, { name: sheet.word }), { art } = LEAVES[n], room = H * 0.6;
  const words = (y, size, rows, weight) => paragraph(ctx, t('mini_' + n), 500, y, 820, size, rows, { align: 'center', weight });
  if (n === 0) {
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(80, 80, 840, H - 160, 60); ctx.stroke();
    paragraph(ctx, t('mini_0'), 500, 260, 740, 96, 2, { align: 'center', weight: 850 });
    fitted(ctx, art, 150, 480, 290, H * 0.42, { stroke: 0.7 }); drawPip(ctx, 645, H * 0.62, 2.3);
    star(ctx, 190, H - 220, 46, '#fff', 7); star(ctx, 820, 480, 46, '#fff', 7); return;
  }
  if (n === 7) {
    paragraph(ctx, t('mini_7'), 500, 330, 780, 84, 2, { align: 'center', weight: 850 }); drawPip(ctx, 500, H * 0.5, 2.5);
    text(ctx, t('mini_by'), 500, H * 0.76, 46, { align: 'center', max: 780 }); line(ctx, 220, H * 0.84, 780, H * 0.84, { width: 5 });
    text(ctx, SITE, 500, H - 90, 34, { align: 'center', weight: 500, color: '#5c6a8c' }); return;
  }
  if (art) fitted(ctx, art, 130, 110, 740, room - 60, { stroke: 0.65 });
  else { box(ctx, 110, 100, 780, room - 40, 40); text(ctx, t('mini_you'), 500, 180, 42, { align: 'center', max: 700, color: '#5c6a8c' }); }
  words(room + 150, 60, 4, 700);
  text(ctx, String(n), 500, H - 70, 36, { align: 'center', weight: 700 });
}
export const drawLeaf = (ctx, sheet, H) => { leaf(ctx, sheet, sheet.n, H); };

export function drawMini(ctx, sheet, H) {
  const w = H / 4, h = 500, k = Math.min(w / 1000, h / 1414);
  ctx.save(); ctx.translate(1000, 0); ctx.rotate(Math.PI / 2);
  const put = (n, col, top) => { ctx.save(); ctx.translate((col + 0.5) * w, top ? h / 2 : h * 1.5); if (top) ctx.rotate(Math.PI); ctx.scale(k, k); ctx.translate(-500, -707); leaf(ctx, sheet, n, 1414); ctx.restore(); };
  FOLDING.top.forEach((n, i) => put(n, i, true)); FOLDING.bottom.forEach((n, i) => put(n, i, false));
  const fold = { color: '#a9b4cb', width: 2, dash: [10, 10] };
  for (let i = 1; i < 4; i += 1) line(ctx, i * w, 0, i * w, 1000, fold);
  line(ctx, 0, h, w, h, fold); line(ctx, 3 * w, h, 4 * w, h, fold);
  line(ctx, w, h, 3 * w, h, { width: 5 });
  ctx.restore();
}

export function drawFold(ctx, sheet, H) {
  const t = k => say(sheet.lang, k), each = (H - TOP - 90) / 5, dash = { color: '#8a97b4', width: 2.5, dash: [9, 8] };
  text(ctx, t('fold_t'), LEFT, 172, 54, { weight: 800, max: 650 });
  const below = ctx.measureText(t('fold_t')).actualBoundingBoxDescent;
  text(ctx, t('fold_h'), LEFT, Math.max(212, 172 + below + 27), 24, { weight: 500, max: 650 }); drawPip(ctx, 850, 190, 0.78);
  const paper = (x, y, w, h) => { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.strokeRect(x, y, w, h); };
  const shape = (points, fill = '#fff') => { ctx.beginPath(); points.forEach(p => ctx.lineTo(...p)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.setLineDash([]); ctx.stroke(); };
  const arrow = (x, y, dx) => { line(ctx, x, y, x + dx, y, { width: 7 }); const s = Math.sign(dx); ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(x + dx + s * 20, y); ctx.lineTo(x + dx - s * 4, y - 14); ctx.lineTo(x + dx - s * 4, y + 14); ctx.fill(); };
  const steps = [
    (x, y) => { paper(x, y, 240, 160); for (let i = 1; i < 4; i += 1) line(ctx, x + i * 60, y, x + i * 60, y + 160, dash); line(ctx, x, y + 80, x + 240, y + 80, dash); },
    (x, y) => { paper(x + 60, y, 120, 160); line(ctx, x + 120, y, x + 120, y + 160, dash); line(ctx, x + 120, y + 80, x + 180, y + 80, dash); line(ctx, x + 60, y + 80, x + 120, y + 80, { width: 9 }); arrow(x + 4, y + 80, 28); },
    (x, y) => { paper(x, y + 40, 240, 80); for (let i = 1; i < 4; i += 1) line(ctx, x + i * 60, y + 40, x + i * 60, y + 120, dash); line(ctx, x + 60, y + 40, x + 180, y + 40, { width: 9 }); },
    // From above: the middle opens and both ends come in.
    (x, y) => { line(ctx, x + 44, y + 80, x + 82, y + 80, { width: 6 }); line(ctx, x + 158, y + 80, x + 196, y + 80, { width: 6 }); shape([[x + 82, y + 80], [x + 120, y + 24], [x + 158, y + 80], [x + 120, y + 136]]); arrow(x - 4, y + 80, 22); arrow(x + 244, y + 80, -22); },
    (x, y) => { shape([[x + 72, y + 10], [x + 84, y + 2], [x + 184, y + 2], [x + 184, y + 146], [x + 172, y + 156]]); paper(x + 72, y + 10, 104, 148); drawPip(ctx, x + 124, y + 92, 0.52); },
  ];
  steps.forEach((draw, i) => {
    const y = TOP + 10 + i * each;
    ctx.beginPath(); ctx.arc(LEFT + 26, y + each / 2 - 12, 26, 0, 7); ctx.fillStyle = INK; ctx.fill(); text(ctx, String(i + 1), LEFT + 26, y + each / 2 - 1, 30, { align: 'center', weight: 800, color: '#fff' });
    draw(LEFT + 90, y + (each - 184) / 2); ctx.lineCap = 'round';
    paragraph(ctx, t('fold_' + (i + 1)), 440, y + each / 2 - 26, 480, 29, 4, { weight: 600 });
  });
}
