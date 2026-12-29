import { frameBox, insidePhoto } from '../src/coloring/idFrame.js';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { along, faceShape, steps } from '../src/coloring/idEdit.js';
import { chinFit, FRAME, ID_PAPERS, ID_SIZES, autoPlace, autoWear, coversFrame, findHead, frameWidth, headGuide, idSheet, evenLight, joinMasks, jpegDpi, lightCurve, measureFace, mendFace, zoomPlace, tooClose, softEdge, widenRows, clothesEdge, neckFit, closeCollar, hangingHair, neckSide, shirtLine, smoothNeck } from '../src/coloring/idPhoto.js';
import { shopSheet } from '../src/coloring/idShop.js';
import { OVAL, cameraCrop, faceLight, headFromPoints, alignCrop, alignStart, guideHint, neckShare, steadyHint, NECK_MIN } from '../src/coloring/idGuide.js';
import { CLOTH, COLOURS, LOOKS, OUTFITS, clothOf, dye, lookKey } from '../src/coloring/idOutfits.js';

test('every sheet keeps the true size, stays on the paper and never overlaps', () => {
  for (const size of Object.keys(ID_SIZES)) for (const paper of Object.keys(ID_PAPERS)) for (const n of [1, 4, 8, 0]) {
    const s = idSheet(size, paper, n);
    assert.ok(s.boxes.length > 0 && (!n || s.boxes.length <= n));
    s.boxes.forEach((b, i) => {
      assert.equal(b.w, ID_SIZES[size].w); assert.equal(b.h, ID_SIZES[size].h);
      assert.ok(b.x >= 2.99 && b.y >= 2.99 && b.x + b.w <= s.w - 2.99 && b.y + b.h <= s.h - 2.99, `${size} ${paper}`);
      for (const c of s.boxes.slice(i + 1)) assert.ok(c.x >= b.x + b.w + 1.99 || c.y >= b.y + b.h + 1.99 || b.x >= c.x + c.w + 1.99);
    });
  }
  assert.equal(idSheet('35x45', 'photo').boxes.length, 8);
  assert.equal(idSheet('35x45', 'a4').boxes.length, 30);
});
test('visa heads are inside the published limits', () => {
  const tall = (s) => ID_SIZES[s].head[1] - ID_SIZES[s].head[0];
  assert.ok(tall('35x45') >= 29 && tall('35x45') <= 34);
  assert.ok(tall('2x2in') >= 25 && tall('2x2in') <= 35);
});
const person = (w, h, { cx, top, head, neck, shoulders }) => {
  const m = new Uint8Array(w * h), hh = head * 1.35;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const dx = Math.abs(x - cx), e = (dx / (head / 2)) ** 2 + ((y - top - hh / 2) / (hh / 2)) ** 2 <= 1;
    const n = dx <= neck / 2 && y > top + hh * 0.7 && y < top + hh * 1.25, b = y >= top + hh * 1.2 && dx <= Math.min(shoulders / 2, neck / 2 + (y - top - hh * 1.2) * 3);
    if (e || n || b) m[y * w + x] = 255;
  }
  return m;
};
test('the head is found and put on the guide', () => {
  for (const p of [{ cx: 150, top: 60, head: 100, neck: 55, shoulders: 260 }, { cx: 210, top: 20, head: 70, neck: 40, shoulders: 200 }]) {
    const f = findHead(person(360, 480, p), 360, 480);
    assert.ok(Math.abs(f.cx - p.cx) < 3 && Math.abs(f.top - p.top) < 3 && Math.abs(f.chin - p.top - p.head * 1.35) < p.head * 0.12, JSON.stringify(f));
    for (const kind of ['visa', 'job']) for (const size of Object.keys(ID_SIZES)) {
      const at = autoPlace(f, size, kind), [a, b] = headGuide(size, kind);
      assert.ok(Math.abs(f.top * at.s + at.y - a) < 0.01 && Math.abs(f.chin * at.s + at.y - b) < 0.01 && Math.abs(f.cx * at.s + at.x - frameWidth(size) / 2) < 0.01);
      const z = zoomPlace(at, 1.3, size, kind); assert.ok(Math.abs(f.cx * z.s + z.x - frameWidth(size) / 2) < 0.01);
    }
  }
  assert.equal(findHead(new Uint8Array(100 * 100), 100, 100), null);
});
test('a photo that leaves a gap is noticed', () => {
  assert.ok(coversFrame({ s: 1, x: 0, y: 0 }, 350, FRAME, '35x45'));
  assert.ok(!coversFrame({ s: 1, x: 5, y: 0 }, 350, FRAME, '35x45'));
});
test('saved photos carry their print size', () => {
  const j = jpegDpi(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1]), 300);
  assert.deepEqual([...j.slice(13, 18)], [1, 1, 44, 1, 44]);
  assert.equal(new Set(LOOKS.map(lookKey)).size, 8);
});
test('all words exist in six languages', async () => {
  const { WORDS, tId } = await import('../src/coloring/idPhotoWords.js');
  for (const [key, list] of Object.entries(WORDS)) { assert.equal(list.length, 6, key); assert.ok(list.every((w) => w.trim()), key); }
  assert.equal(tId('ja', 'count', { n: 8 }), 'このページに8枚'); assert.equal(tId('xx', 'close'), 'Close');
});
// A job photo puts the chin 20 lower than the outfits were drawn for, and the head is 248 / 214 as big.
const LOW = 20, BIG = 248 / 214;
test('an outfit follows the neck and shoulders, within small limits', () => {
  const f = findHead(person(360, 480, { cx: 150, top: 60, head: 100, neck: 55, shoulders: 260 }), 360, 480), at = autoPlace(f, '35x45', 'job'), w = autoWear(f, at);
  assert.ok(f.shoulder > f.chin && Math.abs(w.dx) < 1.5 && w.dy >= LOW - 14 * BIG && w.dy <= LOW + 36 * BIG && w.scale >= 0.75 && w.scale <= 1.6, JSON.stringify([f, w]));
  const lean = autoWear({ ...f, neckX: f.cx + 9 }, at); assert.ok(lean.dx > w.dx + 3 && lean.dx <= 14);
  const plain = autoWear({ ...f, neckX: null, shoulder: null }, at); assert.ok(Math.abs(plain.dy - LOW) < 0.01 && Math.abs(plain.dx) < 0.01);
});
test('the collar follows a short and a long neck', () => {
  const f = findHead(person(360, 480, { cx: 150, top: 60, head: 100, neck: 55, shoulders: 260 }), 360, 480), at = autoPlace(f, '35x45', 'job'), dy = (more) => autoWear({ ...f, shoulder: f.shoulder + more }, at).dy;
  assert.ok(dy(-6) < dy(0) && dy(0) < dy(6) && Math.abs(dy(-200) - LOW + 14 * BIG) < 0.01 && Math.abs(dy(200) - LOW - 36 * BIG) < 0.01);
});
test('brighter light keeps black, white and the order of tones', () => {
  assert.deepEqual([...lightCurve(0)].filter((v, i) => v !== i), []);
  const c = lightCurve(1); assert.equal(c[0], 0); assert.equal(c[255], 255); assert.ok(c[90] > 100 && c.every((v, i) => !i || v >= c[i - 1]));
});
test('the camera gives the right hint', () => {
  const at = (o) => { const top = 400 * OVAL.top, tall = 400 * OVAL.height; return { top, chin: top + tall, cx: 150, head: tall / 1.35, ...o }; };
  assert.equal(guideHint(null, 300, 400), 'cam_face'); assert.equal(guideHint(at(), 300, 400), 'cam_good');
  assert.equal(guideHint(at({ cx: 90 }), 300, 400), 'cam_middle'); assert.equal(guideHint(at({ top: 100, chin: 200 }), 300, 400), 'cam_closer');
  assert.equal(guideHint(at({ top: 30, chin: 300 }), 300, 400), 'cam_back'); assert.equal(guideHint(at(), 300, 400, 30), 'cam_light');
  assert.equal(faceLight(new Uint8Array(300 * 400 * 4).fill(200), 300, 400, at()), 200);
});
test('the camera guide is easy, and does not jump', () => {
  const top = 400 * OVAL.top, tall = 400 * OVAL.height, mid = top + tall / 2, at = (size, x = 0, y = 0) => ({ top: mid + y - tall * size / 2, chin: mid + y + tall * size / 2, cx: 150 + x, head: 130 });
  for (const f of [at(0.65), at(1.3), at(1, 30, 30), at(0.8, -30, -20)]) assert.equal(guideHint(f, 300, 400), 'cam_good');
  assert.equal(guideHint(at(1), 300, 400, 42), 'cam_good', 'dark skin in good light');
  const edge = at(1, 45); assert.equal(guideHint(edge, 300, 400), 'cam_middle'); assert.equal(guideHint(edge, 300, 400, 128, true), 'cam_good');
  let s = { hint: 'cam_good', seen: 'cam_good', times: 3 }; s = steadyHint(s, 'cam_closer'); assert.equal(s.hint, 'cam_good'); s = steadyHint(s, 'cam_closer'); assert.equal(s.hint, 'cam_closer'); assert.equal(steadyHint(s, 'cam_good').hint, 'cam_good');
});
test('new colours change only their own part of the outfit', () => {
  const pixels = () => Uint8ClampedArray.from([31, 40, 72, 255, 230, 232, 236, 255, 40, 41, 46, 255, 9, 9, 9, 0]), parts = Uint8ClampedArray.from([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 0, 0, 255]);
  const d = pixels(); dye(d, parts, { jacket: 'navy', shirt: 'white', tie: 'black' }, CLOTH.navy); assert.deepEqual(d, pixels());
  dye(d, parts, { jacket: 'navy', shirt: 'blue', tie: 'red' }, CLOTH.navy);
  assert.deepEqual([...d.slice(0, 4)], [31, 40, 72, 255]); assert.ok(d[4] < d[6]); assert.ok(d[8] > d[9] * 2); assert.deepEqual([...d.slice(12)], [9, 9, 9, 0]);
});
test('every outfit has a photo and every colour exists', () => {
  for (const [style, parts] of Object.entries(OUTFITS)) for (const jacket of Object.keys(COLOURS.jacket)) { const c = CLOTH[clothOf({ style, jacket })]; assert.ok(c); parts.forEach((p) => assert.ok(COLOURS[p][c.own[p]], p)); }
  for (const look of LOOKS) OUTFITS[look.style].forEach((p) => assert.ok(COLOURS[p][look[p]], look[p]));
});
test('real face points give the true chin, and shoulders beside the jaw count as a short neck', () => {
  const jaw = Array.from({ length: 21 }, (_, i) => { const a = Math.PI * i / 20; return [150 - 50 * Math.cos(a), 150 + 70 * Math.sin(a)]; });
  const points = { jaw, chin: [150, 220], brow: [150, 100], mouthY: 190, eyes: [[125, 145], [175, 145]] }, rough = { top: 60, chin: 190, cx: 150, head: 110, neck: 66, neckX: null, shoulder: null };
  const f = measureFace(rough, points, (y) => (y > 200 ? 260 : 90)); assert.ok(f.chin > 219 && f.chin < 224 && f.shoulder > 199 && f.shoulder < 203 && f.cx === 150);
  const at = autoPlace(f, '35x45', 'job'), w = autoWear(f, at); assert.ok(Math.abs(w.dy - LOW + 14 * BIG) < 0.5);
  const moved = autoWear(f, { ...at, x: at.x + 9, y: at.y - 20 }); assert.ok(Math.abs(moved.dx - w.dx - 9) < 0.01 && Math.abs(moved.dy - w.dy + 20) < 0.01);
  assert.equal(measureFace(rough, null), rough);
});
test('the ears come back when the rough cut-out lost them, and the wall beside them does not', () => {
  const w = 300, h = 300, rgba = new Uint8ClampedArray(w * h * 4), lost = new Uint8Array(w * h), i = (x, y) => y * w + x;
  const skinAt = (x, y) => Math.hypot((x - 150) / 60, (y - 150) / 80) < 1, earAt = (x, y) => Math.hypot((x - (x < 150 ? 88 : 212)) / 9, (y - 150) / 20) < 1;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { rgba.set(skinAt(x, y) || earAt(x, y) ? [170, 115, 85, 255] : [205, 200, 190, 255], i(x, y) * 4); lost[i(x, y)] = skinAt(x, y) ? 255 : 0; }
  const jaw = Array.from({ length: 21 }, (_, n) => { const a = Math.PI * n / 20; return [150 - 58 * Math.cos(a), 140 + 90 * Math.sin(a)]; });
  const points = { jaw, chin: [150, 230], brow: [150, 90], mouthY: 190, eyes: [[125, 140], [175, 140]] }, out = mendFace(rgba, lost, w, h, points);
  assert.equal(lost[i(84, 150)], 0); assert.ok(out[i(84, 150)] > 200 && out[i(216, 150)] > 200); assert.equal(out[i(74, 150)], 0); assert.equal(out[i(150, 40)], 0);
  for (let n = 0; n < rgba.length; n += 4) if (!skinAt((n / 4) % w, Math.floor(n / 4 / w))) rgba.set([170, 115, 85, 255], n);
  assert.equal(mendFace(rgba, lost, w, h, points)[i(76, 150)], 0); // a wall of skin colour is left alone
});
test('the finer look at the head joins the whole photo without a border', () => {
  const out = joinMasks(new Uint8Array(100 * 100).fill(0), 100, 100, new Uint8Array(32 * 32).fill(255), 32, 20, 20, 60);
  assert.equal(out[50 * 100 + 50], 255); assert.ok(out[50 * 100 + 21] < 60); assert.equal(out[50 * 100 + 10], 0);
});
test('natural light takes away lamp colour and shadow, keeps dark and fair skin apart and leaves good light alone', () => {
  const W = 200, H = 260, face = { cx: 100, chin: 200, top: 40, wide: 100, eyeY: 110, mouthY: 165 };
  const paint = (l, r) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (Math.hypot((x - 100) / 55, (y - 120) / 82) < 1) d.set([0, 1, 2].map((n) => l[n] + (r[n] - l[n]) * x / W).concat(255), (y * W + x) * 4); return d; };
  const at = (d, x) => [...d.slice((140 * W + x) * 4, (140 * W + x) * 4 + 3)], lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const lamp = paint([120, 70, 38], [190, 125, 85]), l0 = at(lamp, 65), r0 = at(lamp, 135); assert.ok(evenLight(lamp, W, H, face)); const l1 = at(lamp, 65), r1 = at(lamp, 135);
  assert.ok(l1[1] / l1[2] < l0[1] / l0[2] - 0.1); assert.ok(lum(r1) - lum(l1) < (lum(r0) - lum(l0)) * 0.95); assert.ok(lum(l1) > lum(l0) && l1[0] > l1[1] && l1[1] > l1[2]);
  const good = paint([200, 150, 125], [200, 150, 125]), before = at(good, 100); evenLight(good, W, H, face); at(good, 100).forEach((v, n) => assert.ok(Math.abs(v - before[n]) < 6));
  const dark = paint([95, 68, 56], [95, 68, 56]); evenLight(dark, W, H, face); const k = lum(at(dark, 100)) / lum([95, 68, 56]); assert.ok(k > 1.05 && k < 1.32);
});
test('a chosen photo is turned upright and cut around the face', () => {
  const a = 0.25, turn = (x, y) => [500 + x * Math.cos(a) - y * Math.sin(a), 600 + x * Math.sin(a) + y * Math.cos(a)];
  const jaw = Array.from({ length: 21 }, (_, n) => { const q = Math.PI * n / 20; return turn(-70 * Math.cos(q), 95 * Math.sin(q)); }), face = { jaw, chin: turn(0, 95), brow: turn(0, -85), eyes: [turn(-35, -20), turn(35, -20)] };
  const box = frameBox(face, 1000, 1400); assert.ok(Math.abs(box.turn - a) < 0.001 && Math.abs(box.cx - 500) < 0.01 && Math.abs(box.head - 1.36 * 180) < 0.1);
  assert.ok(Math.abs(box.left - box.right) < 1 && box.up > box.head && box.low > box.head * 1.2);
  assert.ok(insidePhoto(box, 1000, 1400, 0.5, 0.5)); const near = frameBox(face, 1000, 780); assert.ok(near.low < box.low); assert.ok(!insidePhoto(near, 1000, 780, 1, 1));
});
test('a chosen photo starts in the frame of the camera, and moving it cuts out what the frame shows', () => {
  const face = { top: 500, chin: 900, cx: 700 }, at = alignStart(1400, 2000, face);
  assert.equal(guideHint({ top: face.top * at.s + at.y, chin: face.chin * at.s + at.y, cx: face.cx * at.s + at.x }, 300, 400), 'cam_good');
  const cut = alignCrop(at, 1400, 2000); assert.ok(cut.x >= 0 && cut.y >= 0 && cut.x + cut.w <= 1400 && cut.y + cut.h <= 2000);
  assert.ok(Math.abs(cut.oval.top + cut.y - 500) < 1 && Math.abs(cut.oval.chin + cut.y - 900) < 1 && Math.abs(cut.oval.cx + cut.x - 700) < 1);
  const plain = alignStart(1000, 1000, null); assert.ok(plain.x <= 0 && plain.y <= 0 && plain.x + 1000 * plain.s >= 300 && plain.y + 1000 * plain.s >= 400);
  assert.equal(alignCrop({ s: 1, x: 900, y: 0 }, 500, 500), null);
});
test('a photo from very near, with the ears hidden, gets a tip', () => {
  const points = { eyes: [[80, 100], [120, 100]], mouthY: 160 };
  assert.equal(tooClose(points, 100, () => 103), true); assert.equal(tooClose(points, 100, () => 116), false); assert.equal(tooClose(points, 100, () => 148), false);
});
test('a soft cut-out keeps single hairs and takes the wall out of their colour', () => {
  const w = 120, h = 80, hair = [30, 24, 22], wall = [210, 205, 190], d = new Uint8ClampedArray(w * h * 4), rim = new Uint8ClampedArray(w * h * 4);
  // Hair on the left, wall on the right, and one half-covered hair that sticks out 5 pixels past the first cut-out.
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const part = x < 60 ? 1 : y === 40 && x < 65 ? 0.6 : 0; d.set([0, 1, 2].map((c) => hair[c] * part + wall[c] * (1 - part)), (y * w + x) * 4); d[(y * w + x) * 4 + 3] = x < 60 ? 255 : 0; }
  assert.ok(softEdge(d, w, h, 500, rim) > 50); const at = (x, y) => [...d.slice((y * w + x) * 4, (y * w + x) * 4 + 4)];
  assert.ok(at(62, 40)[3] > 90 && at(62, 40)[3] < 230, `single hair ${at(62, 40)}`); assert.ok(at(62, 40)[0] < 90, 'no wall colour in it');
  assert.equal(at(62, 20)[3], 0); assert.equal(at(20, 20)[3], 255); assert.deepEqual(at(20, 20).slice(0, 3), hair); assert.equal(at(110, 40)[3], 0);
});
test('every step by hand can be undone and done again', () => {
  let s = steps.start('a'); s = steps.add(s, 'b'); s = steps.add(s, 'c'); s = steps.undo(s); assert.equal(s.now, 'b'); s = steps.redo(s); assert.equal(s.now, 'c');
  s = steps.undo(steps.undo(steps.undo(s))); assert.equal(s.now, 'a'); s = steps.add(s, 'd'); assert.deepEqual(s.next, []); assert.equal(steps.swap(s, 'e').past.length, 1);
  for (let n = 0; n < 100; n += 1) s = steps.add(s, n); assert.equal(s.past.length, 60);
  const line = along([[0, 0], [30, 0]], 10); assert.deepEqual(line.at(-1), [30, 0]); assert.ok(line.every((p, i) => !i || p[0] - line[i - 1][0] <= 2.21)); assert.equal(along([[5, 5]], 3).length, 1);
});
test('a shop page holds several customers in their true sizes, without touching', () => {
  for (const paper of Object.keys(ID_PAPERS)) for (const items of [[{ size: '35x45', qty: 4 }, { size: '35x45', qty: 4 }], [{ size: '25x30', qty: 4 }, { size: '35x45', qty: 2 }], [{ size: '30x40', qty: 1 }, { size: '40x60', qty: 1 }, { size: '35x45', qty: 1 }]]) {
    const p = shopSheet(items, paper); assert.ok(p, paper + JSON.stringify(items)); assert.equal(p.boxes.length, items.reduce((n, x) => n + x.qty, 0));
    items.forEach((x, who) => { const mine = p.boxes.filter((b) => b.who === who); assert.equal(mine.length, x.qty); assert.ok(mine.every((b) => b.w === ID_SIZES[x.size].w && b.h === ID_SIZES[x.size].h)); });
    p.boxes.forEach((a, i) => { assert.ok(a.x >= 2.99 && a.y >= 2.99 && a.x + a.w <= p.w - 2.99 && a.y + a.h <= p.h - 2.99); p.boxes.slice(i + 1).forEach((b) => assert.ok(a.x + a.w + 1.99 <= b.x || b.x + b.w + 1.99 <= a.x || a.y + a.h + 1.99 <= b.y || b.y + b.h + 1.99 <= a.y)); });
  }
  // As many as the page for one customer, and no more.
  for (const paper of Object.keys(ID_PAPERS)) for (const size of Object.keys(ID_SIZES)) { const most = idSheet(size, paper).boxes.length; assert.ok(shopSheet([{ size, qty: most }], paper)); assert.equal(shopSheet([{ size, qty: most + 1 }], paper), null); }
});
test('an outfit comes to the real neck, and closes its collar when little neck shows', () => {
  const w = 200, h = 300, chin = 100, at = { bx: 100, chin, throat: 40, k: 1 }, make = () => { const c = new Uint8ClampedArray(w * h * 4); for (let x = 0; x < w; x += 1) for (let y = 150 - Math.abs(x - 100); y < h; y += 1) if (y >= 0) c.set([90, 90, 90, 255], (y * w + x) * 4); return c; };
  const neck = (end) => new Map(Array.from({ length: 100 }, (_, i) => [50 + i, end])), top = (c, x) => { let y = 0; while (c[(y * w + x) * 4 + 3] < 128) y += 1; return y; };
  const free = neckFit(make(), w, h, neck(170), at); assert.equal(free.lift, 0); assert.equal(free.close, 1);
  for (const end of [108, 115, 130]) {
    const sits = neckFit(make(), w, h, neck(end), at); assert.ok(sits.lift <= 14 && sits.close < 1, String(end));
    // The outfit already moved up by `lift`, then its opening closes.
    const c = new Uint8ClampedArray(w * h * 4), from = make(), up = Math.round(sits.lift); c.set(from.subarray(up * w * 4)); for (let i = (h - up) * w * 4; i < c.length; i += 1) c[i] = i % 4 === 3 ? 255 : 90;
    closeCollar(c, w, h, sits, at); for (let x = 78; x <= 122; x += 4) assert.ok(top(c, x) <= end, `${end} ${x} ${top(c, x)}`);
    assert.ok(top(c, 100) > chin, 'some neck shows');
  }
  assert.equal(neckFit(make(), w, h, neck(101), at), null); assert.equal(neckFit(make(), w, h, new Map(), at), null);
});
test('hair stays when it hangs from the head, and loose dark spots on clothes do not', () => {
  const w = 20, rows = 20, dark = (i) => { const x = i % w, y = Math.floor(i / w); return (x < 4 && y < 15) || (x > 14 && y > 5 && y < 9); };
  const m = hangingHair(w, rows, dark, (x) => x < 6 || x > 13); assert.equal(m[14 * w + 2], 1); assert.equal(m[16 * w + 2], 0); assert.equal(m[7 * w + 17], 0);
});
test('shoulder skin is not neck, and a real neck is never made slimmer', () => {
  const wall = [0, 2, 4, 6, 8, 10].map((y) => [y, 50, true]); assert.equal(neckSide(wall, 52), null, 'the side of the neck is seen'); assert.equal(neckSide([], 52), null);
  const open = [[0, 50, true], [2, 51, true], [4, 60, false], [6, 72, false], [8, 77, false]], side = neckSide(open, 52);
  assert.ok(side(0) >= 50 && side(0) <= 52); assert.ok(side(40) > side(0) && side(40) < 56);
  assert.equal(neckSide([[0, 40, true], [2, 41, false], [4, 42, false]], 52), null, 'a slim neck between hair or cloth stays as it is');
});
test('a shirt in the colour of skin ends the neck', () => {
  const line = shirtLine((x, y) => (y < 30 ? 0.42 : 0.52), 40, 70), n = line.list[line.half]; assert.ok(n > 25 && n < 31);
  assert.equal(shirtLine(() => 0.42, 40, 70).list[3], Infinity);
});
test('the Remove brush keeps away from the face, but reaches everything beside it', () => {
  const jaw = [[100, 200], [110, 260], [150, 300], [190, 260], [200, 200]], ring = faceShape({ jaw, eyeY: 190, mouthY: 260 });
  assert.equal(ring.length, 7); assert.ok(ring.every(([x, y]) => x > 100 && x < 200 && y < 300 && y > 155)); assert.equal(faceShape(null), null); assert.equal(faceShape({ top: 1 }), null);
});
test('the outfit gets wider around its middle, row by row, and clean at the border', () => {
  const pic = (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), from = pic(20, 6), out = pic(40, 9);
  for (let y = 0; y < 6; y += 1) for (let x = 5; x < 15; x += 1) from.data.set([200, 10, 30, 255], (y * 20 + x) * 4);
  widenRows(from, out, 10, 10, (y) => (y < 3 ? 1 : 1.5)); const wide = (y) => { let n = 0; for (let x = 0; x < 40; x += 1) n += out.data[(y * 40 + x) * 4 + 3] / 255; return n; };
  assert.ok(Math.abs(wide(1) - 10) < 0.2); assert.ok(Math.abs(wide(4) - 15) < 0.7, `${wide(4)}`); assert.ok(wide(8) > 14, 'goes on below');
  for (let i = 0; i < out.data.length; i += 4) if (out.data[i + 3]) assert.deepEqual([...out.data.slice(i, i + 3)], [200, 10, 30]);
});
test('a white shirt on a white wall gets its real shoulder line, a dark jacket and a busy wall are left alone', () => {
  const w = 390, h = 500, chin = 370, cx = 195, tall = 260, line = (x) => 385 + Math.abs(x - cx) * 0.33;
  const run = (shirt, wall) => {
    const d = new Uint8ClampedArray(w * h * 4), a = new Uint8ClampedArray(w * h), held = new Uint8ClampedArray(w * h); let seed = 7;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      seed = (seed * 16807) % 2147483647; const i = y * w + x, body = y > line(x), v = (body ? shirt : wall(x, y)) + seed % 3 - 1; d.set([v, v, v, 255], i * 4);
      a[i] = y > line(x) + 9 * Math.sin(x / 17) ? 255 : 0; // the first guess is wavy
    }
    const first = a.slice(), n = clothesEdge(d, a, w, h, { chin, cx, tall }, held); let before = 0, after = 0;
    for (let y = 0; y < h; y += 1) for (let x = 20; x < w - 20; x += 1) { const i = y * w + x, real = y > line(x) ? 1 : 0; before += Math.abs(first[i] / 255 - real); after += Math.abs(a[i] / 255 - real); }
    return { n, before, after, same: first.every((v, i) => v === a[i]), held: held.some(Boolean) };
  };
  const white = run(250, () => 233); assert.ok(white.n > 60 && white.held, `${white.n}`); assert.ok(white.after < white.before * 0.4, `${white.before} ${white.after}`);
  assert.ok(run(250, (x) => 226 + x / 40).after < white.before * 0.4, 'also where the light falls off');
  assert.ok(run(40, () => 233).same); assert.ok(run(250, (x, y) => ((x >> 4) + (y >> 4)) % 2 ? 120 : 235).same);
});
test('a suit is never hidden: with no neck to be seen the collar closes under the chin', () => {
  const w = 200, h = 300, chin = 100, at = { bx: 100, chin, throat: 40, k: 1 }, cloth = new Uint8ClampedArray(w * h * 4);
  for (let x = 0; x < w; x += 1) for (let y = 150 - Math.abs(x - 100); y < h; y += 1) if (y >= 0) cloth.set([90, 90, 90, 255], (y * w + x) * 4);
  assert.equal(neckFit(cloth, w, h, new Map(), at), null);
  const sits = chinFit(cloth, w, h, at), up = sits.lift, c = new Uint8ClampedArray(w * h * 4); c.set(cloth.subarray(up * w * 4)); for (let i = (h - up) * w * 4; i < c.length; i += 1) c[i] = i % 4 === 3 ? 255 : 90;
  closeCollar(c, w, h, sits, at);
  for (let x = 75; x <= 125; x += 5) { let y = 0; while (c[(y * w + x) * 4 + 3] < 128) y += 1; assert.ok(y <= chin + 4, `${x} ${y}`); }
});
test('the camera shows the same part of the height on every phone, never outside the picture', () => {
  for (const [w, h] of [[1080, 1920], [1440, 1920], [1200, 1600], [720, 1280], [480, 640], [1920, 1080], [1280, 720], [1000, 1000]]) {
    const c = cameraCrop(w, h); assert.ok(Math.abs(c.w / c.h - 0.75) < 1e-9); assert.ok(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= w + 1e-6 && c.y + c.h <= h + 1e-6); assert.ok(c.zoom >= 1);
    if (h > w) assert.ok(Math.abs(c.h / h - 1 / 1.4) < 0.001, `${w}x${h}`);
    // A head at arm's length is about 0.36 of the height of a phone picture: it must be good.
    if (h > w) { const tall = 0.36 * h / c.h * 400, top = 400 * (OVAL.top + OVAL.height / 2) - tall / 2; assert.equal(guideHint({ top, chin: top + tall, cx: 150, head: tall / 1.35 }, 300, 400), 'cam_good', `${w}x${h}`); }
  }
  const head = headFromPoints({ jaw: [[100, 150], [150, 230], [200, 150]], chin: [150, 230], brow: [150, 110] }); assert.equal(head.cx, 150); assert.ok(Math.abs(head.top - (230 - 1.36 * 120)) < 1e-9); assert.equal(headFromPoints(null), null);
});
test('a selfie is good from 22 to 75 cm, and the picture of the front camera is not made bigger', () => {
  // A phone sees about 1.56 times its distance from top to bottom; a head is about 22 cm tall.
  for (const cm of [22, 25, 30, 35, 40, 50, 60, 75]) {
    const c = cameraCrop(1440, 1920, true); assert.equal(c.zoom, 1); assert.equal(c.h, 1920);
    const tall = 22 / (1.56 * cm) * 400, top = 400 * (OVAL.top + OVAL.height / 2) - tall / 2;
    assert.equal(guideHint({ top: Math.max(0, top), chin: Math.max(0, top) + tall, cx: 150, head: tall / 1.35 }, 300, 400, 128, false, true), 'cam_good', `${cm} cm`);
  }
  assert.equal(guideHint({ top: 5, chin: 345, cx: 150, head: 250 }, 300, 400, 128, false, true), 'cam_back');
});

