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
/** Finds the border of light clothes in front of a light wall, where the first cut-out is only a guess. Seen from the middle of the chest the shoulders and the
 * collar are one line around; the line that fits the photo best is found as a whole, so one weak spot cannot make a step. Changes alpha (0-255) in place;
 * held (0-255 for each pixel) says where the line is certain, so that later steps leave it alone.
 * chin, cx, tall (brow to chin) in pixels. Nothing is done where the wall has a pattern or where the clothes are easy to see anyway. Returns the number of directions it settled. */
export function clothesEdge(rgba, alpha, w, h, { chin, cx, tall }, held = null) {
  const oy = Math.min(h - 2, chin + tall * 0.5), ox = cx, band = Math.round(tall * 0.13), step = Math.max(0.5, tall / 640), N = Math.round(band / step), far = Math.round(tall * 0.16 / step);
  const px = (x, y, c) => { const i = (Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))) * 4; return rgba[i + c]; };
  const inside = (x, y) => x >= 0 && x < w - 0.5 && y >= 0 && y < h - 0.5, count = 260;
  if (oy <= chin || !inside(ox, oy)) return 0;
  let settled = 0;
  for (const side of [-1, 1]) {
    // From a little below level up to beside the jaw.
    const from = -0.5, to = 1.2, rays = [];
    for (let n = 0; n < count; n += 1) {
      const t = from + (to - from) * n / (count - 1), ux = Math.cos(t) * side, uy = -Math.sin(t); let first = -1;
      for (let r = tall * 1.7; r > tall * 0.3; r -= step) { const x = ox + ux * r, y = oy + uy * r; if (inside(x, y) && alpha[Math.round(y) * w + Math.round(x)] > 127) { first = r; break; } }
      const y = oy + uy * first, x = ox + ux * first;
      // Where the clothes leave the picture there is no border to find.
      if (first < 0 || !inside(x + ux * 2, y + uy * 2) || y < chin - tall * 0.3) { rays.push(null); continue; }
      const out = []; for (let m = N + 1; m <= N + far; m += 1) { const u = ox + ux * (first + m * step), v = oy + uy * (first + m * step); if (inside(u, v) && alpha[Math.round(v) * w + Math.round(u)] < 30) out.push([px(u, v, 0), px(u, v, 1), px(u, v, 2), u, v]); }
      rays.push({ ux, uy, first, out: out.length < far * 0.4 ? null : out });
    }
    const seen = rays.filter((q) => q?.out); if (seen.length < 12) continue;
    // Light falls off along a wall: how much, per pixel to the side and per pixel down, for each colour.
    const spots = seen.flatMap((q) => q.out.filter((_, n) => n % 6 === 0)), mean = [0, 1, 2, 3, 4].map((c) => spots.reduce((a, v) => a + v[c], 0) / spots.length); let xx = 1, yy = 1, xy = 0; const cx3 = [0, 0, 0], cy3 = [0, 0, 0];
    for (const v of spots) { const a = v[3] - mean[3], b = v[4] - mean[4]; xx += a * a; yy += b * b; xy += a * b; for (let c = 0; c < 3; c += 1) { cx3[c] += a * (v[c] - mean[c]); cy3[c] += b * (v[c] - mean[c]); } }
    const det = xx * yy - xy * xy, lean = [0, 1, 2].map((c) => (det > xx * yy * 0.02 ? [(cx3[c] * yy - cy3[c] * xy) / det, (cy3[c] * xx - cx3[c] * xy) / det] : [0, 0]).map((v) => between(v, -24 / tall, 24 / tall)));
    for (const q of seen) {
      const flat = q.out.map((v) => [0, 1, 2].map((c) => v[c] - lean[c][0] * v[3] - lean[c][1] * v[4]));
      q.wall = [0, 1, 2].map((c) => flat.map((v) => v[c]).sort((a, b) => a - b)[flat.length >> 1]);
      q.noise = flat.map((v) => Math.hypot(v[0] - q.wall[0], v[1] - q.wall[1], v[2] - q.wall[2])).sort((a, b) => a - b)[Math.floor(flat.length * 0.65)];
    }
    // Walls next to each other are alike: a calmer guess from the neighbours, further away where there are none.
    const calm = rays.map((q, n) => { if (!q) return null; for (const d of [5, 20, 60]) { const near = rays.slice(Math.max(0, n - d), n + d + 1).filter((v) => v?.wall); if (near.length > 2) return { wall: [0, 1, 2].map((c) => near.map((v) => v.wall[c]).sort((a, b) => a - b)[near.length >> 1]), noise: near.map((v) => v.noise).sort((a, b) => a - b)[near.length >> 1] }; } return null; });
    const size = N * 2 + 1, costs = [], trust = [], off3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mid3 = (list) => [0, 1, 2].map((c) => list.map((v) => v[c]).sort((a, b) => a - b)[list.length >> 1]);
    const wallAt = (n, x, y) => [0, 1, 2].map((c) => calm[n].wall[c] + lean[c][0] * x + lean[c][1] * y);
    // The clothes a little further in. Only clothes that look much like the wall need this help, and only a calm wall can give it.
    rays.forEach((q, n) => { if (!calm[n]) return; const list = []; for (let r = q.first - band * 1.5; r < q.first - band * 0.35; r += step * 2) list.push([0, 1, 2].map((c) => px(ox + q.ux * r, oy + q.uy * r, c))); q.cloth = mid3(list); });
    const dressed = rays.map((q, n) => (q?.cloth ? [q.cloth, off3(q.cloth, wallAt(n, ox + q.ux * q.first, oy + q.uy * q.first)), calm[n].noise] : null)).filter(Boolean), half = (list) => list.sort((a, b) => a - b)[list.length >> 1];
    if (!dressed.length || half(dressed.map((v) => v[1])) > 62 || seen.filter((q) => q.noise < 6).length < seen.length * 0.6) continue;
    const cloth = mid3(dressed.filter((v) => v[1] < 80).map((v) => v[0]));
    rays.forEach((q, n) => {
      if (!calm[n]) { costs.push(null); trust.push(0); return; }
      // A groove or a soft shadow on the wall is a small step; the clothes are a bigger one.
      const { wall, noise } = calm[n], edge = wallAt(n, ox + q.ux * q.first, oy + q.uy * q.first), limit = Math.max(3.4, noise * 1.5, Math.min(12, 0.4 * Math.min(off3(q.cloth, edge), off3(cloth, edge)))), diff = new Float32Array(size + 1), seenHere = new Uint8Array(size + 1), sx = -q.uy, sy = q.ux;
      for (let m = 0; m <= size; m += 1) {
        // Three neighbours along the border together, against grain.
        const r = q.first + (m - N) * step, v = [0, 0, 0]; for (const a of [-1.3, 0, 1.3]) for (let c = 0; c < 3; c += 1) v[c] += px(ox + q.ux * r + sx * a * step * 1.6, oy + q.uy * r + sy * a * step * 1.6, c) / 3;
        const u = ox + q.ux * r, z = oy + q.uy * r; seenHere[m] = inside(u, z) ? 1 : 0;
        diff[m] = Math.hypot(...[0, 1, 2].map((c) => v[c] - wall[c] - lean[c][0] * u - lean[c][1] * z));
      }
      // Everything inside the line should differ from the wall, everything outside should not.
      const cost = new Float32Array(size), gain = (m) => (seenHere[m] ? between((diff[m] - limit) / limit, -1, 1) : 0); let sum = 0;
      for (let m = size - 1; m >= 0; m -= 1) { if (m < size - 1) sum += gain(m + 1); const e = m > 1 && m < size - 1 && seenHere[m + 1] ? Math.abs(diff[m - 1] - diff[m + 1]) / limit : 0; cost[m] = sum - between(e, 0, 2) * 1.2 + Math.abs(m - N) * 0.02; }
      // So far only the outside counts; now take away the good inside.
      let all = 0; for (let m = 0; m < size; m += 1) { all += gain(m); cost[m] -= all; }
      costs.push(cost); trust.push(between((9 - noise) / 4, 0, 1)); q.diff = diff; q.here = seenHere; q.limit = limit;
    });
    // Believed only where clothes really begin at the line and only wall is left outside it.
    const sure = (n) => {
      const q = rays[n], m = (q.at - q.first) / step + N, list = []; for (let r = q.at - tall * 0.024; r < q.at - tall * 0.006; r += step) list.push([0, 1, 2].map((c) => px(ox + q.ux * r, oy + q.uy * r, c)));
      const at = mid3(list), gap = off3(at, wallAt(n, ox + q.ux * q.at, oy + q.uy * q.at)), own = Math.min(off3(at, cloth), off3(at, q.cloth)); let wall = 0, all = 0;
      for (let k = Math.ceil(m + tall * 0.006 / step); k < size; k += 1) if (q.here[k]) { all += 1; wall += q.diff[k] < q.limit * 1.35 ? 1 : 0; }
      return between((78 - gap) / 30, 0, 1) * between((gap * 1.5 + 5 - own) / 6, 0, 1) * (all < 4 ? 1 : between((wall / all - 0.72) / 0.16, 0, 1));
    };
    // The best line through all directions; it may move, but not jump.
    for (let a = 0; a < count;) {
      if (!costs[a]) { a += 1; continue; }
      let b = a; while (b + 1 < count && costs[b + 1]) b += 1;
      const back = []; let line = Float32Array.from(costs[a]);
      for (let n = a + 1; n <= b; n += 1) {
        const next = new Float32Array(size), go = new Int8Array(size), shift = (rays[n].first - rays[n - 1].first) / step, reach = 6;
        for (let m = 0; m < size; m += 1) { let best = Infinity; for (let j = -reach; j <= reach; j += 1) { const p = Math.round(m + shift) + j; if (p < 0 || p >= size) continue; const v = line[p] + Math.abs(j) * 0.55 + j * j * 0.08; if (v < best) { best = v; go[m] = j; } } next[m] = Math.min(best, 1e8) + costs[n][m]; }
        back.push([go, shift]); line = next;
      }
      let m = line.indexOf(Math.min(...line)); const at = new Float32Array(count);
      for (let n = b; n >= a; n -= 1) { at[n] = rays[n].first + (m - N) * step; if (n > a) { const [go, shift] = back[n - a - 1]; m = between(Math.round(m + shift) + go[m], 0, size - 1); } }
      for (let n = a; n <= b; n += 1) { let sum = 0, all = 0; for (let j = -3; j <= 3; j += 1) if (n + j >= a && n + j <= b) { const k = 4 - Math.abs(j); sum += at[n + j] * k; all += k; } rays[n].at = sum / all; rays[n].trust = trust[n] * sure(n) * (a === 0 || !rays[a - 1] ? 1 : between((n - a) / 6, 0, 1)); }
      a = b + 1;
    }
    // One odd direction between good ones follows them; a good one between odd ones does not count.
    const calmer = rays.map((q, n) => { if (!q) return 0; const near = rays.slice(Math.max(0, n - 4), n + 5).filter(Boolean).map((v) => v.trust || 0).sort((a, b) => a - b); return near[near.length >> 1]; });
    rays.forEach((q, n) => { if (q?.at) { q.trust = calmer[n]; q.at -= tall / 560; if (q.trust > 0.5) settled += 1; } });
    // Where the shoulder line leaves the picture at the side, everything below it up to that side is still clothes.
    const low = rays.findIndex((q) => q?.trust > 0.5), gone = (r, n) => { const t = from + (to - from) * n / (count - 1), x = ox + Math.cos(t) * side * r; return x < 2 || x > w - 3; };
    if (low > 0 && gone(rays[low].at + tall * 0.012, low)) for (let n = low - 1; n >= 0; n -= 1) { const t = from + (to - from) * n / (count - 1), out = (side < 0 ? ox : w - ox) / Math.cos(t); if (oy - Math.sin(t) * out > h) break; rays[n] = { at: out + 4, trust: 1 }; }
    for (let y = Math.max(0, Math.floor(chin - tall * 0.3)); y < h; y += 1) for (let x = side < 0 ? 0 : Math.ceil(ox); x < (side < 0 ? ox : w); x += 1) {
      const dx = (x - ox) * side, dy = oy - y, t = (Math.atan2(dy, dx) - from) / (to - from) * (count - 1), n = Math.floor(t); if (n < 0 || n >= count - 1) continue;
      const p = rays[n], q = rays[n + 1]; if (!p?.trust || !q?.trust) continue;
      const f = t - n, at = p.at + (q.at - p.at) * f, r = Math.hypot(dx, dy), off = r - at, trusted = (p.trust + (q.trust - p.trust) * f) * between((band * 1.5 - Math.abs(off)) / (band * 0.3), 0, 1); if (!trusted) continue;
      // How steep the line is here decides how wide its soft border is in this direction.
      const slope = (q.at - p.at) / ((to - from) / (count - 1)) / at, soft = 1.5 * Math.hypot(1, slope), i = y * w + x;
      alpha[i] += (255 * between(0.5 - off / soft, 0, 1) - alpha[i]) * trusted; if (held) held[i] = Math.max(held[i], 255 * trusted);
    }
  }
  return settled;
}
/** A soft cut-out: at the border every pixel is a mix of the person and the wall, and this finds how much is person, so single hairs stay and no hard steps are left.
 * d = RGBA with the first cut-out as alpha (changed in place), size = height of the finished photo in these pixels, rim = RGBA that gets the clean colours of the border. */
