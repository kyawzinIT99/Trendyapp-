// The live camera guide: where the face belongs in a 3 : 4 picture, and one short hint at a time.
// Space is left around the head, so the photo can still be trimmed to any size and wear an outfit.
export const OVAL = { cx: 0.5, top: 0.16, height: 0.46, width: 0.46 };

/** How far a head may be tilted, in degrees, see facePoints(). */
export const TILT = { down: 13, up: -11, side: 14 };

/** face = findHead() of a w x h mask, light = middle brightness of the face (0-255). Returns a word key.
    Near enough is good: the photo is made upright and centred afterwards. held = it was good a moment ago, so a small move does not spoil it. */
export function guideHint(face, w, h, light = 128, held = false, selfie = false) {
  const easy = held ? 1.35 : 1;
  if (!face) return 'cam_face';
  if (light < (held ? 26 : 34)) return 'cam_light';
  const tall = (face.chin - face.top) / h, mid = (face.chin + face.top) / 2 / h, want = OVAL.top + OVAL.height / 2;
  if (tall < OVAL.height * (1 - (selfie ? (held ? 0.66 : 0.62) : 0.44 * easy))) return 'cam_closer';
  if (tall > OVAL.height * (1 + 0.44 * easy) || face.top < (held ? -h * 0.03 : 0)) return 'cam_back';
  if (Math.abs(face.cx / w - OVAL.cx) > (selfie ? 0.17 : 0.145) * easy || Math.abs(mid - want) > (selfie ? 0.17 : 0.145) * easy) return 'cam_middle';
  // A head that nods looks down in the photo, also when the place is right. Faces differ: a straight head measures from about 0 to 11 degrees.
  const more = held ? 1.5 : 0;
  if (Math.abs(face.side) > TILT.side + more) return 'cam_side';
  if (face.down > TILT.down + more) return 'cam_up';
  if (face.down < TILT.up - more) return 'cam_down';
  return 'cam_good';
}
/** The part of the camera picture that is shown and taken: 3 : 4, from the middle. zoom = how much bigger than the whole width it looks.
    Phones have a wide lens: a face that fills the oval would be so near that the cheeks look big and hide the ears. So a phone shows five sevenths
    of the height of its picture. A tall, narrow picture (9 : 16) is already cut at the sides and is hardly made bigger: else no arm is long enough.
    A selfie is taken from an arm away, so the face is already big: that picture is never made bigger. */
export function cameraCrop(vw, vh, selfie = false) {
  const all = Math.min(vw, vh * 0.75), w = vh > vw && !selfie ? Math.min(all, vh / 1.4 * 0.75) : all, h = w / 0.75;
  return { x: (vw - w) / 2, y: (vh - h) / 2, w, h, zoom: all / w };
}
/** The head from real points on the face, in the same form as findHead(). */
export function headFromPoints(p) {
  if (!p) return null;
  const a = p.jaw[0], b = p.jaw[p.jaw.length - 1];
  return { top: p.chin[1] - 1.36 * Math.hypot(p.chin[0] - p.brow[0], p.chin[1] - p.brow[1]), chin: p.chin[1], cx: (a[0] + b[0]) / 2, head: Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.12, down: p.down, side: p.side };
}
/** Middle brightness of the face, from the small camera picture. */
export function faceLight(rgba, w, h, face) {
  if (!face) return 128;
  const list = [], r = face.head * 0.28, cy = face.top + (face.chin - face.top) * 0.62;
  for (let y = Math.max(0, Math.round(cy - r)); y < Math.min(h, cy + r); y += 1) for (let x = Math.max(0, Math.round(face.cx - r)); x < Math.min(w, face.cx + r); x += 1) { const i = (y * w + x) * 4; list.push(rgba[i] * 0.3 + rgba[i + 1] * 0.59 + rgba[i + 2] * 0.11); }
  return list.length ? list.sort((a, b) => a - b)[list.length >> 1] : 128;
}

/** How much bare neck shows under the chin, as a part of the head's height. Null when the colour of the face cannot be read. */
export function neckShare(rgba, w, h, face) {
  if (!face) return null;
  const tall = face.chin - face.top, red = (c) => c[0] / (c[0] + c[1] + c[2] + 1), light = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const pixel = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return null; const i = (y * w + x) * 4; return [rgba[i], rgba[i + 1], rgba[i + 2]]; };
  const skin = [];
  for (let y = Math.round(face.top + tall * 0.6); y < face.top + tall * 0.72; y += 1) for (let x = Math.round(face.cx - tall * 0.22); x <= face.cx + tall * 0.22; x += 1) { const c = pixel(x, y); if (c && Math.abs(x - face.cx) > tall * 0.1) skin.push(c); }
  if (skin.length < 8) return null;
  const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1], tone = middle(skin.map(red)), shine = middle(skin.map(light));
  if (tone < 0.355) return null;
  // Skin keeps its tone in the shade of the chin. Cloth is less red (white, grey, blue) or much redder.
  const bare = (c) => c && red(c) > Math.max(0.35, tone - 0.045) && red(c) < tone + 0.05 && light(c) > shine * 0.3 && light(c) < shine * 1.5;
  let last = 0, miss = 0;
  for (let y = 1; y < tall * 0.5 && miss < 3; y += 1) {
    let on = 0, all = 0;
    for (let x = Math.round(face.cx - tall * 0.12); x <= face.cx + tall * 0.12; x += 1) { all += 1; if (bare(pixel(x, Math.round(face.chin) + y))) on += 1; }
    if (on >= all * 0.5) { last = y; miss = 0; } else miss += 1;
  }
  return last / tall;
}
/** Below this part of the head, hardly any real neck can be seen. An outfit closes around anything more. */
export const NECK_MIN = 0.045;

/** Shows a hint only when it comes twice in a row, so the words do not jump. next = { hint, seen, times }. */
export function steadyHint(next, hint) {
  const times = next.seen === hint ? next.times + 1 : 1;
  return { seen: hint, times, hint: hint === 'cam_good' || times >= 2 ? hint : next.hint };
}

/** Where a chosen photo starts in the 300 x 400 frame. face = { top, chin, cx } in photo pixels, or null: then the photo just fills the frame. */
export function alignStart(w, h, face) {
  if (!face) { const s = Math.max(300 / w, 400 / h); return { s, x: (300 - w * s) / 2, y: (400 - h * s) / 2 }; }
  const s = OVAL.height * 400 / Math.max(1, face.chin - face.top);
  return { s, x: OVAL.cx * 300 - face.cx * s, y: OVAL.top * 400 - face.top * s };
}
/** The part of the photo in the frame, with a little room around it, never outside the photo. */
export function alignCrop(at, w, h, room = 0.15) {
  const x0 = Math.max(0, Math.floor((-300 * room - at.x) / at.s)), y0 = Math.max(0, Math.floor((-400 * room - at.y) / at.s));
  const x1 = Math.min(w, Math.ceil((300 * (1 + room) - at.x) / at.s)), y1 = Math.min(h, Math.ceil((400 * (1 + room) - at.y) / at.s));
  if (x1 - x0 < 40 || y1 - y0 < 40) return null;
  // Where the oval is, for a photo in which no face can be found.
  const top = (OVAL.top * 400 - at.y) / at.s - y0, chin = ((OVAL.top + OVAL.height) * 400 - at.y) / at.s - y0;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, oval: { top, chin, cx: (OVAL.cx * 300 - at.x) / at.s - x0, head: (chin - top) * 0.75, neck: (chin - top) * 0.48 } };
}