test('a neck in the shadow of the chin keeps the collar open, and one wrong stripe does not close it', () => {
  // The cloth starts 60 below the chin; the neck can be seen for 70.
  const w = 300, h = 400, chin = 200, cloth = new Uint8ClampedArray(w * h * 4), reach = new Map();
  for (let y = chin + 60; y < h; y += 1) for (let x = 0; x < w; x += 1) cloth[(y * w + x) * 4 + 3] = 255;
  for (let x = 100; x <= 200; x += 1) reach.set(x, chin + 70);
  const open = neckFit(cloth, w, h, reach, { bx: 150, chin, throat: 40, k: 1 });
  assert.ok(open.close > 0.95 && open.lift < 2);
  const code = readFileSync(new URL('../src/coloring/idPhoto.js', import.meta.url), 'utf8');
  assert.match(code, /isShade/); assert.match(code, /found\.slice\(Math\.max\(0, n - span\)/);
});
test('the camera says it is preparing until it has looked once', () => {
  const code = readFileSync(new URL('../src/coloring/IdCamera.jsx', import.meta.url), 'utf8');
  assert.match(code, /useState\('busy'\)/); assert.match(code, /steady = \{ hint: 'busy'/);
  let s = steadyHint({ hint: 'busy', seen: '', times: 0 }, 'cam_face'); assert.equal(s.hint, 'busy'); s = steadyHint(s, 'cam_face'); assert.equal(s.hint, 'cam_face');
});

test('a photo that was taken cannot vanish: one photo for two taps, and only the X closes the window', () => {
  const at = (f) => readFileSync(new URL(`../src/coloring/${f}`, import.meta.url), 'utf8'), cam = at('IdCamera.jsx'), win = at('IdPhotoModal.jsx');
  assert.match(cam, /taken\.current\) return;\n\s+taken\.current = true/);
  assert.doesNotMatch(win, /e\.target === e\.currentTarget/); assert.match(win, /mine !== job\.current\) return/); assert.match(win, /timeStamp < quiet\.current/);
});

