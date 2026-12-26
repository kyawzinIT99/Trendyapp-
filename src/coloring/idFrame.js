// Makes any chosen photo look like one taken with the oval: the largest face, upright, in the middle, with room around it.
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const sizeOf = (img) => [img.naturalWidth || img.width, img.naturalHeight || img.height];
const part = (img, x, y, w, h, max) => { const k = Math.min(1, max / Math.max(w, h)), c = canvasOf(w * k, h * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height); return [c, w / c.width]; };

/** What to cut out. face = { jaw, chin, brow, eyes } in photo pixels. The answer is in a turned frame with its zero at the middle of the face. */
export function frameBox(face, w, h) {
  const { jaw, chin, brow, eyes } = face, last = jaw[jaw.length - 1];
  let turn = Math.atan2(eyes[1][1] - eyes[0][1], eyes[1][0] - eyes[0][0]);
  if (Math.abs(turn) < 0.018) turn = 0;
  const cx = (jaw[0][0] + last[0]) / 2, cy = (jaw[0][1] + last[1]) / 2, c = Math.cos(turn), s = Math.sin(turn);
  const down = (p) => -(p[0] - cx) * s + (p[1] - cy) * c, end = down(chin), head = 1.36 * Math.hypot(chin[0] - brow[0], chin[1] - brow[1]);
  // How far the photo goes in one direction from the face.
  const reach = (dx, dy) => Math.max(1, Math.min(dx > 1e-6 ? (w - cx) / dx : dx < -1e-6 ? -cx / dx : Infinity, dy > 1e-6 ? (h - cy) / dy : dy < -1e-6 ? -cy / dy : Infinity));
  const left = Math.min(1.45 * head, reach(-c, -s)), right = Math.min(1.45 * head, reach(c, s)), up = Math.min(1.75 * head - end, reach(s, -c)), low = Math.min(end + 1.3 * head, reach(-s, c));
  return { turn, cx, cy, left, right, up, low, head };
}
/** Is a point of the cut-out (from 0 to 1 on both sides) really part of the photo, and not an empty corner? */
export function insidePhoto(box, w, h, u, v) {
  const x = -box.left + u * (box.left + box.right), y = -box.up + v * (box.up + box.low), c = Math.cos(box.turn), s = Math.sin(box.turn);
  const px = box.cx + x * c - y * s, py = box.cy + x * s + y * c;
  return px >= -1 && py >= -1 && px <= w + 1 && py <= h + 1;
}

const shift = (f, k, x, y) => { const at = (p) => [p[0] * k + x, p[1] * k + y]; return { score: f.score, jaw: f.jaw.map(at), chin: at(f.chin), brow: at(f.brow), eyes: f.eyes.map(at) }; };
const wideOf = (f) => Math.hypot(f.jaw[f.jaw.length - 1][0] - f.jaw[0][0], f.jaw[f.jaw.length - 1][1] - f.jaw[0][1]);
async function look(img, points, x, y, a, b) {
  const [w, h] = sizeOf(img), [c, k] = part(img, x, y, a, b, 1000), f = await points(c);
  if (!f) return null;
  // A second look from near makes a small face exact, and shows that it really is a face.
  const far = shift(f, k, x, y), side = Math.min(wideOf(far) * 3.2, Math.max(w, h)), mx = (far.brow[0] + far.chin[0]) / 2, my = (far.brow[1] + far.chin[1]) / 2;
  const nx = Math.max(0, mx - side / 2), ny = Math.max(0, my - side / 2), nw = Math.min(w, mx + side / 2) - nx, nh = Math.min(h, my + side / 2) - ny;
  if (nw < 20 || nh < 20) return null;
  const [d, m] = part(img, nx, ny, nw, nh, 700), g = await points(d);
  return g ? shift(g, m, nx, ny) : null;
}
/** A hand or a pattern is a face only with doubt: then every other way to see the photo is tried, and the surest face wins. */
async function findFace(img, points) {
  const [w, h] = sizeOf(img), better = (a, b) => (b && (!a || b.score > a.score + 0.03) ? b : a);
  let best = await look(img, points, 0, 0, w, h);
  if (best?.score > 0.8) return best;
  // A person far away: look at smaller parts, the middle first.
  for (const [x, y] of [[0.25, 0.1], [0.25, 0.35], [0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) { best = better(best, await look(img, points, x * w, y * h, w / 2, h / 2)); if (best?.score > 0.8) return best; }
  return best;
}
/** Null when nobody is found. */
export async function framePhoto(img, points, max = 2400) {
  let [w, h] = sizeOf(img), from = img, face = await findFace(img, points);
  for (const q of face?.score > 0.8 ? [] : [1, 3, 2]) {
    // A photo that lies on its side.
    const [small] = part(img, 0, 0, sizeOf(img)[0], sizeOf(img)[1], max), c = q === 2 ? canvasOf(small.width, small.height) : canvasOf(small.height, small.width), g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2); g.rotate(q * Math.PI / 2); g.drawImage(small, -small.width / 2, -small.height / 2);
    const f = await look(c, points, 0, 0, c.width, c.height);
    if (f && (!face || f.score > face.score + 0.03)) { from = c; [w, h] = [c.width, c.height]; face = f; if (f.score > 0.8) break; }
  }
  if (!face) return null;
  const box = frameBox(face, w, h), bw = box.left + box.right, bh = box.up + box.low, k = Math.min(1, max / Math.max(bw, bh)), out = canvasOf(bw * k, bh * k), g = out.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.scale(out.width / bw, out.height / bh); g.translate(box.left, box.up); g.rotate(-box.turn); g.translate(-box.cx, -box.cy);
  // Corners that a turned photo cannot fill go on with the colours of its edge.
  if (box.turn) { const e = Math.max(w, h) * 0.4; g.drawImage(from, 0, h - 2, w, 1, 0, h - 2, w, e); g.drawImage(from, 0, 1, w, 1, 0, 2 - e, w, e); g.drawImage(from, 1, 0, 1, h, 2 - e, 0, e, h); g.drawImage(from, w - 2, 0, 1, h, w - 2, 0, e, h); }
  g.drawImage(from, 0, 0);
  return { photo: out, inside: (u, v) => insidePhoto(box, w, h, u, v), turn: box.turn };
}