export function softEdge(d, w, h, size, rim = null, loose = 1, held = null) {
  const n = w * h, A = new Float32Array(n), band = Math.max(4, Math.round(size * 0.016 * loose)), thin = Math.max(2, Math.round(size * 0.004));
  for (let i = 0; i < n; i += 1) A[i] = d[i * 4 + 3] / 255;
  const B = boxMean(A, w, h, band), T = boxMean(A, w, h, thin), list = [];
  for (let i = 0; i < n; i += 1) if (B[i] > 0.02 && B[i] < 0.995 && T[i] < 0.995) list.push(i);
  if (!list.length) return 0;
  // Colours that are certain: of the person just inside the border, of the wall just outside. Near ones count first, wider ones only where there are none.
  const means = (sure) => [band, band * 3].map((r) => { const K = new Float32Array(n); for (let i = 0; i < n; i += 1) K[i] = sure(i) ? 1 : 0; const k = boxMean(K, w, h, r), c = [0, 1, 2].map((q) => { const v = new Float32Array(n); for (let i = 0; i < n; i += 1) v[i] = K[i] * d[i * 4 + q]; return boxMean(v, w, h, r); }); return (i) => (k[i] > 0.01 ? [c[0][i] / k[i], c[1][i] / k[i], c[2][i] / k[i]] : null); });
  const own = means((i) => T[i] > 0.985 && B[i] < 0.999), wall = means((i) => T[i] < 0.004 && A[i] < 0.01);
  let changed = 0;
  for (const i of list) {
    const c = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], Q = wall[0](i) || wall[1](i); if (!Q) continue;
    let best = null;
    for (const P of [own[0](i), own[1](i)]) {
      if (!P) continue;
      const v = [P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]], gap = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; if (gap < 1100) continue;
      const part = ((c[0] - Q[0]) * v[0] + (c[1] - Q[1]) * v[1] + (c[2] - Q[2]) * v[2]) / gap, off = Math.hypot(c[0] - Q[0] - v[0] * part, c[1] - Q[1] - v[1] * part, c[2] - Q[2] - v[2] * part);
      if (!best || off < best.off) best = { P, part, off, gap };
    }
    if (!best) continue;
    const beyond = 1 - between((-best.part * Math.sqrt(best.gap) - 9) / 9, 0, 1); // lighter than the wall while the person is darker: not a mix
    // Sure when wall and person differ and the pixel really is a mix of the two; a pattern on the wall is not.
    const sure = between((Math.sqrt(best.gap) - 33) / 35, 0, 1) * between((best.off > 0 && best.part > 0.9 ? 90 : 46) - best.off, 0, 22) / 22 * (A[i] > 0.5 ? beyond : 1) * (held ? 1 - held[i] / 255 : 1); if (!sure) continue;
    const mixed = between((best.part - 0.1) / 0.78, 0, 1), room = between(B[i] / 0.16, 0, 1), alpha = A[i] + (Math.min(mixed, room) - A[i]) * sure;
    // Deep inside the first cut-out a bright strand is still hair.
    const safe = T[i] > 0.9 ? Math.max(alpha, (T[i] - 0.9) * 10) : alpha;
    d[i * 4 + 3] = 255 * safe;
    // The colour of the wall leaves the pixel; what is left is the colour of the hair or skin itself.
    if (best.part < 0.97) { const q = between(best.part, 0.35, 1), m = between((best.part - 0.15) / 0.5, 0, 1); for (let z = 0; z < 3; z += 1) { const real = between((c[z] - Q[z] * (1 - q)) / q, 0, 255); d[i * 4 + z] = c[z] + (best.P[z] + (real - best.P[z]) * m - c[z]) * sure; } }
    if (rim) { for (let z = 0; z < 3; z += 1) rim[i * 4 + z] = d[i * 4 + z]; rim[i * 4 + 3] = 255; }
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
/** Makes every row wider or slimmer around one column, by its own amount. from and out are pictures; out has side more columns on each side,
 * and below the last row of from it goes on with that row. One pass over the pixels: hundreds of small drawings are very slow on an iPhone. */
