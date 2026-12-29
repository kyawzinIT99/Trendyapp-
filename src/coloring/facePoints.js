// Finds real points on a face (jaw, chin, cheeks, eyes) on the device. Models: MediaPipe, Apache License 2.0.
import findUrl from './facemodel/face-find.tflite?url';
import pointsUrl from './facemodel/face-points.tflite?url';
import { mediapipeBase } from './aiBgRemoval.js';

// Around the face: from the left cheek down along the jaw to the right cheek, then over the forehead.
const JAW = [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454];
let ready = null;
const tools = () => {
  ready ||= (async () => {
    const { FilesetResolver, FaceDetector, ImageEmbedder } = await import('@mediapipe/tasks-vision'), vision = await FilesetResolver.forVisionTasks(mediapipeBase());
    const at = (url) => ({ baseOptions: { modelAssetPath: new URL(url, window.location.href).href, delegate: 'CPU' }, runningMode: 'IMAGE' });
    // The points model has no task of its own here. Read as an "embedding", its answer is the plain list of 468 points.
    return { find: await FaceDetector.createFromOptions(vision, { ...at(findUrl), minDetectionConfidence: 0.4 }), points: await ImageEmbedder.createFromOptions(vision, at(pointsUrl)) };
  })().catch((error) => { ready = null; throw error; });
  return ready;
};
/** Load early, so it also works if the internet goes away. */
export const readyFacePoints = () => tools().catch(() => null);
/** Null when no face is found. All places are in pixels of the picture. */
export async function facePoints(source) {
  const { find, points } = await tools(), W = source.width, H = source.height;
  const all = find.detect(source).detections;
  if (!all.length) return null;
  const { boundingBox: b, keypoints: q, categories } = all.reduce((a, x) => (x.boundingBox.width > a.boundingBox.width ? x : a));
  const turn = Math.atan2((q[1].y - q[0].y) * H, (q[1].x - q[0].x) * W), side = Math.max(b.width, b.height) * 1.5, cx = b.originX + b.width / 2, cy = b.originY + b.height / 2;
  const small = document.createElement('canvas'); small.width = small.height = 192;
  const ctx = small.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  ctx.translate(96, 96); ctx.scale(192 / side, 192 / side); ctx.rotate(-turn); ctx.drawImage(source, -cx, -cy);
  const raw = points.embed(small).embeddings.map((e) => e.floatEmbedding).find((v) => v?.length === 1404);
  if (!raw) return null;
  const c = Math.cos(turn), s = Math.sin(turn), at = (i) => { const x = (raw[i * 3] / 192 - 0.5) * side, y = (raw[i * 3 + 1] / 192 - 0.5) * side; return [cx + x * c - y * s, cy + x * s + y * c]; };
  const mouth = [at(61), at(291)];
  // The depth of the points tells how the head is held, in degrees: down is above zero when the forehead is nearer than the chin (a nod), side when one cheek is nearer.
  const far = (i) => (raw[i * 3 + 2] / 192) * side, gap = (i, j) => Math.hypot(at(i)[0] - at(j)[0], at(i)[1] - at(j)[1]), angle = (i, j) => Math.atan2(far(j) - far(i), gap(i, j)) * 180 / Math.PI;
  return { score: categories?.[0]?.score ?? 0, jaw: JAW.map(at), chin: at(152), brow: at(10), mouthY: (mouth[0][1] + mouth[1][1]) / 2, eyes: [at(33), at(263)], down: angle(10, 152), side: angle(234, 454) };
}
