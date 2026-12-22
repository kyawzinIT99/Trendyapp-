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

export function replayDrawing(canvas, mode, strokes) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (mode === 'scratch') {
    ctx.fillStyle = '#0f1021';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.points.length; i += 3) drawPoint(ctx, mode, stroke, i);
  }
}
