// The person's own corrections on an ID photo. Nothing here changes the photo itself: strokes are kept as a list, so every step can be undone.
import { softEdge } from './idPhoto.js';

export const NO_EDIT = { strokes: [], skin: [], hair: [], length: 'auto', texture: 'auto' };
export const NO_WEAR = { scale: 1, dy: 0, dx: 0, turn: 0, neck: 1, rise: 0, wide: 1, shade: 1 };
export const LENGTHS = ['auto', 'short', 'medium', 'long', 'bald'];
// Curls have a wider border of single hairs than straight hair.
export const TEXTURES = { auto: 1, straight: 0.8, wavy: 1.3, curly: 1.7, coily: 2 };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** source = { data (RGBA with the first cut-out), w, h, high }. Returns the cut-out person with clean soft edges. */
export function cutOut({ data, w, h, high, held }, loose = 1) {
  const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), rim = g.createImageData(w, h);
  im.data.set(data);
  if (softEdge(im.data, w, h, high, rim.data, loose, held)) { c.rim = canvas(w, h); c.rim.getContext('2d').putImageData(rim, 0, 0); }
  g.putImageData(im, 0, 0);
  return c;
}

/** Points along a stroke, close enough together for a smooth line. */
export function along(points, r) {
  const step = Math.max(0.75, r * 0.22), out = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    const [x, y] = points[i - 1], [u, v] = points[i], n = Math.ceil(Math.hypot(u - x, v - y) / step);
    for (let q = 1; q <= n; q += 1) out.push([x + (u - x) * q / n, y + (v - y) * q / n]);
  }
  return out;
}
/** Draws one stroke. soft = 0 (hard edge) to 1. */
export function paint(g, { points, r, soft }, k = 1, colour = '0,0,0') {
  const R = Math.max(0.75, r * k), b = canvas(Math.ceil(R * 2) + 2, Math.ceil(R * 2) + 2), q = b.getContext('2d'), m = b.width / 2, fill = q.createRadialGradient(m, m, Math.max(0, R * (1 - soft) - 1), m, m, R);
  fill.addColorStop(0, `rgba(${colour},1)`); fill.addColorStop(1, `rgba(${colour},0)`); q.fillStyle = fill; q.fillRect(0, 0, b.width, b.height);
  for (const [x, y] of along(points.map((p) => [p[0] * k, p[1] * k]), R)) g.drawImage(b, x - m, y - m);
}

/** The face from the brows to the chin, a little inside its border, in pixels of the photo. A finger that slips with the Remove brush cannot erase it. */
export function faceShape(face) {
  if (!face?.jaw || face.jaw.length < 3) return null;
  const { jaw, eyeY, mouthY } = face, a = jaw[0], b = jaw[jaw.length - 1], top = eyeY - (mouthY - eyeY) * 0.45, ring = [...jaw, [b[0], Math.min(top, b[1])], [a[0], Math.min(top, a[1])]];
  const cx = (a[0] + b[0]) / 2, cy = (top + Math.max(...jaw.map((p) => p[1]))) / 2;
  return ring.map(([x, y]) => [cx + (x - cx) * 0.95, cy + (y - cy) * 0.96]);
}

/** Puts the strokes (in pixels of the photo) on the cut-out. Returns { cut, keep }: keep = what must stay also where an outfit begins. */
export function withStrokes(base, photo, strokes, face = null) {
  if (!strokes.length) return { cut: base, keep: null };
  const w = base.width, h = base.height, k = w / photo.width, keep = canvas(w, h), gone = canvas(w, h), K = keep.getContext('2d'), G = gone.getContext('2d');
  for (const s of strokes) {
    for (const [g, tool] of [[K, 'keep'], [G, 'remove']]) { g.globalCompositeOperation = s.tool === tool ? 'source-over' : 'destination-out'; paint(g, s, k); }
  }
  const ring = faceShape(face); if (ring) { G.globalCompositeOperation = 'destination-out'; G.beginPath(); ring.forEach(([x, y]) => G.lineTo(x * k, y * k)); G.closePath(); G.fill(); }
  const cut = canvas(w, h), c = cut.getContext('2d'), more = canvas(w, h), m = more.getContext('2d');
  c.drawImage(base, 0, 0); c.globalCompositeOperation = 'destination-out'; c.drawImage(gone, 0, 0); c.globalCompositeOperation = 'source-over';
  m.imageSmoothingQuality = 'high'; m.drawImage(photo, 0, 0, w, h); m.globalCompositeOperation = 'destination-in'; m.drawImage(keep, 0, 0); c.drawImage(more, 0, 0);
  if (base.rim) { cut.rim = canvas(w, h); const r = cut.rim.getContext('2d'); r.drawImage(base.rim, 0, 0); r.globalCompositeOperation = 'destination-out'; r.drawImage(keep, 0, 0); }
  return { cut, keep };
}

/** The colour under a finger: the middle of a small patch, so one odd pixel does not count. */
export function colourAt(photo, x, y) {
  const r = Math.max(2, Math.round(photo.width / 400)), n = r * 2 + 1, c = canvas(n, n), g = c.getContext('2d', { willReadFrequently: true });
  if (x < 0 || y < 0 || x >= photo.width || y >= photo.height) return null;
  g.drawImage(photo, Math.round(x) - r, Math.round(y) - r, n, n, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data, list = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) list.push([d[i], d[i + 1], d[i + 2]]);
  return list.length ? [0, 1, 2].map((z) => list.map((v) => v[z]).sort((a, b) => a - b)[list.length >> 1]) : null;
}

/** Steps back and forward. past and next hold whole states; they share what did not change. */
export const steps = {
  start: (now) => ({ past: [], now, next: [] }),
  add: (s, now) => ({ past: [...s.past.slice(-59), s.now], now, next: [] }),
  // While a slider moves, only the last value counts as a step.
  swap: (s, now) => ({ ...s, now, next: [] }),
  undo: (s) => (s.past.length ? { past: s.past.slice(0, -1), now: s.past.at(-1), next: [s.now, ...s.next] } : s),
  redo: (s) => (s.next.length ? { past: [...s.past, s.now], now: s.next[0], next: s.next.slice(1) } : s),
};