export function widenRows(from, out, side, mid, amount) {
  const { width: w, height: h, data: a } = from, { width: W, height: H, data: b } = out;
  for (let y = 0; y < H; y += 1) {
    const f = amount(y), row = Math.min(h - 2, y) * w;
    for (let x = 0; x < W; x += 1) {
      const u = mid + (x - side - mid) / f, i = Math.floor(u); if (i < 0 || i >= w - 1) continue;
      const t = u - i, p = (row + i) * 4, q = p + 4, m = a[p + 3] * (1 - t), n = a[q + 3] * t, all = m + n; if (!all) continue;
      const z = (y * W + x) * 4; b[z] = (a[p] * m + a[q] * n) / all; b[z + 1] = (a[p + 1] * m + a[q + 1] * n) / all; b[z + 2] = (a[p + 2] * m + a[q + 2] * n) / all; b[z + 3] = all;
    }
  }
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
  // Beside a narrow face the white cloth under the veil shows, in light shade.
  p.save(); p.globalCompositeOperation = 'destination-over'; p.fillStyle = '#c3c4c8'; opening(); p.fill(); p.restore();
  const w = box.w * z * k, h = w * outfit.height / outfit.width, x0 = X(box.x), y0 = Y(box.y);
  // The cloth lies on the face, so it leaves a soft shadow there.
  p.save(); p.globalCompositeOperation = 'source-atop'; p.shadowColor = 'rgba(40,22,14,.5)'; p.shadowBlur = 7 * k; p.shadowOffsetX = person.width * 3; p.shadowOffsetY = 1.5 * k; p.drawImage(outfit, x0 - person.width * 3, y0, w, h); p.restore();
  p.drawImage(outfit, x0, y0, w, h);
  if (y0 + h < person.height) p.drawImage(outfit, 0, outfit.height - 8, outfit.width, 6, x0, y0 + h - 2, w, person.height - y0 - h + 4);
}

