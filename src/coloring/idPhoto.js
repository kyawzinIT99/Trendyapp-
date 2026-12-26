// Visa, passport and job photos in exact print sizes. Everything runs on the device; nothing is uploaded.
import { OUTFIT_BOX } from './idOutfits.js';

// head = where the top of the head and the chin belong, in mm from the top of the photo.
export const ID_SIZES = {
  '35x45': { w: 35, h: 45, head: [4.5, 36.5], label: '35 × 45 mm' },
  '2x2in': { w: 50.8, h: 50.8, head: [6.5, 37.5], label: '2 × 2 in' },
  '40x60': { w: 40, h: 60, head: [8, 43], label: '4 × 6 cm' },
  '30x40': { w: 30, h: 40, head: [4, 32], label: '3 × 4 cm' },
  '25x30': { w: 25, h: 30, head: [3, 24], label: '2.5 × 3 cm' },
};
export const ID_PAPERS = {
  photo: { w: 101.6, h: 152.4, label: '4 × 6 in' },
  a4: { w: 210, h: 297, label: 'A4' },
  letter: { w: 215.9, h: 279.4, label: 'US Letter' },
};
export const ID_WALLS = ['#ffffff', '#cfe2f5', '#e6e9ec'];
export const FRAME = 450;
const JOB_HEAD = [38, 286]; // as in photo shops: the head is a little more than half of the height, the shoulders reach both sides

export const frameWidth = (size) => FRAME * ID_SIZES[size].w / ID_SIZES[size].h;
/** Top of the head and chin inside the 450-unit frame. Job photos leave room for the outfit. */
export const headGuide = (size, kind) => (kind === 'job' ? JOB_HEAD : ID_SIZES[size].head.map((mm) => mm * FRAME / ID_SIZES[size].h));

/** One box per photo, in mm, true size, never stretched. The paper turns when more photos fit. */
export function idSheet(size, paper, copies = 0) {
  const { w, h } = ID_SIZES[size], sheet = ID_PAPERS[paper], gap = 2, edge = 3;
  const plan = (pw, ph) => {
    const cols = Math.floor((pw - edge * 2 + gap) / (w + gap)), rows = Math.floor((ph - edge * 2 + gap) / (h + gap));
    return { w: pw, h: ph, cols, rows, total: cols * rows };
  };
  const [up, side] = [plan(sheet.w, sheet.h), plan(sheet.h, sheet.w)];
  const best = side.total > up.total ? side : up;
  const n = copies ? Math.min(copies, best.total) : best.total;
  const cols = Math.min(best.cols, n), rows = Math.ceil(n / cols);
  const x0 = (best.w - cols * w - (cols - 1) * gap) / 2, y0 = (best.h - rows * h - (rows - 1) * gap) / 2;
  return { w: best.w, h: best.h, cols, rows, boxes: Array.from({ length: n }, (_, i) => ({ x: x0 + (i % cols) * (w + gap), y: y0 + Math.floor(i / cols) * (h + gap), w, h, row: Math.floor(i / cols) })) };
}

/** Finds the head in a cut-out mask (0-255, one value per pixel). Null when no person is there. */
const CHIN = 266, SHOULDER = 38; // frame units: the chin the outfits are made for, and how far below it the shoulders start with an ordinary neck
export function findHead(mask, mw, mh) {
  const rows = [];
  let last = null;
  for (let y = 0; y < mh; y += 1) {
    let best = null, start = -1;
    for (let x = 0; x <= mw; x += 1) {
      const on = x < mw && mask[y * mw + x] > 128;
      if (on && start < 0) start = x;
      if (!on && start >= 0) {
        const run = { a: start, b: x, w: x - start };
        const joins = !last || (run.a < last.b && run.b > last.a);
        if (joins && (!best || run.w > best.w)) best = run;
        start = -1;
      }
    }
    if (best && best.w >= mw * 0.02) last = best; else best = null;
    rows.push(best);
  }
  // The person is the longest unbroken stretch of rows.
  let top = -1, len = 0;
  for (let y = 0, s = -1; y <= mh; y += 1) {
    if (y < mh && rows[y]) { if (s < 0) s = y; } else if (s >= 0) { if (y - s > len) { len = y - s; top = s; } s = -1; }
  }
  if (top < 0 || len < mh * 0.2) return null;
  let eye = top + 1;
  while (eye < top + len - 1 && eye - top < rows[eye].w * 0.62) eye += 1;
  const head = rows[eye].w, end = Math.min(top + len, Math.round(top + head * 2));
  if (head < mw * 0.05 || eye >= top + len - 2) return null;
  let neck = null;
  for (let y = Math.round(top + head); y < end; y += 1) if (!neck || rows[y].w < neck.w) neck = { y, w: rows[y].w };
  const clear = neck && neck.w < head * 0.82;
  let chin = Math.round(top + head * 1.34);
  if (clear) {
    // Where the jaw becomes as narrow as the neck, an oval head still has a little way to go to the chin.
    let y = Math.round(top + head * 0.8);
    while (y < neck.y && rows[y].w > neck.w * 1.15) y += 1;
    const tall = 2 * (y - top) / (1 + Math.sqrt(Math.max(0, 1 - (neck.w * 1.15 / head) ** 2)));
    chin = Math.round(top + Math.max(head * 1.2, Math.min(head * 1.42, tall)));
  }
  // Where the shoulders start and where the neck stands, so an outfit can follow the body. Long hair can hide both.
  let shoulder = null, neckX = null;
  if (clear && neck.w < head * 0.7) {
    neckX = (rows[neck.y].a + rows[neck.y].b) / 2;
    for (let y = neck.y; y < Math.min(top + len, Math.round(top + head * 2.4)); y += 1) if (rows[y].w > neck.w * 1.6) { shoulder = y; break; }
  }
  return { top, chin, cx: (rows[eye].a + rows[eye].b) / 2, head, neck: clear ? neck.w : head * 0.6, neckX, shoulder };
}