test('the camera is only happy with a head that is held straight', () => {
  const at = (down, side = 0) => ({ top: 64, chin: 248, cx: 150, head: 130, down, side });
  for (const d of [0, 6, 11]) assert.equal(guideHint(at(d), 300, 400), 'cam_good');
  assert.equal(guideHint(at(16), 300, 400), 'cam_up'); assert.equal(guideHint(at(25), 300, 400, 128, true, true), 'cam_up');
  assert.equal(guideHint(at(-16), 300, 400), 'cam_down'); assert.equal(guideHint(at(5, 18), 300, 400), 'cam_side'); assert.equal(guideHint(at(5, -18), 300, 400), 'cam_side');
  assert.equal(guideHint(at(14), 300, 400, 128, true), 'cam_good', 'a small move does not spoil it');
  assert.equal(guideHint(at(undefined, undefined), 300, 400), 'cam_good', 'without points only the place counts');
});

test('real numbers from a selfie on a phone: a straight head is good, a nodding head is not', () => {
  // tall, top, down as measured on 29 December 2026, for a person alone at arm's length.
  const at = ([tall, top, down]) => ({ top: top * 320, chin: (top + tall) * 320, cx: 122, head: 90, down, side: -1 });
  for (const m of [[0.42, 0.17, 6], [0.41, 0.19, 8], [0.38, 0.22, 3], [0.36, 0.2, -4], [0.4, 0.18, 2], [0.44, 0.15, 11], [0.6, 0.06, 9]]) for (const held of [false, true]) assert.equal(guideHint(at(m), 240, 320, 100, held, true), 'cam_good', m.join());
  for (const m of [[0.42, 0.2, 17], [0.42, 0.19, 15], [0.41, 0.2, 21]]) for (const held of [false, true]) assert.equal(guideHint(at(m), 240, 320, 90, held, true), 'cam_up', m.join());
  assert.doesNotMatch(readFileSync(new URL('../src/coloring/IdCamera.jsx', import.meta.url), 'utf8'), /cam_neck/);
});