/** How an outfit comes to the real neck. First it goes up a little; then its opening closes, like a collar that is buttoned higher.
    So only the person's own skin shows, also when little of the neck can be seen. Null when no neck can be seen at all.
    cloth = the RGBA of the outfit in place, reach = the lowest real skin for every column. The answer is in units of the photo frame. */
export function neckFit(cloth, w, h, reach, { bx, chin, throat, k }) {
  const list = [], middle = [];
  for (let u = -Math.floor(throat * 0.82); u <= throat * 0.82; u += 1) {
    const x = Math.round((bx + u) * k); if (x < 0 || x >= w) continue;
    let top = h; for (let y = Math.max(0, Math.round((chin - 40) * k)); y < h; y += 1) if (cloth[(y * w + x) * 4 + 3] > 200) { top = y; break; }
    const skin = reach.get(x) ?? chin;
    list.push({ u, top: top / k, skin }); if (Math.abs(u) < throat * 0.3) middle.push(skin);
  }
  const order = (l) => l.sort((a, b) => a - b), seen = order(middle)[middle.length >> 1];
  if (!list.length || !(seen > chin + 3)) return null;
  const need = order(list.map((c) => c.top - c.skin + 5)), lift = between(need[Math.floor((need.length - 1) * 0.96)], 0, 14), from = chin - 6;
  // Beside the neck the back of the collar shows, so there the skin may end higher.
  const share = order(list.filter((c) => Math.abs(c.u) < throat * 0.62 && c.top - lift > from + 2).map((c) => (Math.max(c.skin, chin + 3) - 3 - from) / (c.top - lift - from)));
  const close = share.length ? between(share[Math.floor(share.length * 0.04)], 0.14, 1) : 1;
  return { lift, close, from, end: Math.max(...list.map((c) => c.top)) - lift };
}
/** No neck can be seen, or its colour cannot be read (a scarf, a beard, a dark or a grey photo): the collar is closed right under the chin.
    No skin is made up, and the outfit is still there. */
export function chinFit(cloth, w, h, { bx, chin, throat, k }) {
  const tops = [];
  for (let u = -Math.floor(throat * 0.82); u <= throat * 0.82; u += 1) { const x = Math.round((bx + u) * k); if (x < 0 || x >= w) continue; let y = Math.max(0, Math.round((chin - 40) * k)); while (y < h && cloth[(y * w + x) * 4 + 3] <= 200) y += 1; tops.push(y / k); }
  return tops.length ? { lift: 14, close: 0.14, from: chin - 6, end: Math.max(...tops) - 14, bare: true } : null;
}
/** Closes the opening of an outfit: what lies between `from` and `end` becomes less high, and the cloth below follows softly. d = its RGBA, changed in place. */
export function closeCollar(d, w, h, { close, from, end }, { bx, throat, k }) {
  if (close >= 0.995) return;
  const src = d.slice(), x0 = Math.max(0, Math.round((bx - throat * 2.1) * k)), x1 = Math.min(w - 1, Math.round((bx + throat * 2.1) * k)), y0 = Math.max(0, Math.round(from * k)), rise = (end - from) * (1 - close), tip = end - rise, deep = Math.max(90, rise * 2.4), y1 = Math.min(h - 1, Math.round((tip + deep) * k));
  const smooth = (v) => { const m = between(v, 0, 1); return m * m * (3 - 2 * m); };
  for (let x = x0; x <= x1; x += 1) {
    const side = 1 - smooth((Math.abs(x / k - bx) / throat - 0.95) / 1.1); if (side <= 0) continue;
    for (let y = y0; y <= y1; y += 1) {
      const v = y / k, up = v < tip ? (v - from) * (1 / close - 1) : rise * (1 - smooth((v - tip) / deep)), at = Math.min(h - 1.001, y + up * side * k), a = Math.floor(at), m = at - a, p = (a * w + x) * 4, q = p + w * 4, o = (y * w + x) * 4;
      const pa = src[p + 3] * (1 - m), qa = src[q + 3] * m, all = pa + qa;
      for (let c = 0; c < 3; c += 1) d[o + c] = all ? (src[p + c] * pa + src[q + c] * qa) / all : 0;
      d[o + 3] = all;
    }
  }
}
/** Real hair below the mouth: it hangs together with the hair beside the face. isHair(i) and starts(x) judge a pixel and a place in the first row.
    Returns 1 for every pixel of a w x rows picture that belongs to it. */
export function hangingHair(w, rows, isHair, starts) {
  const mask = new Uint8Array(w * rows), todo = [];
  const add = (i) => { if (!mask[i] && isHair(i)) { mask[i] = 1; todo.push(i); } };
  for (let x = 0; x < w; x += 1) if (starts(x)) add(x);
  while (todo.length) { const i = todo.pop(), x = i % w; if (x) add(i - 1); if (x < w - 1) add(i + 1); if (i >= w) add(i - w); if (i + w < mask.length) add(i + w); }
  return mask;
}
/** Where a neck ends when the skin goes on to the shoulders, as with an open neckline. runs = [y, how far the skin goes, does the wall follow it].
    Returns the widest place for a height, or null when the real side of the neck can be seen. jaw = half the width of the jaw. */
export function neckSide(runs, jaw) {
  if (!runs.length) return null;
  const far0 = Math.max(...runs.map((r) => r[1])), least = Math.min(...runs.map((r) => r[1])), open = runs.filter((r) => r[2]).length;
  if (far0 - least < 9 && open > runs.length * 0.7) return null;
  if (far0 < jaw * 1.12) return null;
  // Never slimmer than what the photo shows: only skin wider than the jaw itself is shoulder.
  const waist = between(least, jaw * 0.9, jaw), from = runs[0][0];
  return (y) => waist + Math.max(0, y - from) * 0.07;
}
/** Makes the two sides of the neck one calm line. It only trims a little off: no skin is added. Changes the alpha of d.
    sides = [left, right]: false where hair hangs beside the neck, which stays as it is. */