// Average over a (2r + 1) square, in one pass each way.
function boxMean(src, w, h, r) {
  const mid = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) { let sum = 0; const o = y * w; for (let x = -r; x < w; x += 1) { if (x + r < w) sum += src[o + x + r]; if (x - r - 1 >= 0) sum -= src[o + x - r - 1]; if (x >= 0) mid[o + x] = sum / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1); } }
  for (let x = 0; x < w; x += 1) { let sum = 0; for (let y = -r; y < h; y += 1) { if (y + r < h) sum += mid[(y + r) * w + x]; if (y - r - 1 >= 0) sum -= mid[(y - r - 1) * w + x]; if (y >= 0) out[y * w + x] = sum / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1); } }
  return out;
}
/** Smooths a rough cut-out so its edge follows the hair and shoulders in the photo (a guided filter). Returns 0-255. */
export function refineMask(rgba, alpha, w, h) {
  const n = w * h, r = Math.max(4, Math.round(Math.max(w, h) / 110)), I = new Float32Array(n), P = new Float32Array(n);
  for (let i = 0; i < n; i += 1) { I[i] = (rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11) / 255; P[i] = alpha[i] / 255; }
  const base = boxMean(P, w, h, Math.round(r / 2)), mi = boxMean(I, w, h, r), mp = boxMean(P, w, h, r);
  const ii = boxMean(I.map((v) => v * v), w, h, r), ip = boxMean(I.map((v, i) => v * P[i]), w, h, r);
  const a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i += 1) { a[i] = (ip[i] - mi[i] * mp[i]) / (ii[i] - mi[i] * mi[i] + 0.0012); b[i] = mp[i] - a[i] * mi[i]; }
  const ma = boxMean(a, w, h, r), mb = boxMean(b, w, h, r), out = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i += 1) {
    // Trust the detail only near the edge; a little is shaved off so no old background shows.
    const v = base[i] < 0.03 ? 0 : base[i] > 0.985 ? 1 : ma[i] * I[i] + mb[i];
    const s = Math.max(0, Math.min(1, (v - 0.34) / 0.5));
    out[i] = 255 * s * s * (3 - 2 * s);
  }
  return out;
}

const between = (v, a, b) => Math.max(a, Math.min(b, v));
/** Lays a finer mask of a square part over the mask of the whole photo, with a soft border. */
export function joinMasks(whole, w, h, part, size, x0, y0, side) {
  const out = Uint8Array.from(whole);
  for (let y = Math.max(0, y0); y < Math.min(h, y0 + side); y += 1) for (let x = Math.max(0, x0); x < Math.min(w, x0 + side); x += 1) {
    const u = between((x - x0 + 0.5) * size / side - 0.5, 0, size - 1.001), v = between((y - y0 + 0.5) * size / side - 0.5, 0, size - 1.001), a = Math.floor(u), b = Math.floor(v), fx = u - a, fy = v - b, o = b * size + a;
    const p = (part[o] * (1 - fx) + part[o + 1] * fx) * (1 - fy) + (part[o + size] * (1 - fx) + part[o + size + 1] * fx) * fy;
    // Where the photo itself ends no soft border is needed.
    const rim = Math.min(x0 <= 0 ? side : x - x0, x0 + side >= w ? side : x0 + side - x, y0 <= 0 ? side : y - y0, y0 + side >= h ? side : y0 + side - y), mix = between(rim / (side * 0.12), 0, 1), i = y * w + x;
    out[i] = whole[i] * (1 - mix) + 255 * between((p / 255 - 0.38) / 0.3, 0, 1) * mix;
  }
  return out;
}
/** Finishes a rough cut-out (one value of 0-255 per pixel) with real points of the face: the face is always whole and the ears come back.
 * A pixel beside the cheek is ear when it looks more like the skin next to it than like the wall further out. */
export function mendFace(rgba, alpha, w, h, points) {
  const { jaw, brow, eyes, mouthY } = points, out = Uint8Array.from(alpha), last = jaw.length - 1, wide = Math.hypot(jaw[last][0] - jaw[0][0], jaw[last][1] - jaw[0][1]);
  const eye = (eyes[0][1] + eyes[1][1]) / 2, value = (x, y) => { const i = (Math.round(y) * w + Math.round(x)) * 4; return [rgba[i], rgba[i + 1], rgba[i + 2]]; };
  const middle = (list) => (list.length < 6 ? null : [0, 1, 2].map((n) => list.map((c) => c[n]).sort((a, b) => a - b)[list.length >> 1]));
  // Inside the jaw and up to the brow is always the person.
  const ring = [...jaw, [jaw[last][0] - wide * 0.06, brow[1] + (eye - brow[1]) * 0.5], [jaw[0][0] + wide * 0.06, brow[1] + (eye - brow[1]) * 0.5]];
  for (let y = Math.max(0, Math.floor(Math.min(...ring.map((p) => p[1])))); y <= Math.min(h - 1, Math.max(...ring.map((p) => p[1]))); y += 1) {
    const cuts = [];
    ring.forEach((a, i) => { const q = ring[(i + 1) % ring.length]; if ((a[1] > y) !== (q[1] > y)) cuts.push(a[0] + (q[0] - a[0]) * (y - a[1]) / (q[1] - a[1])); });
    cuts.sort((p, q) => p - q);
    for (let n = 0; n + 1 < cuts.length; n += 2) for (let x = Math.max(0, Math.ceil(cuts[n])); x <= Math.min(w - 1, cuts[n + 1]); x += 1) out[y * w + x] = 255;
  }
  const top = eye - wide * 0.07, end = eye + (mouthY - eye) * 0.86, mid = (top + end) / 2, tall = (end - top) / 2;
  for (const [corner, d] of [[jaw[0], -1], [jaw[last], 1]]) {
    // Wall colours come from three heights, as light changes along a wall.
    const walls = [top, mid, end].map((y0) => { const list = []; for (let y = y0 - tall * 0.4; y <= y0 + tall * 0.4; y += 2) for (let r = 0.24; r < 0.42; r += 0.02) { const x = Math.round(corner[0] + d * wide * r), yy = Math.round(y); if (x >= 0 && x < w && yy >= 0 && yy < h && alpha[yy * w + x] < 40) list.push(value(x, yy)); } return middle(list); });
    const skins = [0.03, 0.08].map((r) => { const list = []; for (let y = top + tall * 0.6; y <= end; y += 2) { const x = corner[0] - d * wide * r; if (x >= 0 && x < w && y >= 0 && y < h) list.push(value(x, y)); } return middle(list); }).filter(Boolean);
    if (!skins.length || !walls.some(Boolean)) continue;
    // Beside the ear the same skin can be brighter or darker, so its colour counts more than its light.
    const gap = (c, q) => { const l = (c[0] + c[1] + c[2] - q[0] - q[1] - q[2]) / 3; return Math.hypot(l * 0.55, (c[0] - c[1]) - (q[0] - q[1]), (c[1] - c[2]) - (q[1] - q[2])); };
    if (Math.min(...walls.filter(Boolean).flatMap((q) => skins.map((k) => gap(q, k)))) < 9) continue; // wall and skin look the same
    for (let y = Math.max(0, Math.ceil(top)); y <= Math.min(h - 1, end); y += 1) {
      const v = (y - mid) / tall, reach = wide * 0.15 * Math.sqrt(Math.max(0, 1 - v * v)) * (v > 0 ? 1 - v * 0.35 : 1), wall = walls[y < mid - tall / 3 ? 0 : y > mid + tall / 3 ? 2 : 1] || walls.find(Boolean);
      for (let s = -wide * 0.03; s <= reach; s += 1) {
        const x = Math.round(corner[0] + d * s); if (x < 0 || x >= w) break;
        const c = value(x, y), a = gap(c, wall), q = Math.min(...skins.map((k) => gap(c, k))), p = a / (a + q + 0.01), i = y * w + x;
        out[i] = Math.max(out[i], 255 * between((p - 0.5) / 0.16, 0, 1));
      }
    }
  }
  return out;
}

