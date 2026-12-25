// Duplicate one picture across a full page. Everything runs on the device; nothing is uploaded.
import { PAPER_SIZES } from './catalog.js';

export const COPY_COUNTS = [2, 4, 6, 9, 12, 20, 30];
const SQUARE = { id: 'square', ptW: 600, ptH: 600, pxW: 1400, pxH: 1400 };

function gridFor(count, pageW, pageH, aspect, margin, gap) {
  let best = null;
  for (let cols = 1; cols <= count; cols += 1) {
    if (count % cols) continue;
    const rows = count / cols;
    const cellW = (pageW - margin * 2 - gap * (cols - 1)) / cols;
    const cellH = (pageH - margin * 2 - gap * (rows - 1)) / rows;
    if (cellW <= 0 || cellH <= 0) continue;
    const w = Math.min(cellW, cellH * aspect);
    const area = w * (w / aspect);
    if (!best || area > best.area) best = { cols, rows, cellW, cellH, area };
  }
  return best;
}

// "Big & small": where the double-size copies sit in the grid (column, row).
const MIXED = {
  4: { cols: 2, rows: 5, big: [[0, 0], [0, 3]] },
  6: { cols: 3, rows: 3, big: [[0, 0]] },
  9: { cols: 3, rows: 4, big: [[1, 1]] },
  12: { cols: 3, rows: 6, big: [[0, 0], [1, 3]] },
  20: { cols: 5, rows: 7, big: [[0, 0], [3, 1], [1, 3], [3, 4], [0, 5]] },
  30: { cols: 6, rows: 7, big: [[0, 0], [4, 1], [1, 3], [4, 5]] },
};

function mixedFor(plan, pageW, pageH, aspect, margin, gap, turn) {
  const cols = turn ? plan.rows : plan.cols;
  const rows = turn ? plan.cols : plan.rows;
  const big = plan.big.map(([c, r]) => (turn ? [r, c] : [c, r]));
  const cellW = (pageW - margin * 2 - gap * (cols - 1)) / cols;
  const cellH = (pageH - margin * 2 - gap * (rows - 1)) / rows;
  const cells = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const lead = big.some(([bc, br]) => bc === c && br === r);
      if (!lead && big.some(([bc, br]) => c >= bc && c <= bc + 1 && r >= br && r <= br + 1)) continue;
      const span = lead ? 2 : 1;
      cells.push({
        x: margin + c * (cellW + gap), y: margin + r * (cellH + gap),
        w: cellW * span + gap * (span - 1), h: cellH * span + gap * (span - 1),
      });
    }
  }
  const w = Math.min(cellW, cellH * aspect);
  return { cols, rows, cells, area: w * (w / aspect) };
}

function plainFor(count, pageW, pageH, aspect, margin, gap) {
  const grid = gridFor(count, pageW, pageH, aspect, margin, gap);
  const cells = Array.from({ length: count }, (_, i) => ({
    x: margin + (i % grid.cols) * (grid.cellW + gap),
    y: margin + Math.floor(i / grid.cols) * (grid.cellH + gap),
    w: grid.cellW, h: grid.cellH,
  }));
  return { cols: grid.cols, rows: grid.rows, cells, area: grid.area };
}

/** Page size and one box per copy. Turns the paper sideways when that makes the copies bigger. */
export function sheetLayout({ count = 6, paper = 'a4', aspect = 1, fit = 'whole', mixed = false } = {}) {
  const base = paper === 'square' ? SQUARE : (PAPER_SIZES[paper] || PAPER_SIZES.a4);
  const n = COPY_COUNTS.includes(Number(count)) ? Number(count) : 6;
  const shape = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const margin = Math.round(Math.min(base.pxW, base.pxH) * 0.045);
  const gap = Math.round(margin * 0.45);
  const plan = mixed ? MIXED[n] : null;
  const best = (w, h) => (plan
    ? [false, true].map((turn) => mixedFor(plan, w, h, shape, margin, gap, turn)).sort((a, b) => b.area - a.area)[0]
    : plainFor(n, w, h, shape, margin, gap));
  const upright = best(base.pxW, base.pxH);
  const sideways = best(base.pxH, base.pxW);
  const turned = sideways.area > upright.area * 1.02;
  const grid = turned ? sideways : upright;
  const boxes = grid.cells.map((cell) => {
    const w = fit === 'fill' ? cell.w : Math.min(cell.w, cell.h * shape);
    const h = fit === 'fill' ? cell.h : w / shape;
    return { x: cell.x + (cell.w - w) / 2, y: cell.y + (cell.h - h) / 2, w, h };
  });
  return {
    width: turned ? base.pxH : base.pxW, height: turned ? base.pxW : base.pxH,
    boxes, cols: grid.cols, rows: grid.rows,
    ptW: turned ? base.ptH : base.ptW, ptH: turned ? base.ptW : base.ptH,
  };
}