export function smoothNeck(d, w, h, { from, chin, bx, wide, k, sides, isSkin }) {
  const y0 = Math.max(0, Math.round(from * k)), middle = Math.round(bx * k), far0 = Math.round(wide * k), reach = Math.max(2, Math.round(2.4 * k)), soft = Math.max(2, Math.round(4 * k));
  [-1, 1].forEach((side, n) => {
    if (!sides[n]) return;
    // How far the skin goes to this side, row by row, until the neck ends.
    const out = [];
    for (let y = y0; y < h; y += 1) {
      let u = 0; while (u < far0 && middle + side * u >= 0 && middle + side * u < w && d[(y * w + middle + side * u) * 4 + 3] > 128) u += 1;
      const i = (y * w + middle + side * Math.max(0, u - Math.round(3 * k))) * 4;
      if (u < far0 * 0.45 || u >= far0 || !isSkin([d[i], d[i + 1], d[i + 2]])) { if (y / k > chin + 4) break; out.push(null); } else out.push(u);
    }
    const start = out.lastIndexOf(null) + 1, line = out.slice(start); if (line.length < soft * 2) return;
    const at = (list, i) => list[Math.max(0, Math.min(list.length - 1, i))];
    const inner = line.map((_, i) => { let v = Infinity; for (let j = -reach; j <= reach; j += 1) v = Math.min(v, at(line, i + j)); return v; });
    let calm = inner; for (let t = 0; t < 2; t += 1) { const now = calm; calm = now.map((_, i) => { let v = 0; for (let j = -soft; j <= soft; j += 1) v += at(now, i + j); return v / (soft * 2 + 1); }); }
    calm.forEach((v, i) => {
      // The trim starts gently under the jaw.
      const ease = between(i / (soft * 1.5), 0, 1), end = line[i] + (Math.min(line[i], v) - 0.7 * k - line[i]) * ease, y = y0 + start + i;
      for (let u = Math.max(0, Math.floor(end - k)); u <= far0; u += 1) { const x = middle + side * u; if (x < 0 || x >= w) break; const a = (y * w + x) * 4 + 3; d[a] = Math.min(d[a], 255 * between((end - u) / (1.1 * k) + 0.5, 0, 1) + 255 * (1 - ease)); }
    });
  });
}
/** Where a skin-coloured shirt begins below the chin, for every 2 units across. red(x, y) = the share of red there, or null. */
export function shirtLine(red, wide, deep, most = 1) {
  const half = Math.ceil(wide / 2), raw = [];
  for (let n = -half; n <= half; n += 1) {
    let low = most, end = Infinity;
    for (let y = 5; y < deep; y += 1.3) { const f = red(n * 2, y); if (f == null) continue; if (y > 8 && f > low + 0.045) { end = y - 2.2; break; } low = Math.min(low, f); }
    raw.push(end);
  }
  // One odd point, such as a mole, does not count.
  return { half, list: raw.map((_, n) => { const near = raw.slice(Math.max(0, n - 2), n + 3).sort((a, b) => a - b); return near[near.length >> 1]; }) };
}