/** Makes the guess of findHead exact with real points on the face. rows = width of the person at a height, in the same pixels. */
export function measureFace(rough, points, widthAt) {
  if (!points) return rough;
  const { jaw, chin, brow, mouthY, eyes } = points, a = jaw[0], b = jaw[jaw.length - 1], wide = Math.hypot(b[0] - a[0], b[1] - a[1]), tall = Math.hypot(chin[0] - brow[0], chin[1] - brow[1]);
  const end = Math.max(...jaw.map((p) => p[1])) + tall * 0.02, top = rough ? between(rough.top, end - tall * 1.74, end - tall * 1.25) : end - tall * 1.36;
  // The neck is seen when the body is narrow just below the chin. Otherwise it is worked out from the face.
  let slim = Infinity;
  if (widthAt) for (let y = end; y < end + tall * 0.45; y += Math.max(1, tall / 80)) { const w = widthAt(y); if (w > wide * 0.5) slim = Math.min(slim, w); }
  const seen = slim < wide * 0.98, neck = seen ? Math.min(slim, wide * 0.9) : wide * 0.82;
  // The shoulders: the first height below the mouth where the body is clearly wider than a neck. Hair at the mouth hides that.
  let shoulder = null;
  if (widthAt && widthAt(mouthY) < neck * 1.55) for (let y = mouthY; y < end + tall * 0.9; y += Math.max(1, tall / 120)) if (widthAt(y) > neck * 1.6) { shoulder = y; break; }
  return { top, chin: end, cx: (a[0] + b[0]) / 2, head: rough?.head || wide * 1.12, wide, neck, neckX: seen && rough?.neckX != null && Math.abs(rough.neckX - chin[0]) < wide * 0.2 ? rough.neckX : (a[0] + b[0] + chin[0] * 2) / 4, shoulder, jaw, mouthY, eyeY: (eyes[0][1] + eyes[1][1]) / 2 };
}
/** Takes the colour of the old wall out of the thin edge around a person. d = the cut person, whole = the full photo. Pixels inside the person, and edge pixels without any wall in them, stay as they are. size = the height of a finished photo in these pixels, rim (if given) receives only the changed pixels. */
export function cleanEdge(d, whole, w, h, size = h, rim = null) {
  const n = w * h, A = new Float32Array(n), thin = Math.max(2, Math.round(size * 0.005)), far = Math.max(5, Math.round(size * 0.016));
  for (let i = 0; i < n; i += 1) A[i] = d[i * 4 + 3] / 255;
  const deep = boxMean(A, w, h, thin), list = [];
  for (let i = 0; i < n; i += 1) if (d[i * 4 + 3] > 0 && deep[i] < 0.96) list.push(i);
  if (!list.length) return 0;
  // The colour of the person just inside the edge, and of the wall just outside it.
  const near = (keep) => { const K = Float32Array.from({ length: n }, (_, i) => (keep(i) ? 1 : 0)), k = boxMean(K, w, h, far); return { k, c: [0, 1, 2].map((c) => boxMean(K.map((v, i) => v * whole[i * 4 + c]), w, h, far)) }; };
  const own = near((i) => deep[i] > 0.985), wall = near((i) => deep[i] < 0.01);
  let changed = 0;
  for (const i of list) {
    if (own.k[i] < 0.004 || wall.k[i] < 0.004) continue;
    const P = own.c.map((c) => c[i] / own.k[i]), Q = wall.c.map((c) => c[i] / wall.k[i]), v = P.map((x, c) => x - Q[c]), gap = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
    if (gap < 900) continue; // wall and person look the same: nothing to see
    const f = ((d[i * 4] - Q[0]) * v[0] + (d[i * 4 + 1] - Q[1]) * v[1] + (d[i * 4 + 2] - Q[2]) * v[2]) / gap;
    if (f > 0.9 || f < -0.35) continue;
    // Only a mix of the two: something else at the edge, such as a grey hair or an earring, is left alone.
    const off = Math.hypot(...v.map((x, c) => d[i * 4 + c] - Q[c] - x * f)), sure = between((40 - off) / 20, 0, 1), part = Math.max(0, f);
    const much = between((0.96 - deep[i]) / 0.12, 0, 1) * sure; if (!much) continue;
    // What is mostly wall becomes see-through; what is mostly person gets the colour of the person.
    d[i * 4 + 3] *= 1 - much * (1 - between((part - 0.08) / 0.6, 0, 1));
    for (let c = 0; c < 3; c += 1) { d[i * 4 + c] += (P[c] - d[i * 4 + c]) * (0.9 - part) / (1 - part) * much; if (rim) rim[i * 4 + c] = d[i * 4 + c]; }
    if (rim) rim[i * 4 + 3] = 255;
    changed += 1;
  }
  return changed;
}
/** A phone held too close makes the cheeks wide and hides the ears behind them. True when nearly nothing is seen beside the cheeks. */
export function tooClose(points, wide, widthAt) {
  const eye = (points.eyes[0][1] + points.eyes[1][1]) / 2, at = (v) => widthAt(eye + (points.mouthY - eye) * v);
  return (at(0.35) + at(0.5)) / 2 < wide * 1.075;
}
/** Fits an outfit to the body in the photo: neck width, neck length (dy: short is up, long is down) and a small lean to one side. It follows when the photo is moved or made bigger. */
export function autoWear(face, place, size = '35x45') {
  const chin = face.chin * place.s + place.y, middle = face.cx * place.s + place.x, z = face.neck * place.s / 80;
  const big = (face.chin - face.top) * place.s / 214; // a bigger head has its shoulders further down
  return {
    scale: between(z, 0.75, 1.6),
    dy: chin - CHIN + (face.shoulder == null ? 0 : between(face.shoulder * place.s + place.y - chin - SHOULDER * big, -14 * big, 36 * big)),
    dx: middle - frameWidth(size) / 2 + (face.neckX == null ? 0 : between((face.neckX - face.cx) * place.s, -14, 14)),
  };
}
/** A veil follows the face itself: its width and its chin. */
export function autoVeil(face, place, size = '35x45') {
  const scale = between((face.wide || face.head * 0.86) * place.s / 134, 0.8, 1.6);
  return { scale, dy: face.chin * place.s + place.y + 2 - 170 - 99 * scale, dx: face.cx * place.s + place.x - frameWidth(size) / 2 };
}
/** Softly lifts a dark photo. The same curve for every pixel, so nobody's face is reshaped or repainted. */
export const lightCurve = (amount) => Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * (v / 255) ** (1 - 0.4 * between(amount, 0, 1)));

