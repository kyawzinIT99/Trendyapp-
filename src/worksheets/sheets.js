// Draws one worksheet on a canvas. The same drawing is used for the preview and the printed PDF.
// Every sheet is laid out on a page 1000 units wide.
import { PAPER_SIZES } from '../coloring/catalog.js';
import { drawIllustration } from '../coloring/illustrations.js';
import { FONT_LATIN, FONT_MYANMAR } from '../coloring/pageRenderer.js';
import { startOf, writeText } from './letters.js';

const INK = '#16203f';
const FAMILY = `"${FONT_LATIN}", "${FONT_MYANMAR}", "Noto Sans", system-ui, sans-serif`;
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

function header(ctx, title, hint) {
  text(ctx, 'Name', LEFT, 82, 22);
  text(ctx, 'Date', 660, 82, 22);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(140, 86); ctx.lineTo(620, 86); ctx.moveTo(720, 86); ctx.lineTo(RIGHT, 86); ctx.stroke();
  text(ctx, title, LEFT, 172, 54, { weight: 800, max: 650 });
  // Scripts with parts below the line, such as Burmese, push the hint down.
  const below = ctx.measureText(title).actualBoundingBoxDescent;
  text(ctx, hint, LEFT, Math.max(212, 172 + below + 27), 24, { weight: 500, max: 650 });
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
  header(ctx, `Trace ${sheet.word}`, numbers ? 'Start at 1 and follow the numbers. Then try it by yourself.' : 'Trace the letters. Then try it by yourself.');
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
  header(ctx, sheet.title || 'Word search', sheet.answers ? 'Answers' : sheet.hint);
  if (!n) return;
  const perRow = 3, lines = Math.ceil(words.length / perRow), listH = lines * 42 + 20;
  const size = Math.min(WIDE, H - 270 - 90 - listH), cell = size / n, x0 = 500 - size / 2, y0 = 262;
  if (sheet.answers) for (const a of answers) {
    ctx.beginPath(); ctx.lineCap = 'round'; ctx.strokeStyle = '#cfd8ea'; ctx.lineWidth = cell * 0.72;
    ctx.moveTo(x0 + (a.x + 0.5) * cell, y0 + (a.y + 0.5) * cell); ctx.lineTo(x0 + (a.x + a.dx * (a.length - 1) + 0.5) * cell, y0 + (a.y + a.dy * (a.length - 1) + 0.5) * cell); ctx.stroke();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(x0 - 8, y0 - 8, size + 16, size + 16, 20); ctx.stroke();
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) text(ctx, grid[y][x], x0 + (x + 0.5) * cell, y0 + (y + 0.5) * cell + cell * 0.2, cell * 0.56, { align: 'center', max: cell * 0.92 });
  words.forEach((w, i) => {
    const x = LEFT + (i % perRow) * (WIDE / perRow), y = y0 + size + 62 + Math.floor(i / perRow) * 42;
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y - 19, 20, 20);
    if (sheet.answers) { ctx.beginPath(); ctx.moveTo(x + 4, y - 9); ctx.lineTo(x + 9, y - 4); ctx.lineTo(x + 17, y - 16); ctx.lineWidth = 3; ctx.stroke(); }
    text(ctx, w.label, x + 32, y, 26, { max: WIDE / perRow - 44 });
  });
}

function drawMaze(ctx, sheet, H) {
  const { w, h, open, route } = sheet.puzzle;
  header(ctx, sheet.title || 'Help Pip reach the star', sheet.answers ? 'Answer' : 'Draw a line from Pip to the star. Do not cross the walls.');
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
}

function drawCount(ctx, sheet, H) {
  const { count, sums } = sheet.puzzle;
  header(ctx, sheet.title || 'Count and add', sheet.answers ? 'Answers' : 'Count the pictures and write the number. Then colour them in.');
  const y0 = 262, bw = (WIDE - 30) / 2, avail = H - y0 - 90, bh = avail * 0.29, sh = avail * 0.095;
  const answer = (x, y, s, value) => { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, s, s, 12); ctx.stroke(); if (sheet.answers) text(ctx, String(value), x + s / 2, y + s * 0.7, s * 0.56, { align: 'center', weight: 700 }); };
  const group = (art, n, x, y, w, h) => {
    let best = [0, 1];
    for (let cols = 1; cols <= n; cols += 1) { const s = Math.min(w / cols, h / Math.ceil(n / cols), 130); if (s > best[0]) best = [s, cols]; }
    const [s, cols] = best, rows = Math.ceil(n / cols);
    for (let i = 0; i < n; i += 1) {
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
      drawIllustration(ctx, art, { x: x + (w - inRow * s) / 2 + (i % cols) * s + s * 0.05, y: y + (h - rows * s) / 2 + row * s + s * 0.05, w: s * 0.9, h: s * 0.9 }, 1.1);
    }
  };
  count.forEach((c, i) => {
    const x = LEFT + (i % 2) * (bw + 30), y = y0 + Math.floor(i / 2) * (bh + 22);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 20); ctx.stroke();
    group(c.art, c.n, x + 14, y + 14, bw - 124, bh - 28);
    answer(x + bw - 98, y + bh - 98, 82, c.n);
  });
  const top = y0 + 2 * (bh + 22) + 6;
  sums.forEach((s, i) => {
    const y = top + i * sh, mid = y + sh / 2 + 13;
    group(s.art, s.a, LEFT, y, 250, sh - 8); text(ctx, '+', 345, mid, 40, { align: 'center', weight: 700 });
    group(s.art, s.b, 370, y, 250, sh - 8);
    text(ctx, `${s.a} + ${s.b} =`, 830, mid - 2, 34, { align: 'right', weight: 700 });
    const box = Math.min(74, sh - 14); answer(850, y + (sh - 8 - box) / 2, box, s.a + s.b);
  });
}

const DRAW = { trace: drawTrace, words: drawWords, maze: drawMaze, count: drawCount };
export function drawSheet(canvas, sheet, paperId, width) {
  const paper = PAPER_SIZES[paperId], H = 1000 * paper.ptH / paper.ptW;
  canvas.width = width; canvas.height = Math.round(width * paper.ptH / paper.ptW);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.setTransform(width / 1000, 0, 0, width / 1000, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1000, H + 2);
  DRAW[sheet.type](ctx, sheet, H);
  text(ctx, import.meta.env?.VITE_MOBILE_APP === '1' ? 'Trendy Studio' : 'trendyshop.app', 500, H - 38, 17, { align: 'center', weight: 500, color: '#5c6a8c' });
}

export async function sheetsToPdf(sheets, paperId, onProgress = () => {}) {
  const { PDFDocument } = await import('pdf-lib');
  const paper = PAPER_SIZES[paperId], pdf = await PDFDocument.create(), canvas = document.createElement('canvas');
  pdf.setTitle('Trendy worksheets'); pdf.setAuthor('Trendy Studio');
  for (const [i, sheet] of sheets.entries()) {
    drawSheet(canvas, sheet, paperId, paper.pxW);
    const blob = await new Promise((yes, no) => canvas.toBlob(b => b ? yes(b) : no(new Error('Could not draw the page')), 'image/png'));
    const image = await pdf.embedPng(await blob.arrayBuffer());
    pdf.addPage([paper.ptW, paper.ptH]).drawImage(image, { x: 0, y: 0, width: paper.ptW, height: paper.ptH });
    onProgress((i + 1) / sheets.length);
  }
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}
