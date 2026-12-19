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

// Each point carries the brush width at that instant so pen pressure survives replay.
export function drawPoint(ctx, mode, stroke, i) {
  const { points, erase, color } = stroke;
  const [x, y, width] = [points[i], points[i + 1], points[i + 2]];
  const cut = mode === 'scratch' ? !erase : mode === 'trace' && erase;
  const ink = erase ? (mode === 'scratch' ? '#0f1021' : '#ffffff') : color;
  ctx.globalCompositeOperation = cut ? 'destination-out' : 'source-over';
  ctx.beginPath();
  if (i === 0) {
    ctx.fillStyle = ink;
    ctx.arc(x, y, width / 2, 0, 2 * Math.PI);
    ctx.fill();
  } else {
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = ink;
    ctx.moveTo(points[i - 3], points[i - 2]);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
}

export function replayDrawing(canvas, mode, strokes) {
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (mode !== 'trace') {
    ctx.fillStyle = mode === 'scratch' ? '#0f1021' : '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.points.length; i += 3) drawPoint(ctx, mode, stroke, i);
  }
}