/** Makes the light on a face even and natural: takes away the yellow of a lamp, lifts a dim face a little and calms shine.
 * It only follows broad light, never single marks, and the lift has a limit, so the person keeps their own skin tone. face = { cx, chin, top, wide, eyeY, mouthY } in pixels of d. */
export function evenLight(d, W, H, face) {
  const { cx, chin, top, wide, eyeY, mouthY } = face, list = [], lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
  for (let y = eyeY + (mouthY - eyeY) * 0.25; y < mouthY - (mouthY - eyeY) * 0.2; y += Math.max(1, wide / 60)) for (let x = -0.36; x <= 0.36; x += 0.02) { const px = Math.round(cx + x * wide), i = (Math.round(y) * W + px) * 4; if (px >= 0 && px < W && y >= 0 && y < H && d[i + 3] > 240) list.push([d[i], d[i + 1], d[i + 2]]); }
  if (list.length < 30) return false;
  const mid = [0, 1, 2].map((n) => list.map((c) => c[n]).sort((a, b) => a - b)[list.length >> 1]), tint = (r, g, b) => { const n = r + g + b + 1; return [r / n, g / n]; }, mt = tint(...mid), ml = lum(...mid);
  // The broad colour of the light on the skin, place by place.
  const n = W * H, w = new Float32Array(n), ch = [0, 1, 2].map(() => new Float32Array(n)), y1 = Math.min(H, Math.ceil(chin + wide * 0.3)), y0 = Math.max(0, Math.floor(top));
  for (let y = y0; y < y1; y += 1) for (let x = Math.max(0, Math.floor(cx - wide * 0.8)); x < Math.min(W, cx + wide * 0.8); x += 1) {
    const i = y * W + x, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; if (d[i * 4 + 3] < 200 || (y > chin && Math.abs(x - cx) > wide * 0.36)) continue;
    const t = tint(r, g, b), far2 = ((t[0] - mt[0]) ** 2 + (t[1] - mt[1]) ** 2) / 0.0064, v = Math.exp(-far2) * between((lum(r, g, b) / ml - 0.35) / 0.3, 0, 1);
    w[i] = v; ch[0][i] = r * v; ch[1][i] = g * v; ch[2][i] = b * v;
  }
  const span = Math.max(2, Math.round(wide * 0.13)), blur = (a) => boxMean(boxMean(a, W, H, span), W, H, span), ws = blur(w), cs = ch.map(blur);
  // Skin in ordinary light: red is up to 1.42 times green, green up to 1.26 times blue. Only what lies over that comes from a lamp.
  const lift = between((150 / ml) ** 0.45, 1, 1.28), fix = (r, g, b) => {
    const rg = r / Math.max(1, g), gb = g / Math.max(1, b), a = rg > 1.42 ? (1.42 / rg) ** 0.65 : 1, c = gb > 1.26 ? (gb / 1.26) ** 0.65 : 1;
    const back = lum(r, g, b) / Math.max(1, lum(r * a, g, b * c)); return [a * back, back, c * back];
  };
  const all = fix(...mid).map((v) => (1 + (v - 1) * 0.5) * lift); // hair and clothes get half of the colour change
  for (let i = 0; i < n; i += 1) {
    const o = i * 4; if (!d[o + 3]) continue;
    const m = between(ws[i] / 0.22, 0, 1); let gain = all;
    if (m > 0) {
      const r = cs[0][i] / ws[i], g = cs[1][i] / ws[i], b = cs[2][i] / ws[i], here = lum(r, g, b), even = between((ml / here) ** 0.38, 0.8, 1.25) * lift, f = fix(r, g, b);
      gain = all.map((v, q) => v * (1 - m) + f[q] * even * m);
      const now = lum(d[o], d[o + 1], d[o + 2]), over = now / (here * 1.18); if (over > 1) { const calm = 1 - (1 - over ** -0.4) * m; gain = gain.map((v) => v * calm); }
    }
    // Grey and white points at the rim (hair, old wall) carry no lamp colour that shows, so they must not turn blue.
    const warm = between((d[o] - d[o + 2]) / (d[o] + 1) / 0.3, 0, 1), flat = (gain[0] * 0.3 + gain[1] * 0.59 + gain[2] * 0.11);
    if (warm < 1) gain = gain.map((v) => v * warm + flat * (1 - warm));
    // Bright parts bend softly, so nothing turns into flat white.
    for (let q = 0; q < 3; q += 1) { const v = d[o + q] * gain[q]; d[o + q] = v > 215 && gain[q] > 1 ? Math.max(d[o + q], 215 + 40 * (1 - Math.exp(-(v - 215) / 40))) : v; }
  }
  return true;
}

