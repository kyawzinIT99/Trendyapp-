// The live camera guide: where the face belongs in a 3 : 4 picture, and one short hint at a time.
// Space is left around the head, so the photo can still be trimmed to any size and wear an outfit.
export const OVAL = { cx: 0.5, top: 0.16, height: 0.46, width: 0.46 };

/** face = findHead() of a w x h mask, light = middle brightness of the face (0-255). Returns a word key. */
export function guideHint(face, w, h, light = 128) {
  if (!face) return 'cam_face';
  if (light < 62) return 'cam_light';
  const tall = (face.chin - face.top) / h, mid = (face.chin + face.top) / 2 / h, want = OVAL.top + OVAL.height / 2;
  if (tall < OVAL.height * 0.8) return 'cam_closer';
  if (tall > OVAL.height * 1.22 || face.top < h * 0.02) return 'cam_back';
  if (Math.abs(face.cx / w - OVAL.cx) > 0.075 || Math.abs(mid - want) > 0.07) return 'cam_middle';
  return 'cam_good';
}
/** Middle brightness of the face, from the small camera picture. */
export function faceLight(rgba, w, h, face) {
  if (!face) return 128;
  const list = [], r = face.head * 0.28, cy = face.top + (face.chin - face.top) * 0.62;
  for (let y = Math.max(0, Math.round(cy - r)); y < Math.min(h, cy + r); y += 1) for (let x = Math.max(0, Math.round(face.cx - r)); x < Math.min(w, face.cx + r); x += 1) { const i = (y * w + x) * 4; list.push(rgba[i] * 0.3 + rgba[i + 1] * 0.59 + rgba[i + 2] * 0.11); }
  return list.length ? list.sort((a, b) => a - b)[list.length >> 1] : 128;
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