/** Draws one finished photo. A visa photo is only placed and trimmed: its pixels are never changed. */
export function drawIdPhoto(canvas, { photo, cut, face = null, place, size, kind, wall = '#ffffff', outfit = null, wear = { scale: 1, dy: 0, dx: 0 }, light = 0, natural = false, height = 1063, fit, keepMask = null, picks = null }) {
  const k = height / FRAME, fw = frameWidth(size), W = Math.round(fw * k), H = Math.round(height), cx = fw / 2;
  canvas.width = W; canvas.height = H; canvas.fits = true; canvas.fit = null;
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
  if (light > 0) {
    const im = p.getImageData(0, 0, W, H), curve = lightCurve(light);
    for (let i = 0; i < im.data.length; i += 4) for (let c = 0; c < 3; c += 1) im.data[i + c] = curve[im.data[i + c]];
    p.putImageData(im, 0, 0);
  }
  if (outfit?.fit?.hole) drawHabit(person, outfit, wear, cx, k);
  else if (outfit) {
    // The outfit's own shoulders go to the shoulders of the person, a little above as cloth has some thickness.
    const robe = Boolean(outfit.fit?.own?.robe), bx = cx + (wear.dx || 0), dy = wear.dy + 10 - ((outfit.fit?.shoulder ?? 296) - 290) * wear.scale;
    const im = p.getImageData(0, 0, W, H), d = im.data, [crown, chin] = face ? [face.top * place.s + place.y, face.chin * place.s + place.y] : headGuide(size, kind), headH = chin - crown, mid = face ? face.cx * place.s + place.x : cx, half = headH * 0.37;
    const at = (x, y, r) => patchColor(d, W, H, x * k, y * k, r * k);
    const skin = at(mid, crown + headH * 0.66, 12) || [214, 170, 140];
    const tint = (c) => { const n = c[0] + c[1] + c[2] + 1; return [c[0] / n, c[1] / n]; }, near = (a, b) => Math.hypot(tint(a)[0] - tint(b)[0], tint(a)[1] - tint(b)[1]);
    // Both cheeks, below the cheekbones. Cloth that is much redder than the whole face is never skin.
    const cheeks = [-0.46, 0.46].map((x) => at(mid + x * half, crown + headH * 0.7, 7) || skin), red = (c) => c[0] / (c[0] + c[1] + c[2] + 1), reddest = Math.max(red(skin), ...cheeks.map(red)) + 0.045;
    // A hidden neck shows cloth here, not skin. Then the neck takes the tone of the cheek, in shade.
    const seenNeck = at(bx, chin + 14, 7), neck = seenNeck && red(seenNeck) < reddest && near(seenNeck, skin) < 0.07 && (seenNeck[0] - seenNeck[2]) / (seenNeck[0] + 1) > (skin[0] - skin[2]) / (skin[0] + 1) * 0.55 ? seenNeck : skin.map((v) => v * 0.82), throat = 40 * wear.scale;
    // White or grey cloth in warm light has nearly the tint of skin, but far less colour.
    const strong = (c) => (c[0] - c[2]) / (c[0] + 1), pale = Math.min(strong(skin), strong(neck)) * 0.55, fleshy = (c) => strong(c) > pale;
    const hair = at(mid, crown + headH * 0.07, 9) || [40, 32, 30];
    const cloths = [[0, 128], [-70, 100], [70, 100], [-95, 130], [95, 130]].map(([x, y]) => at(mid + x, chin + y, 9)).filter(Boolean).filter((c) => far(c, skin) > 46 && far(c, neck) > 34);
    // Light from a lamp makes one side of the neck another colour than the middle of the face, so every side has its own skin colours.
    const local = [[-0.52, 0.6], [0.52, 0.6], [-0.4, 0.78], [0.4, 0.78], [0, 0.94], [-0.3, 0.9], [0.3, 0.9]].map(([x, y]) => at(mid + x * half, crown + headH * y, 6)).filter((c) => c && near(c, skin) < 0.12 && fleshy(c));
    for (const x of [-0.6, -0.3, 0.3, 0.6]) { const c = at(bx + x * throat, chin + 12, 5); if (c && red(c) < reddest && fleshy(c) && [skin, neck, ...local].some((q) => near(c, q) < 0.05)) local.push(c); }
    // Colours that the person tapped only help to find the edges. They never colour anything.
    const skins = [skin, neck, ...local, ...(picks?.skin || [])], dimmest = Math.min(...skins.map((c) => c[0] + c[1] + c[2])) * 0.38;
    // Skin when it looks like one of them, and less like the person's own clothes.
    const isSkin = (c) => { if (!fleshy(c) || red(c) > reddest || c[0] + c[1] + c[2] < dimmest) return false; let a = 1; for (const q of skins) a = Math.min(a, near(c, q)); if (a > 0.055) return false; return !cloths.some((q) => near(c, q) < a && far(c, q) < 60); };
    const collar = 290 + dy - 14 * wear.scale;
    // The person's own clothes go: below the chin only skin at the neck and hair beside it stay.
    // Dark hair on a dark shirt cannot be told apart, so there the hair may only hang close to the head.
    const alike = cloths.some((q) => far(hair, q) <= 40);
    // With real points of the jaw, clothes that stand higher than the chin can go too.
    const jaw = face?.jaw?.map(([x, y]) => [x * place.s + place.x, y * place.s + place.y]), mouth = jaw ? face.mouthY * place.s + place.y : chin - 2, n0 = jaw ? jaw.length >> 1 : 0;
    const edge = (y, from, step) => { let a = jaw[from]; for (let i = from + step; i !== n0 + step; i += step) { const b = jaw[i]; if (b[1] >= y) return a[0] + (b[0] - a[0]) * between((y - a[1]) / Math.max(0.01, b[1] - a[1]), 0, 1); a = b; } return jaw[n0][0]; };
    // Hair has more than one colour: a lamp makes the top brown while the sides stay black. So it is also looked at beside the face.
    const hairs = [hair, ...(picks?.hair || [])], length = picks?.length || 'auto', eye = jaw ? face.eyeY * place.s + place.y : 0;
    if (jaw) for (const n of [-1, 1]) for (const v of [0.15, 0.4, 0.65, 0.9]) for (const x of [7, 11, 15, 19, 23]) { const y = eye + (mouth - eye) * v, c = at(edge(y, n < 0 ? 0 : jaw.length - 1, -n) + x * n, y, 1.6); if (c && far(c, skin) > 60 && (!isSkin(c) || far(c, hair) < 40) && hairs.every((q) => far(c, q) > 14)) hairs.push(c); }
    // A strand can be lighter or darker than its neighbour and is still the same hair.
    const toHair = (c) => { let t = Infinity; for (const q of hairs) { const z = between((c[0] * q[0] + c[1] * q[1] + c[2] * q[2]) / (q[0] ** 2 + q[1] ** 2 + q[2] ** 2 + 1), 0.7, 1.35); t = Math.min(t, far(c, [q[0] * z, q[1] * z, q[2] * z]) + Math.abs(z - 1) * 24); } return t; };
    // An orange, pink or brown shirt can look like skin. Going down the neck, skin never becomes much redder at once: there the shirt begins.
    const ends = shirtLine((x, y) => { const c = at(bx + x, chin + y, 1.3); return c ? red(c) : null; }, throat + 8, 70 * wear.scale, reddest - 0.02);
    const under = (x, y) => { const n = Math.round((x - bx) / 2) + ends.half; return n >= 0 && n < ends.list.length && y - chin > ends.list[n]; };
    const y0 = Math.max(0, Math.round(mouth * k)), rows = H - y0, keep = new Float32Array(W * rows), pixel = (i) => [d[i], d[i + 1], d[i + 2]];
    // Shaded skin and brown hair have nearly one tint, but the skin is lighter than the hair.
    const lightest = Math.max(...hairs.map((q) => q[0] + q[1] + q[2])) * 1.08;
    const sideOf = (y, n) => (jaw && y < chin ? edge(y, n < 0 ? 0 : jaw.length - 1, -n) + 3 * n : mid);
    const hangs = hangingHair(W, rows, (n) => {
      const i = (n + y0 * W) * 4; if (d[i + 3] < 14) return false;
      const x = (n % W) / k, y = y0 / k + Math.floor(n / W) / k, side = Math.abs(x - mid);
      if (y < chin ? x > sideOf(y, -1) && x < sideOf(y, 1) : side < half * 0.52) return false;
      if (((length === 'short' || length === 'bald') && y > chin) || (length === 'medium' && y > chin + 60)) return false;
      if (alike && length !== 'long' && y > chin + 20 && side > half * 0.9) return false;
      const c = pixel(i), t = toHair(c); if (y > chin - headH * 0.15 && (t > (y > chin - 4 ? 30 : 34) || d[i + 3] < 90 || (c[0] + c[1] + c[2] > 130 && red(c) > Math.max(...hairs.map(red)) + 0.03))) return false; return t < 48 && !(isSkin(c) && (t > 20 || c[0] + c[1] + c[2] > lightest || far(c, skin) < t || far(c, neck) < t)) && !cloths.some((q) => far(c, q) < t && toHair(q) > 40);
    }, (x) => x / k < sideOf(mouth, -1) || x / k > sideOf(mouth, 1));
    // Skin of the shoulders is no neck. Where a wide neckline shows it, the neck ends in a calm line.
    const limits = [-1, 1].map((n) => {
      // A head that is turned a little has one wider side, so each side is measured by itself.
      const runs = [], jawHalf = jaw ? Math.abs(edge(mouth, n < 0 ? 0 : jaw.length - 1, -n) - mid) : half;
      for (let y = chin - headH * 0.1; y < chin + 34; y += 2) {
        let u = 0, gap = 0, wall = false;
        for (let v = 0; v < jawHalf * 1.5; v += 1) { const i = (Math.round(y * k) * W + Math.round((mid + n * v) * k)) * 4; if (!(d[i + 3] > 128)) { wall = true; break; } if (isSkin(pixel(i)) && !under(mid + n * v, y)) { u = v; gap = 0; } else if ((gap += 1) > 4) break; }
        if (u > jawHalf * 0.4) runs.push([y, u, wall]);
      }
      return neckSide(runs, jawHalf);
    });
    const inNeck = (x, y) => { const f = limits[x < mid ? 0 : 1]; return !f || Math.abs(x - mid) < f(y); };
    for (let y = y0; y < H; y += 1) { const v = y / k, jl = sideOf(v, -1), jr = sideOf(v, 1); for (let x = 0; x < W; x += 1) {
      const n = (y - y0) * W + x, i = (y * W + x) * 4, u = x / k, side = Math.abs(u - mid), c = pixel(i);
      let ok = false;
      if (jaw && v < chin && u > jl && u < jr) ok = true;
      else if (hangs[n]) ok = true;
      else if (v < chin + 6 && !jaw) ok = side < half * 1.4;
      else if (inNeck(u, v) && isSkin(c)) ok = v < chin + 6 ? Math.abs(u - bx) < throat + 8 : !under(u, v) && (side < half * 0.52 || Math.abs(u - bx) < (v > collar ? Math.min(half * 0.7, throat + 2) : Math.min(half * 0.78, throat + 8)));
      keep[n] = ok ? 1 : 0;
    } }
    // What the Keep brush touched stays, whatever the colours say.
    const kept = keepMask && make(W, H), first = kept && d.slice(y0 * W * 4); let hold = null;
    if (kept) { const q = kept.getContext('2d'); put(q, keepMask); hold = q.getImageData(0, y0, W, rows).data; for (let n = 0; n < keep.length; n += 1) if (hold[n * 4 + 3] > 128 && first[n * 4 + 3] > 128) keep[n] = 1; }
    // The chin throws a shadow on the neck, mostly in a selfie or with light from one side. Skin in shade is darker and redder, but it is still skin:
    // it has none of the colours of the clothes. So every column is followed from the chin through the shade, down to the place where the clothes begin.
    const lum = (c) => c[0] + c[1] + c[2], face0 = lum(skin), sameCloth = (c) => cloths.some((q) => far(c, q) < 30 && far(c, q) < far(c, neck));
    const isShade = (c) => lum(c) < face0 * 0.86 && lum(c) > face0 * 0.12 && red(c) > red(skin) - 0.035 && red(c) < reddest + 0.13 && strong(c) > pale * 0.8 && !sameCloth(c);
    const x0 = Math.max(0, Math.round((bx - throat - 8) * k)), x1 = Math.min(W, (bx + throat + 8) * k), found = [];
    const from = Math.max(y0, Math.round((chin - 6) * k)), stop = Math.min(H, Math.round((chin + 110) * k));
    for (let x = x0; x < x1; x += 1) {
      let last = -1, shaded = false;
      for (let y = from; y < stop; y += 1) {
        const i = (y * W + x) * 4, u = x / k, v = y / k, c = pixel(i);
        if (keep[(y - y0) * W + x]) { last = y; continue; }
        // Shade makes skin redder at once, just as a red shirt does. But shade is much darker, and lighter skin may follow below it.
        const deep = isShade(c) && lum(c) < face0 * 0.62; if (deep) shaded = true;
        if (d[i + 3] > 128 && inNeck(u, v) && Math.abs(u - bx) < throat + 2 && (deep || (isShade(c) && (shaded || !under(u, v))) || (shaded && isSkin(c) && !sameCloth(c)))) { last = y; continue; }
        if (y - Math.max(last, from) > 7 * k) break;
      }
      found.push(last);
    }
    // A narrow stripe that was read wrongly does not decide about the whole collar: every column goes by its neighbours.
    const span = Math.max(1, Math.round(11 * k)), reach = new Map();
    found.forEach((v, n) => {
      const x = x0 + n, l = found.slice(Math.max(0, n - span), n + span + 1).sort((p1, p2) => p1 - p2), last = v < 0 ? v : l[l.length >> 1];
      if (last < 0) return;
      for (let y = from; y < last; y += 1) if (d[(y * W + x) * 4 + 3] > 128 && inNeck(x / k, y / k)) keep[(y - y0) * W + x] = 1;
      reach.set(x, last / k);
    });
    const soft = boxMean(keep, W, rows, Math.max(1, Math.round(2.2 * k)));
    for (let i = 0; i < soft.length; i += 1) d[(y0 * W + i) * 4 + 3] *= between(soft[i] * 2 - 0.7, 0, 1);
    if (jaw) smoothNeck(d, W, H, { from: chin - headH * 0.1, chin, bx, wide: throat + 10, k, sides: [-1, 1].map((n) => { let on = 0; for (let y = Math.round((chin - headH * 0.1) * k); y < Math.min(H, (chin + 24) * k); y += 1) for (let u = half * 0.52; u < throat + 14; u += 2) on += hangs[(y - y0) * W + Math.round((mid + n * u) * k)] || 0; return on < 12 * k; }), isSkin });
    if (hold) for (let n = 0; n < keep.length; n += 1) { const a = (y0 * W + n) * 4 + 3; d[a] = Math.max(d[a], first[n * 4 + 3] * hold[n * 4 + 3] / 255); }
    const box = OUTFIT_BOX, wearing = make(W, H), o = wearing.getContext('2d'), z = wear.scale;
    o.imageSmoothingQuality = 'high';
    // A robe lies around the neck on both sides, so its opening goes to the middle of the neck that can be seen.
    const seenAt = [...reach].filter(([, y]) => y > chin + 6).map(([x]) => x / k), aside = robe && seenAt.length > throat ? between((Math.min(...seenAt) + Math.max(...seenAt)) / 2 - bx, -9, 9) : 0;
    const { turn = 0, neck: open = 1, wide = 1, rise = 0, shade = 1, mx = 0 } = wear;
    const ox = (bx + mx + aside + (box.x - 175) * z) * k, oy = (290 + dy + (box.y - 290) * z) * k, ow = box.w * z * k, oh = ow * outfit.height / outfit.width;
    // The person's own changes of the outfit: a wider neck, wider shoulders, or turned a little.
    let plain = null;
    const shaped = (y) => {
      const w0 = Math.ceil(ow), h0 = Math.ceil(oh), side = Math.ceil(ow * 0.4), mid0 = (175 - box.x) * z * k, neckAt = (collar + 8 * z) * k - y;
      if (!plain) { const c = make(w0, h0), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(outfit, 0, 0, ow, oh); plain = g.getImageData(0, 0, w0, h0); }
      const c = make(w0 + side * 2, h0 + Math.ceil(90 * k)), g = c.getContext('2d'), out = g.createImageData(c.width, c.height);
      widenRows(plain, out, side, mid0, (v) => { const m = between((v - neckAt) / (62 * z * k), 0, 1); return open + (wide - open) * m * m * (3 - 2 * m); }); g.putImageData(out, 0, 0);
      o.clearRect(0, 0, W, H); o.save(); o.imageSmoothingQuality = 'high'; o.translate(ox + mid0, collar * k); o.rotate(turn * Math.PI / 180); o.drawImage(c, -mid0 - side, y - collar * k); o.restore();
    };
    const lay = (y) => { if (turn || open !== 1 || wide !== 1) { shaped(y); return; } o.clearRect(0, 0, W, H); o.drawImage(outfit, ox, y, ow, oh); if (y + oh < H) o.drawImage(outfit, 0, outfit.height - 8, outfit.width, 6, ox, y + oh - 2, ow, H - y - oh + 4); };
    lay(oy);
    // Skin is never made up. So the outfit goes up until its opening shows only the person's own neck.
    // What was decided for the photo on screen (fit) also counts for the page and the shared file, so all of them are the same.
    const seat0 = () => { const c = o.getImageData(0, 0, W, H).data, at0 = { bx, chin, throat, k }; return neckFit(c, W, H, reach, at0) || (robe ? null : chinFit(c, W, H, at0)); }, sits = fit === undefined ? seat0() : fit;
    canvas.fits = sits !== null; canvas.fit = sits;
    if (!sits) { ctx.drawImage(person, 0, 0); return canvas; }
    // A higher collar closes the opening further; it never opens it over a place without skin.
    const seat = rise ? { ...sits, close: between(sits.close * (1 - rise * 0.6), 0.14, 1) } : sits, { lift } = seat, closed = seat.close < 0.995;
    if (lift) lay(oy - lift * k);
    if (closed) { const all = o.getImageData(0, 0, W, H); closeCollar(all.data, W, H, seat, { bx, throat, k }); o.putImageData(all, 0, 0); }
    p.putImageData(im, 0, 0);
    // A darker photo gets a darker outfit, so both seem to stand in the same light.
    const shine = skin[0] * 0.3 + skin[1] * 0.59 + skin[2] * 0.11, dim = Math.max(0, Math.min(0.05, (120 - shine) / 800));
    if (dim) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = `rgba(12,10,16,${dim})`; o.fillRect(0, 0, W, H); }
    // Light from one side of the face falls on the same side of the cloth.
    const bright = (x) => { const c = at(mid + x, crown + headH * 0.68, 8); return c ? c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 : shine; };
    const left = bright(-half * 0.55), right = bright(half * 0.55), lean = Math.max(-0.17, Math.min(0.17, (left - right) / (left + right + 1) * 0.75));
    if (Math.abs(lean) > 0.03) {
      const side = o.createLinearGradient(0, 0, W, 0), dark = `rgba(8,8,14,${Math.abs(lean).toFixed(3)})`;
      side.addColorStop(lean > 0 ? 1 : 0, dark); side.addColorStop(0.5, `rgba(8,8,14,${(Math.abs(lean) * 0.3).toFixed(3)})`); side.addColorStop(lean > 0 ? 0 : 1, 'rgba(8,8,14,0)');
      o.globalCompositeOperation = 'source-atop'; o.fillStyle = side; o.fillRect(0, 0, W, H);
    }
    // The chin keeps some light from the cloth right below it, so the outfit does not look laid on top of the photo.
    const under0 = o.createRadialGradient(mid * k, (chin - 4) * k, throat * 0.35 * k, mid * k, (chin + 6) * k, throat * 1.9 * k);
    under0.addColorStop(0, `rgba(40,30,28,${0.1 * shade})`); under0.addColorStop(0.5, `rgba(40,30,28,${0.045 * shade})`); under0.addColorStop(1, 'rgba(40,30,28,0)');
    o.globalCompositeOperation = 'source-atop'; o.fillStyle = under0; o.fillRect(0, 0, W, H); o.globalCompositeOperation = 'source-over';
    // The back of the collar, behind the neck: without it the wall would show between the neck and the collar.
    if (!robe || closed) {
      const od = o.getImageData(0, 0, W, H).data, tip = (d0) => { let best = null; for (let u = 35; u <= 52; u += 1) { const x = Math.round((bx + d0 * u * z) * k); if (x < 0 || x >= W) continue; for (let y = Math.max(0, Math.round((collar - lift - 30 * z) * k)); y < H; y += 1) if (od[(y * W + x) * 4 + 3] > 200) { if (!best || y < best[1]) best = [x, y]; break; } } return best; }, l = tip(-1), r = tip(1);
      if (l && r) {
        const c = [l, r].map((q) => patchColor(od, W, H, q[0], q[1] + 9 * z * k, 3 * k)).filter(Boolean).sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])[0] || [205, 206, 210], low = Math.max(l[1], r[1]) + 40 * z * k, top0 = Math.min(l[1], r[1]);
        const g = p.createLinearGradient(0, top0, 0, low); g.addColorStop(0, `rgb(${c.map((v) => Math.round(v * 0.95))})`); g.addColorStop(1, `rgb(${c.map((v) => Math.round(v * 0.78))})`);
        p.save(); p.globalCompositeOperation = 'destination-over'; p.fillStyle = g; p.beginPath(); p.moveTo(l[0], l[1] + 1); p.quadraticCurveTo((l[0] + r[0]) / 2, top0 - 5 * z * k, r[0], r[1] + 1); p.lineTo(r[0] + 9 * z * k, low); p.lineTo(l[0] - 9 * z * k, low); p.closePath(); p.fill(); p.restore();
      }
    }
    const faceOnly = make(W, H); if (jaw) faceOnly.getContext('2d').drawImage(person, 0, 0);
    // Soft shadow of the collar on the neck.
    p.save(); p.globalCompositeOperation = 'source-atop'; p.shadowColor = `rgba(40,18,8,${Math.min(0.8, 0.38 * shade)})`; p.shadowBlur = 6 * k; p.shadowOffsetX = W * 2; p.shadowOffsetY = -1 * k; p.drawImage(wearing, -W * 2, 0); p.restore();
    p.drawImage(wearing, 0, 0);
    // A high collar stands behind the jaw, never on the face.
    if (jaw) { p.save(); p.beginPath(); jaw.forEach(([x, y], n) => p[n ? 'lineTo' : 'moveTo'](x * k, Math.min(y, chin - 1) * k)); p.closePath(); p.clip(); p.drawImage(faceOnly, 0, 0); p.restore(); }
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