/** How much more light a face needs, 0 to 0.45, from its middle brightness (0-255). A bright face needs none. */
export const lightFor = (middle) => between((112 - middle) / 100, 0, 0.45);

/** Puts the head on the guide. place = photo pixel * s + (x, y) in frame units. */
export function autoPlace(face, size, kind) {
  const [crown, chin] = headGuide(size, kind);
  const s = (chin - crown) / Math.max(1, face.chin - face.top);
  return { s, x: frameWidth(size) / 2 - face.cx * s, y: crown - face.top * s };
}
export const zoomPlace = (place, factor, size, kind) => {
  const [a, b] = headGuide(size, kind), cx = frameWidth(size) / 2, cy = (a + b) / 2;
  return { s: place.s * factor, x: cx - (cx - place.x) * factor, y: cy - (cy - place.y) * factor };
};
export const coversFrame = (place, pw, ph, size) => place.x <= 0.5 && place.y <= 0.5 && place.x + pw * place.s >= frameWidth(size) - 0.5 && place.y + ph * place.s >= FRAME - 0.5;

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };

/** Middle colour of a small patch, so one shiny or dark dot does not count. */
export function patchColor(data, w, h, cx, cy, r) {
  const list = [[], [], []];
  for (let y = Math.max(0, Math.round(cy - r)); y < Math.min(h, cy + r); y += 2) for (let x = Math.max(0, Math.round(cx - r)); x < Math.min(w, cx + r); x += 2) {
    const i = (y * w + x) * 4;
    if (data[i + 3] > 200) for (let k = 0; k < 3; k += 1) list[k].push(data[i + k]);
  }
  return list[0].length < 4 ? null : list.map((l) => l.sort((a, b) => a - b)[l.length >> 1]);
}

/** A veil goes around the face: only what is inside its opening stays of the person, and that is not changed. */
function drawHabit(person, outfit, wear, cx, k) {
  const { box, hole } = outfit.fit, z = wear.scale, p = person.getContext('2d');
  const X = (x, m = 1) => (cx + (wear.dx || 0) + (x - 175) * z * m) * k, Y = (y, m = 1) => (170 + wear.dy + (y - 170) * z * m) * k;
  const opening = () => { p.beginPath(); [...hole, ...hole.map(([x, y]) => [350 - x, y]).reverse()].forEach(([x, y], n) => p[n ? 'lineTo' : 'moveTo'](X(x, 1.07), Y(y, 1.05))); p.closePath(); };
  p.save(); p.globalCompositeOperation = 'destination-in'; opening(); p.fill(); p.restore();
  // Beside a narrow face the inside of the veil shows, in shade.
  p.save(); p.globalCompositeOperation = 'destination-over'; p.fillStyle = '#77787b'; opening(); p.fill(); p.restore();
  const w = box.w * z * k, h = w * outfit.height / outfit.width, x0 = X(box.x), y0 = Y(box.y);
  p.drawImage(outfit, x0, y0, w, h);
  if (y0 + h < person.height) p.drawImage(outfit, 0, outfit.height - 8, outfit.width, 6, x0, y0 + h - 2, w, person.height - y0 - h + 4);
}