export const DESIGNS = ['rounded', 'circle', 'heart', 'star', 'card', 'box'];
const CUTOUTS = ['circle', 'heart', 'star'];
/** Circles, hearts and stars always crop the photo to fill the shape. */
export const alwaysFills = (design) => CUTOUTS.includes(design);
const FRAME_COLORS = ['#ff6b6b', '#ffb703', '#2ec4b6', '#4d96ff', '#b185f7', '#ff8fc7', '#6bcb77'];

function shapePath(ctx, design, x, y, w, h) {
  ctx.beginPath();
  if (design === 'circle') {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (design === 'heart') {
    ctx.moveTo(x + w * 0.5, y + h * 0.98);
    ctx.bezierCurveTo(x + w * 0.3, y + h * 0.84, x, y + h * 0.62, x, y + h * 0.33);
    ctx.bezierCurveTo(x, y + h * 0.12, x + w * 0.14, y + h * 0.02, x + w * 0.28, y + h * 0.02);
    ctx.bezierCurveTo(x + w * 0.39, y + h * 0.02, x + w * 0.47, y + h * 0.08, x + w * 0.5, y + h * 0.17);
    ctx.bezierCurveTo(x + w * 0.53, y + h * 0.08, x + w * 0.61, y + h * 0.02, x + w * 0.72, y + h * 0.02);
    ctx.bezierCurveTo(x + w * 0.86, y + h * 0.02, x + w, y + h * 0.12, x + w, y + h * 0.33);
    ctx.bezierCurveTo(x + w, y + h * 0.62, x + w * 0.7, y + h * 0.84, x + w * 0.5, y + h * 0.98);
  } else if (design === 'star') {
    // A chubby star with soft points: more of the photo shows and it is easy to cut.
    const point = (i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 0.33 : 0.53;
      return [x + w * (0.5 + r * Math.cos(a)), y + h * (0.53 + r * Math.sin(a))];
    };
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.moveTo(...mid(point(9), point(0)));
    for (let i = 0; i < 10; i += 1) ctx.arcTo(...point(i), ...mid(point(i), point((i + 1) % 10)), Math.min(w, h) * (i % 2 ? 0.02 : 0.05));
  } else {
    ctx.roundRect(x, y, w, h, design === 'rounded' ? Math.min(w, h) * 0.13 : design === 'card' ? Math.min(w, h) * 0.03 : 0);
  }
  ctx.closePath();
}

function writeName(ctx, text, cx, cy, maxW, size) {
  let px = size;
  ctx.fillStyle = '#151923';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${px}px Outfit, system-ui, sans-serif`;
  const wide = ctx.measureText(text).width;
  if (wide > maxW) {
    px *= maxW / wide;
    ctx.font = `700 ${px}px Outfit, system-ui, sans-serif`;
  }
  ctx.fillText(text, cx, cy);
  return Math.min(wide, maxW);
}

export function drawPhotoSheet(canvas, img, {
  count, paper, fit, cutLines = true, label = '', scale = 1, design = 'box', mixed = false, colorful = false, solidLines = false,
} = {}) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const short = Math.min(iw, ih);
  const text = String(label || '').trim().slice(0, 40);
  const cutout = alwaysFills(design);
  const card = design === 'card';
  // Space kept inside every copy, as a share of the photo's short side.
  const edge = card ? 0.07 : 0;
  const foot = card ? 0.2 : text && !cutout ? 0.16 : 0;
  const aspect = cutout ? 1 : (iw + short * edge * 2) / (ih + short * (edge + foot));
  const layout = sheetLayout({ count, paper, mixed, aspect, fit: cutout ? 'whole' : fit });
  canvas.width = Math.round(layout.width * scale);
  canvas.height = Math.round(layout.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  layout.boxes.forEach((box, index) => {
    const unit = fit === 'fill' || cutout ? Math.min(box.w, box.h) / (1 + edge + foot) : box.w / (iw + short * edge * 2) * short;
    const rim = colorful && !card ? Math.min(box.w, box.h) * 0.045 : 0;
    const footH = unit * foot;
    ctx.save();
    shapePath(ctx, design, box.x, box.y, box.w, box.h);
    ctx.fillStyle = colorful ? FRAME_COLORS[index % FRAME_COLORS.length] : '#ffffff';
    ctx.fill();
    ctx.clip();
    const x = box.x + unit * edge + rim;
    const y = box.y + unit * edge + rim;
    const w = box.w - (unit * edge + rim) * 2;
    const h = box.h - unit * edge - rim * 2 - footH;
    if (footH && !card) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y + h, w, footH);
    }
    shapePath(ctx, card || footH ? 'box' : design, x, y, w, h);
    ctx.clip();
    const zoom = Math.max(w / iw, h / ih);
    const sw = w / zoom;
    const sh = h / zoom;
    // Faces are usually above the middle, so a tall photo loses more from the bottom.
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) * 0.35, sw, sh, x, y, w, h);
    ctx.restore();
    if (text && footH) {
      writeName(ctx, text, box.x + box.w / 2, y + h + footH / 2, w * 0.92, footH * 0.56);
    } else if (text) {
      // The name sits inside the shape, so cutting it out never cuts the name off.
      const cy = box.y + box.h * (design === 'heart' ? 0.62 : design === 'star' ? 0.62 : 0.8);
      const max = box.w * (design === 'heart' ? 0.56 : design === 'star' ? 0.44 : 0.56);
      const size = box.h * 0.085;
      ctx.font = `700 ${size}px Outfit, system-ui, sans-serif`;
      const wide = Math.min(max, ctx.measureText(text).width);
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath();
      ctx.roundRect(box.x + box.w / 2 - wide / 2 - size * 0.6, cy - size * 0.8, wide + size * 1.2, size * 1.6, size * 0.8);
      ctx.fill();
      writeName(ctx, text, box.x + box.w / 2, cy, max, size);
    }
    if (cutLines || (card && !colorful)) {
      ctx.save();
      shapePath(ctx, design, box.x, box.y, box.w, box.h);
      ctx.strokeStyle = solidLines ? '#151923' : cutLines ? '#8a94a6' : '#d5dae2';
      ctx.lineWidth = solidLines ? 4 : 2;
      if (cutLines && !solidLines) ctx.setLineDash([12, 9]);
      ctx.stroke();
      ctx.restore();
    }
  });
  return layout;
}

/** Cut away empty white edges, so copies of a small drawing are not mostly blank. */
export function trimWhite(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = (y * width + x) * 4;
      if (data[p + 3] < 8 || (data[p] > 248 && data[p + 1] > 248 && data[p + 2] > 248)) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return null;
  const pad = 12;
  left = Math.max(0, left - pad);
  top = Math.max(0, top - pad);
  const w = Math.min(width, right + pad + 1) - left;
  const h = Math.min(height, bottom + pad + 1) - top;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.getContext('2d').drawImage(canvas, left, top, w, h, 0, 0, w, h);
  return out;
}

// canvas.toBlob waits for an idle screen, which took 13 seconds on a real Android phone.
// toDataURL does the same work at once (about 0.1 seconds).
export function canvasBlob(canvas, type, quality) {
  const [head, body = ''] = canvas.toDataURL(type, quality).split(',');
  if (!body) throw new Error('Could not prepare the page.');
  const text = atob(body);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i);
  return new Blob([bytes], { type: head.slice(5).split(';')[0] });
}

export async function photoSheetFile(img, options, kind = 'pdf') {
  const canvas = document.createElement('canvas');
  const layout = drawPhotoSheet(canvas, img, options);
  if (kind === 'png') return canvasBlob(canvas, 'image/png');
  const jpg = canvasBlob(canvas, 'image/jpeg', 0.95);
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  pdf.setTitle('Trendy photo page');
  const page = pdf.addPage([layout.ptW, layout.ptH]);
  page.drawImage(await pdf.embedJpg(await jpg.arrayBuffer()), { x: 0, y: 0, width: layout.ptW, height: layout.ptH });
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}
