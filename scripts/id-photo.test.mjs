import { frameBox, insidePhoto } from '../src/coloring/idFrame.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { FRAME, ID_PAPERS, ID_SIZES, autoPlace, autoWear, coversFrame, findHead, frameWidth, headGuide, idSheet, evenLight, joinMasks, jpegDpi, lightFor, lightCurve, measureFace, mendFace, zoomPlace, tooClose, cleanEdge } from '../src/coloring/idPhoto.js';
import { OVAL, faceLight, alignCrop, alignStart, guideHint } from '../src/coloring/idGuide.js';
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
test('Auto adjust gives light only to a dim face, and never too much', () => { assert.equal(lightFor(150), 0); assert.ok(lightFor(80) > 0.2 && lightFor(80) < 0.4); assert.equal(lightFor(5), 0.45); });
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
test('the old wall colour goes out of the edge, and the person inside stays the same', () => {
  const w = 120, h = 120, whole = new Uint8ClampedArray(w * h * 4), d = new Uint8ClampedArray(w * h * 4);
  // A person on the left up to x = 60, two mixed columns, then a dark wall.
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = (y * w + x) * 4, f = x < 59 ? 1 : x === 59 ? 0.6 : x === 60 ? 0.3 : 0; [220, 180, 150].forEach((c, n) => { whole[i + n] = d[i + n] = c * f + [70, 72, 75][n] * (1 - f); }); whole[i + 3] = 255; d[i + 3] = x < 60 ? 255 : x === 60 ? 120 : 0; }
  const before = d.slice(); assert.ok(cleanEdge(d, whole, w, h) > 100);
  const at = (a, x) => [...a.slice((60 * w + x) * 4, (60 * w + x) * 4 + 4)];
  assert.deepEqual(at(d, 30), at(before, 30)); assert.deepEqual(at(d, 58), at(before, 58));
  assert.ok(at(d, 59)[0] > 195 && at(d, 59)[3] > 180 && at(d, 60)[3] < 70 && at(d, 61)[3] === 0);
});