/** Draws one finished photo. A visa photo is only placed and trimmed: its pixels are never changed. */
export function drawIdPhoto(canvas, { photo, cut, face = null, place, size, kind, wall = '#ffffff', outfit = null, wear = { scale: 1, dy: 0, dx: 0 }, light = 0, natural = false, clear = false, height = 1063 }) {
  const k = height / FRAME, fw = frameWidth(size), W = Math.round(fw * k), H = Math.round(height), cx = fw / 2;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = kind === 'job' ? wall : '#ffffff'; ctx.fillRect(0, 0, W, H);
  const put = (c, img) => c.drawImage(img, place.x * k, place.y * k, photo.width * place.s * k, photo.height * place.s * k);
  if (kind !== 'job' || !cut) { put(ctx, photo); return canvas; }

  const person = make(W, H), p = person.getContext('2d', { willReadFrequently: true });
  p.imageSmoothingQuality = 'high';
  put(p, photo);
  p.globalCompositeOperation = 'destination-in'; put(p, cut); p.globalCompositeOperation = 'source-over';
  if (cut.rim) { p.globalCompositeOperation = 'source-atop'; put(p, cut.rim); p.globalCompositeOperation = 'source-over'; }
  if (natural && face?.mouthY) {
    const im = p.getImageData(0, 0, W, H), X = (v) => (v * place.s + place.x) * k, Y = (v) => (v * place.s + place.y) * k;
    if (evenLight(im.data, W, H, { cx: X(face.cx), chin: Y(face.chin), top: Y(face.top), wide: face.wide * place.s * k, eyeY: Y(face.eyeY), mouthY: Y(face.mouthY) })) p.putImageData(im, 0, 0);
  }
  if (clear && face?.mouthY) {
    // A little more crispness for eyes, brows and hair. Small steps only, so nothing is drawn that is not in the photo.
    const im = p.getImageData(0, 0, W, H), d = im.data, L = new Float32Array(W * H); for (let i = 0; i < L.length; i += 1) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    const B = boxMean(L, W, H, Math.max(1, Math.round(face.wide * place.s * k * 0.014)));
    for (let i = 0; i < L.length; i += 1) if (d[i * 4 + 3] > 250) { const v = between((L[i] - B[i]) * 0.5, -12, 9); for (let c = 0; c < 3; c += 1) d[i * 4 + c] += v; }
    p.putImageData(im, 0, 0);
  }
  if (light > 0) {
    const im = p.getImageData(0, 0, W, H), curve = lightCurve(light);
    for (let i = 0; i < im.data.length; i += 4) for (let c = 0; c < 3; c += 1) im.data[i + c] = curve[im.data[i + c]];
    p.putImageData(im, 0, 0);
  }
  if (outfit?.fit?.hole) drawHabit(person, outfit, wear, cx, k);
  else if (outfit) {
    // The outfit's own shoulders go to the shoulders of the person, a little above as cloth has some thickness.
    const bx = cx + (wear.dx || 0), dy = wear.dy + 10 - ((outfit.fit?.shoulder ?? 296) - 290) * wear.scale;
    const im = p.getImageData(0, 0, W, H), d = im.data, [crown, chin] = face ? [face.top * place.s + place.y, face.chin * place.s + place.y] : headGuide(size, kind), headH = chin - crown, mid = face ? face.cx * place.s + place.x : cx, half = headH * 0.37;
    const at = (x, y, r) => patchColor(d, W, H, x * k, y * k, r * k);
    const skin = at(mid, crown + headH * 0.66, 12) || [214, 170, 140];
    const tint = (c) => { const n = c[0] + c[1] + c[2] + 1; return [c[0] / n, c[1] / n]; }, near = (a, b) => Math.hypot(tint(a)[0] - tint(b)[0], tint(a)[1] - tint(b)[1]);
    // A hidden neck shows cloth here, not skin. Then the neck takes the tone of the cheek, in shade.
    const seenNeck = at(bx, chin + 14, 7), neck = seenNeck && near(seenNeck, skin) < 0.07 && (seenNeck[0] - seenNeck[2]) / (seenNeck[0] + 1) > (skin[0] - skin[2]) / (skin[0] + 1) * 0.55 ? seenNeck : skin.map((v) => v * 0.82), throat = 40 * wear.scale;
    // White or grey cloth in warm light has nearly the tint of skin, but far less colour.
    const strong = (c) => (c[0] - c[2]) / (c[0] + 1), pale = Math.min(strong(skin), strong(neck)) * 0.55, fleshy = (c) => strong(c) > pale;
    const hair = at(mid, crown + headH * 0.07, 9) || [40, 32, 30];
    const cloths = [[0, 128], [-70, 100], [70, 100], [-95, 130], [95, 130]].map(([x, y]) => at(mid + x, chin + y, 9)).filter(Boolean).filter((c) => far(c, skin) > 46 && far(c, neck) > 34);
    // Light from a lamp makes one side of the neck another colour than the middle of the face, so every side has its own skin colours.
    const local = [[-0.52, 0.6], [0.52, 0.6], [-0.4, 0.78], [0.4, 0.78], [0, 0.94], [-0.3, 0.9], [0.3, 0.9]].map(([x, y]) => at(mid + x * half, crown + headH * y, 6)).filter((c) => c && near(c, skin) < 0.12 && fleshy(c));
    for (const x of [-0.6, -0.3, 0.3, 0.6]) { const c = at(bx + x * throat, chin + 12, 5); if (c && fleshy(c) && [skin, neck, ...local].some((q) => near(c, q) < 0.05)) local.push(c); }
    const skins = [skin, neck, ...local], dimmest = Math.min(...skins.map((c) => c[0] + c[1] + c[2])) * 0.38;
    // Skin when it looks like one of them, and less like the person's own clothes.
    const isSkin = (c) => { if (!fleshy(c) || c[0] + c[1] + c[2] < dimmest) return false; let a = 1; for (const q of skins) a = Math.min(a, near(c, q)); if (a > 0.055) return false; return !cloths.some((q) => near(c, q) < a && far(c, q) < 60); };
    const collar = 290 + dy - 14 * wear.scale;
    // The person's own clothes go: below the chin only skin at the neck and hair beside it stay.
    // Dark hair on a dark shirt cannot be told apart, so there the hair may only hang close to the head.
    const alike = cloths.some((q) => far(hair, q) <= 40);
    // With real points of the jaw, clothes that stand higher than the chin can go too.
    const jaw = face?.jaw?.map(([x, y]) => [x * place.s + place.x, y * place.s + place.y]), mouth = jaw ? face.mouthY * place.s + place.y : chin - 2, n0 = jaw ? jaw.length >> 1 : 0;
    const edge = (y, from, step) => { let a = jaw[from]; for (let i = from + step; i !== n0 + step; i += step) { const b = jaw[i]; if (b[1] >= y) return a[0] + (b[0] - a[0]) * between((y - a[1]) / Math.max(0.01, b[1] - a[1]), 0, 1); a = b; } return jaw[n0][0]; };
    // Hair beside the jaw stays only where it comes down from above.
    const falls = [-1, 1].map((d0) => { if (!jaw) return true; let on = 0, all = 0; const eye = face.eyeY * place.s + place.y; for (let y = (eye + mouth) / 2; y < mouth; y += 2) for (let x = 7; x < 24; x += 2) { const px = Math.round((edge(y, d0 < 0 ? 0 : jaw.length - 1, d0 < 0 ? 1 : -1) + x * d0) * k), i = (Math.round(y * k) * W + px) * 4; all += 1; if (px >= 0 && px < W && d[i + 3] > 128 && far([d[i], d[i + 1], d[i + 2]], hair) < 85) on += 1; } return on > all * 0.3; });
    const y0 = Math.max(0, Math.round(mouth * k)), rows = H - y0, keep = new Float32Array(W * rows);
    for (let y = y0; y < H; y += 1) { const jl = jaw && y / k < chin ? edge(y / k, 0, 1) - 3 : 0, jr = jaw && y / k < chin ? edge(y / k, jaw.length - 1, -1) + 3 : 0; for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 4, side = Math.abs(x / k - mid), c = [d[i], d[i + 1], d[i + 2]];
      let ok = side < (alike && y / k > chin + 20 ? half * 0.9 : half * 1.4);
      if (ok && y / k > chin + 6) {
        const skinny = isSkin(c);
        const toHair = far(c, hair), hairy = falls[x / k < mid ? 0 : 1] && toHair < 85 && !cloths.some((q) => far(c, q) < toHair && far(hair, q) > 40);
        ok = side < half * 0.52 ? skinny : hairy || (skinny && Math.abs(x / k - bx) < (y / k > collar ? Math.min(half * 0.7, throat + 2) : Math.min(half * 0.78, throat + 8)));
      }
      if (jaw && y / k < chin + 6) { const face0 = y / k < chin && x / k > jl && x / k < jr, inside = face0 || (Math.abs(x / k - bx) < throat + 8 && isSkin(c)), toHair = far(c, hair); ok = inside || (ok && falls[x / k < mid ? 0 : 1] && toHair < 85 && !cloths.some((q) => far(c, q) < toHair)); }
      keep[(y - y0) * W + x] = ok ? 1 : 0;
    } }
    const soft = boxMean(keep, W, rows, Math.max(1, Math.round(2.2 * k)));
    // On the neck the border is wider, so the real skin melts into the added skin and no line of the old collar stays.
    const wideSoft = boxMean(boxMean(keep, W, rows, Math.max(1, Math.round(2.6 * k))), W, rows, Math.max(1, Math.round(2.6 * k)));
    for (let i = 0; i < soft.length; i += 1) {
      const y = (y0 + Math.floor(i / W)) / k, m = between((y - chin - 2) / 8, 0, 1) * between((half * 0.75 - Math.abs((i % W) / k - bx)) / 6, 0, 1);
      d[(y0 * W + i) * 4 + 3] *= between(soft[i] * 2 - 0.7, 0, 1) * (1 - m) + between(wideSoft[i] * 2.2 - 1.15, 0, 1) * m;
    }
    p.putImageData(im, 0, 0);
    // Skin behind the open collar, where the person's own shirt was.
    // Its colour is taken row by row from the real neck, left and right apart, so light and shade go on without a step.
    const chest = neck.map((v, n) => v * 0.6 + skin[n] * 0.36), ny = 290 + dy, z0 = wear.scale, lip = chin - headH * 0.12;
    const ya = Math.max(0, Math.floor((lip - 4) * k)), yb = Math.min(H, Math.ceil((ny + 104 * z0) * k)), nh = yb - ya;
    if (nh > 4) {
      const lists = [-1, 1].map((d0) => {
        const list = [];
        for (let y = ya; y < yb; y += 1) {
          const sum = [0, 0, 0]; let n = 0;
          const from = y / k > chin + 5 ? 5 : jaw ? Math.abs(edge(y / k, d0 < 0 ? 0 : jaw.length - 1, d0 < 0 ? 1 : -1) - bx) + 3 : throat;
          for (let u = from; u < throat * 0.95; u += 1) { const x = Math.round((bx + u * d0) * k), o = (y * W + x) * 4; if (x < 0 || x >= W || d[o + 3] < 235) continue; const c = [d[o], d[o + 1], d[o + 2]]; if (!isSkin(c)) continue; c.forEach((v, q) => { sum[q] += v; }); n += 1; }
          list.push(n > (y / k > chin + 5 ? 4 : 2) ? sum.map((v) => v / n) : null);
        }
        return list;
      });
      // Lower down it goes over into the middle colour of the whole neck, not into the shadow at its end.
      const real = lists.flat().filter(Boolean), whole = real.length > 12 ? [0, 1, 2].map((n) => real.map((c) => c[n]).sort((a, b) => a - b)[Math.floor(real.length * 0.55)]) : chest;
      const sides = lists.map((list) => {
        const first = list.findIndex(Boolean), final = list.findLastIndex(Boolean);
        let hold = first < 0 ? whole : list[first];
        const full = list.map((c, y) => { if (c) hold = c; const m = first < 0 ? 1 : 0.35 + 0.65 * between((y - final) / (22 * k) + 0.4, 0, 1), shade = first < 0 ? 0.8 + 0.2 * between((y / nh) * 3, 0, 1) : y < first ? 1 - 0.08 * between((first - y) / (14 * k), 0, 1) : 1; return hold.map((v, q) => (v * (1 - m) + whole[q] * m) * shade); });
        const span = Math.max(1, Math.round(7 * k));
        return full.map((_, y) => { const a = Math.max(0, y - span), b = Math.min(nh, y + span + 1), t = [0, 0, 0]; for (let q = a; q < b; q += 1) { t[0] += full[q][0]; t[1] += full[q][1]; t[2] += full[q][2]; } return t.map((v) => v / (b - a)); });
      });
      const layer = make(W, nh), q = layer.getContext('2d', { willReadFrequently: true }), P = (x, y) => [x * k, y * k - ya];
      // It starts behind the jaw, so no gap can show between the face, the neck and the collar.
      const hang = jaw ? [edge(lip, 0, 1) + 3, edge(lip, jaw.length - 1, -1) - 3].map((x) => (x - bx) / z0) : [-30, 30], l = Math.max(-39, hang[0]), e = Math.min(39, hang[1]), start = jaw ? lip : chin + 10;
      q.beginPath(); q.moveTo(...P(bx + l * z0, start)); q.quadraticCurveTo(...P(bx - 39 * z0, chin + 2), ...P(bx - 40 * z0, chin + 14)); q.lineTo(...P(bx - 44 * z0, ny + 24 * z0)); q.lineTo(...P(bx, ny + 100 * z0));
      q.lineTo(...P(bx + 44 * z0, ny + 24 * z0)); q.lineTo(...P(bx + 40 * z0, chin + 14)); q.quadraticCurveTo(...P(bx + 39 * z0, chin + 2), ...P(bx + e * z0, start)); q.closePath(); q.fill();
      const li = q.getImageData(0, 0, W, nh), shape = new Float32Array(W * nh);
      for (let n = 0; n < shape.length; n += 1) shape[n] = li.data[n * 4 + 3] / 255;
      const edgeSoft = boxMean(shape, W, nh, Math.max(1, Math.round(1.3 * k)));
      for (let y = 0; y < nh; y += 1) for (let x = 0; x < W; x += 1) {
        const n = y * W + x; if (!edgeSoft[n]) continue;
        const u = between(((x / k - bx) / throat + 1) / 2, 0, 1), m = u * u * (3 - 2 * u), round = 1 - 0.13 * Math.abs(u * 2 - 1) ** 3;
        for (let c = 0; c < 3; c += 1) li.data[n * 4 + c] = (sides[0][y][c] * (1 - m) + sides[1][y][c] * m) * round;
        li.data[n * 4 + 3] = 255 * between(edgeSoft[n] * 1.7 - 0.35, 0, 1);
      }
      q.putImageData(li, 0, 0);
      p.save(); p.globalCompositeOperation = 'destination-over'; p.drawImage(layer, 0, ya); p.restore();
    }

    const box = OUTFIT_BOX, wearing = make(W, H), o = wearing.getContext('2d'), z = wear.scale;
    o.imageSmoothingQuality = 'high';
    const ox = (bx + (box.x - 175) * z) * k, oy = (290 + dy + (box.y - 290) * z) * k, ow = box.w * z * k, oh = ow * outfit.height / outfit.width;
    o.drawImage(outfit, ox, oy, ow, oh);
    if (oy + oh < H) o.drawImage(outfit, 0, outfit.height - 8, outfit.width, 6, ox, oy + oh - 2, ow, H - oy - oh + 4);
    // A darker photo gets a darker outfit, so both seem to stand in the same light.
    const shine = skin[0] * 0.3 + skin[1] * 0.59 + skin[2] * 0.11, dim = Math.max(0, Math.min(0.05, (120 - shine) / 800));
    if (dim) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = `rgba(12,10,16,${dim})`; o.fillRect(0, 0, W, H); }
    // Light from one side of the face falls on the same side of the cloth.
    const bright = (x) => { const c = at(mid + x, crown + headH * 0.68, 8); return c ? c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 : shine; };
    const left = bright(-half * 0.55), right = bright(half * 0.55), lean = Math.max(-0.07, Math.min(0.07, (left - right) / (left + right + 1) * 0.6));
    if (Math.abs(lean) > 0.03) {
      const side = o.createLinearGradient(0, 0, W, 0), dark = `rgba(8,8,14,${Math.abs(lean).toFixed(3)})`;
      side.addColorStop(lean > 0 ? 1 : 0, dark); side.addColorStop(0.5, `rgba(8,8,14,${(Math.abs(lean) * 0.3).toFixed(3)})`); side.addColorStop(lean > 0 ? 0 : 1, 'rgba(8,8,14,0)');
      o.globalCompositeOperation = 'source-atop'; o.fillStyle = side; o.fillRect(0, 0, W, H);
    }
    // The back of the collar, behind the neck: without it the wall would show between the neck and the collar.
    if (outfit.fit?.back) {
      const od = o.getImageData(0, 0, W, H).data, tip = (d0) => { let best = null; for (let u = 35; u <= 52; u += 1) { const x = Math.round((bx + d0 * u * z) * k); if (x < 0 || x >= W) continue; for (let y = Math.max(0, Math.round((collar - 30 * z) * k)); y < H; y += 1) if (od[(y * W + x) * 4 + 3] > 200) { if (!best || y < best[1]) best = [x, y]; break; } } return best; }, l = tip(-1), r = tip(1);
      if (l && r) {
        const c = patchColor(od, W, H, l[0], l[1] + 9 * z * k, 3 * k) || [205, 206, 210], low = Math.max(l[1], r[1]) + 40 * z * k, top0 = Math.min(l[1], r[1]);
        const g = p.createLinearGradient(0, top0, 0, low); g.addColorStop(0, `rgb(${c.map((v) => Math.round(v * 0.95))})`); g.addColorStop(1, `rgb(${c.map((v) => Math.round(v * 0.78))})`);
        p.save(); p.globalCompositeOperation = 'destination-over'; p.fillStyle = g; p.beginPath(); p.moveTo(l[0], l[1] + 1); p.quadraticCurveTo((l[0] + r[0]) / 2, top0 - 5 * z * k, r[0], r[1] + 1); p.lineTo(r[0], low); p.lineTo(l[0], low); p.closePath(); p.fill(); p.restore();
      }
    }
    // Soft shadow of the collar on the neck.
    p.save(); p.globalCompositeOperation = 'source-atop'; p.shadowColor = 'rgba(40,18,8,.45)'; p.shadowBlur = 9 * k; p.shadowOffsetX = W * 2; p.shadowOffsetY = -1 * k; p.drawImage(wearing, -W * 2, 0); p.restore();
    p.drawImage(wearing, 0, 0);
  }
  ctx.drawImage(person, 0, 0);
  return canvas;
}

