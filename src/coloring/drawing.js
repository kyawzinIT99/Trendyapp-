import { softContext } from './softContext.js';
// Store brush instructions only. A tracing photo is never part of a draft.
export function readDrawing(key) {
  try {
    const strokes = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(strokes) && strokes.every(s =>
      typeof s?.erase === 'boolean' && /^#[0-9a-f]{6}$/i.test(s.color) &&
      Array.isArray(s.points) && s.points.length >= 3 && s.points.length % 3 === 0 &&
      s.points.every(Number.isFinite))) return strokes;
  } catch { /* Storage may be disabled or an old draft unreadable. */ }
  return [];
}

export function saveDrawing(key, strokes) {
  try {
    if (strokes.length) localStorage.setItem(key, JSON.stringify(strokes));
    else localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export const BRUSH_TOOLS = [
  { id: 'pen', en: 'Pen', my: 'ခဲတံ', icon: '🖊️' },
  { id: 'crayon', en: 'Crayon', my: 'ဖယောင်း', icon: '🖍️' },
  { id: 'marker', en: 'Marker', my: 'မာကာ', icon: '🖌️' },
  { id: 'highlighter', en: 'Glow', my: 'ဟိုက်လိုက်', icon: '🟡' },
  { id: 'rainbow', en: 'Rainbow', my: 'သက်တံ', icon: '🌈' },
  { id: 'spray', en: 'Glitter', my: 'မှုတ်ဆေး', icon: '✨' },
];

function seeded(n) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// Each point carries the brush width at that instant so pen pressure survives replay.
export function drawPoint(ctx, mode, stroke, i) {
  const { points, erase, color, brush = 'pen', opacity = 1 } = stroke;
  const strokeAlpha = Number.isFinite(Number(opacity)) ? Math.min(1, Math.max(0.05, Number(opacity))) : 1;
  const [x, y, width] = [points[i], points[i + 1], points[i + 2]];
  const cut = mode === 'scratch' ? !erase : (mode === 'trace' || mode === 'draw') && erase;
  const useBrush = !erase && mode !== 'scratch' ? brush : 'pen';
  const hueColor = `hsl(${(i * 9) % 360}, 92%, 56%)`;
  const ink = erase
    ? (mode === 'scratch' ? '#0f1021' : '#ffffff')
    : (useBrush === 'rainbow' ? hueColor : color);

  ctx.save();
  ctx.globalCompositeOperation = cut ? 'destination-out' : 'source-over';

  if (useBrush === 'crayon') {
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.52 * strokeAlpha;
    const dots = Math.max(8, Math.min(28, Math.round(width * 1.1)));
    const r = width * 0.52;
    const px = i > 0 ? points[i - 3] : x;
    const py = i > 0 ? points[i - 2] : y;
    for (let s = 0; s < 2; s += 1) {
      const t = s * 0.5;
      const cx = px + (x - px) * t;
      const cy = py + (y - py) * t;
      for (let d = 0; d < dots; d += 1) {
        const seed = i * 31 + s * 17 + d;
        const angle = seeded(seed) * Math.PI * 2;
        const dist = Math.sqrt(seeded(seed + 101)) * r;
        const dotR = 0.8 + seeded(seed + 211) * (width * 0.12);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (useBrush === 'spray') {
    ctx.fillStyle = ink;
    const count = Math.max(10, Math.min(24, Math.round(width * 0.9)));
    const radius = width * 0.95;
    for (let d = 0; d < count; d += 1) {
      const seed = i * 43 + d * 7;
      const angle = seeded(seed) * Math.PI * 2;
      const dist = Math.sqrt(seeded(seed + 53)) * radius;
      const dotR = 0.7 + seeded(seed + 97) * 2.1;
      ctx.globalAlpha = (0.45 + seeded(seed + 131) * 0.5) * strokeAlpha;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (useBrush === 'highlighter') {
    ctx.globalAlpha = 0.3 * strokeAlpha;
  } else if (useBrush === 'marker') {
    ctx.globalAlpha = 0.62 * strokeAlpha;
  } else {
    ctx.globalAlpha = strokeAlpha;
  }

  ctx.beginPath();
  if (i === 0) {
    ctx.fillStyle = ink;
    ctx.arc(x, y, width / 2, 0, 2 * Math.PI);
    ctx.fill();
  } else {
    ctx.lineCap = useBrush === 'highlighter' ? 'butt' : 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = useBrush === 'highlighter' ? width * 1.9 : (useBrush === 'marker' ? width * 1.25 : width);
    ctx.strokeStyle = ink;
    ctx.moveTo(points[i - 3], points[i - 2]);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.restore();
}

// A thin pen line, or a thin scratch on the foil, stays visible when colour goes over it.
// The mark is stored on the stroke, so drawings saved before this look the same as ever.
export const LINE_MAX_SIZE = 20;
const FOIL_EDGE = 5;

export function isLineStroke(mode, { brush = 'pen', size, erase }) {
  return !erase && size <= LINE_MAX_SIZE && (mode === 'scratch' || brush === 'pen');
}

const layerSets = new WeakMap();

function layersOf(canvas) {
  let set = layerSets.get(canvas);
  if (!set || set.w !== canvas.width || set.h !== canvas.height) {
    set = { w: canvas.width, h: canvas.height };
    layerSets.set(canvas, set);
  }
  return set;
}

function layer(set, name) {
  if (!set[name]) {
    const made = document.createElement('canvas');
    made.width = set.w;
    made.height = set.h;
    set[name] = softContext(made);
  }
  return set[name];
}

// Runs fn on the part of the board this point can touch, in whole pixels.
function within(ctx, [x, y, w, h], fn) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  fn(ctx);
  ctx.restore();
}

function touchedArea({ points }, i) {
  const from = i > 0 ? i - 3 : i;
  const pad = points[i + 2] * 1.5 + FOIL_EDGE + 4;
  const x = Math.floor(Math.min(points[i], points[from]) - pad);
  const y = Math.floor(Math.min(points[i + 1], points[from + 1]) - pad);
  return [x, y,
    Math.ceil(Math.max(points[i], points[from]) + pad) - x,
    Math.ceil(Math.max(points[i + 1], points[from + 1]) + pad) - y];
}

function segment(ctx, { points }, i, operation, extra = 0) {
  const [x, y, width] = [points[i], points[i + 1], points[i + 2] + extra];
  ctx.save();
  ctx.globalCompositeOperation = operation;
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.beginPath();
  if (i === 0) {
    ctx.arc(x, y, width / 2, 0, 2 * Math.PI);
    ctx.fill();
  } else {
    ctx.moveTo(points[i - 3], points[i - 2]);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.restore();
}

function scratchPoint(canvas, stroke, i) {
  const ctx = softContext(canvas);
  const set = layersOf(canvas);
  const area = touchedArea(stroke, i);
  if (stroke.erase) {
    drawPoint(ctx, 'scratch', stroke, i);
    if (set.edge) {
      segment(set.edge, stroke, i, 'destination-out');
      segment(set.line, stroke, i, 'destination-out');
    }
    return;
  }
  if (stroke.line) {
    drawPoint(ctx, 'scratch', stroke, i);
    const line = layer(set, 'line');
    segment(line, stroke, i, 'source-over');
    within(layer(set, 'edge'), area, (edge) => {
      segment(edge, stroke, i, 'source-over', FOIL_EDGE * 2);
      edge.globalCompositeOperation = 'destination-out';
      edge.drawImage(line.canvas, 0, 0);
    });
    return;
  }
  if (!set.edge) {
    drawPoint(ctx, 'scratch', stroke, i);
    return;
  }
  // A wide scratch leaves the thin rim of foil around earlier lines.
  const cut = layer(set, 'cut');
  within(cut, area, () => {
    cut.clearRect(...area);
    drawPoint(cut, 'draw', { ...stroke, brush: 'pen' }, i);
    cut.globalCompositeOperation = 'destination-out';
    cut.drawImage(set.edge.canvas, 0, 0);
  });
  within(ctx, area, () => {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(cut.canvas, 0, 0);
  });
}

// Paint goes on its own layer below the pen lines; the eraser reaches both.
export function paintPoint(canvas, mode, stroke, i) {
  if (mode === 'scratch') {
    scratchPoint(canvas, stroke, i);
    return;
  }
  const set = layersOf(canvas);
  const paint = layer(set, 'paint');
  const line = layer(set, 'line');
  if (stroke.erase || !stroke.line) drawPoint(paint, mode, stroke, i);
  if (stroke.erase || stroke.line) drawPoint(line, mode, stroke, i);
  const area = touchedArea(stroke, i);
  within(softContext(canvas), area, (ctx) => {
    ctx.clearRect(...area);
    ctx.drawImage(paint.canvas, 0, 0);
    ctx.drawImage(line.canvas, 0, 0);
  });
}

// Call after anything other than a brush changes the board, so painting carries on from it.
export function adoptBoard(canvas, mode) {
  if (!canvas || mode === 'scratch') return;
  const set = layersOf(canvas);
  layer(set, 'line').clearRect(0, 0, set.w, set.h);
  const paint = layer(set, 'paint');
  paint.clearRect(0, 0, set.w, set.h);
  paint.drawImage(canvas, 0, 0);
}

export function replayDrawing(canvas, mode, strokes) {
  if (!canvas) return;
  layerSets.delete(canvas);
  const ctx = softContext(canvas);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (mode === 'scratch') {
    ctx.fillStyle = '#0f1021';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.points.length; i += 3) paintPoint(canvas, mode, stroke, i);
  }
}