/** A whole page of finished photos. photos = one canvas per look; each row wears the next one. */
export function drawIdSheet(canvas, photos, size, paper, copies, dpi = 300) {
  const page = idSheet(size, paper, copies), k = dpi / 25.4;
  canvas.width = Math.round(page.w * k); canvas.height = Math.round(page.h * k);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const line = Math.max(1, 0.12 * k);
  for (const [i, b] of page.boxes.entries()) {
    ctx.fillStyle = '#a9b3b8'; ctx.fillRect(b.x * k - line, b.y * k - line, b.w * k + line * 2, b.h * k + line * 2);
    ctx.drawImage(photos[(page.rows > 1 ? b.row : i) % photos.length], b.x * k, b.y * k, b.w * k, b.h * k);
  }
  return page;
}

/** Writes the real print size into a JPEG, so shops and printers do not guess. */
export function jpegDpi(bytes, dpi) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[3] === 0xe0 && bytes[6] === 0x4a) { bytes[13] = 1; bytes[14] = bytes[16] = dpi >> 8; bytes[15] = bytes[17] = dpi & 255; }
  return bytes;
}
export async function jpegFile(canvas, dpi) {
  // Not toBlob: on phones it waits for a quiet moment and can take 13 seconds.
  const url = canvas.toDataURL('image/jpeg', 0.95), raw = atob(url.slice(url.indexOf(',') + 1));
  if (raw.length < 100) throw new Error('No picture');
  return new Blob([jpegDpi(Uint8Array.from(raw, (c) => c.charCodeAt(0)), dpi)], { type: 'image/jpeg' });
}
export async function sheetPdf(canvas, page) {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create(), pt = 72 / 25.4, jpg = await jpegFile(canvas, 300);
  pdf.setTitle('Trendy photo sheet');
  pdf.addPage([page.w * pt, page.h * pt]).drawImage(await pdf.embedJpg(await jpg.arrayBuffer()), { x: 0, y: 0, width: page.w * pt, height: page.h * pt });
  pdf.catalog.getOrCreateViewerPreferences().setPrintScaling('None');
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}
