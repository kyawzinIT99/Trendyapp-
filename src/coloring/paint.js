import FloodFill from 'q-floodfill';

// Keep only drawing instructions in browser storage, never names or page images.
const prefix = 'trendy-paint-v1:';
export function readPaint(id) {
  try {
    const saved = JSON.parse(localStorage.getItem(prefix + id));
    if (Array.isArray(saved)) return saved;
  } catch { /* Private browsing can disable storage. */ }
  return [];
}

export function savePaint(id, actions) {
  try {
    if (actions.length) localStorage.setItem(prefix + id, JSON.stringify(actions));
    else localStorage.removeItem(prefix + id);
    return true;
  } catch {
    return false;
  }
}

export function stroke(ctx, action, start = 0) {
  const { points, size, color } = action;
  if (points.length === 2) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(points[0], points[1], size / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.lineWidth = size;
  ctx.strokeStyle = color;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[start], points[start + 1]);
  for (let i = start + 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

export function fill(ctx, outline, { x, y, color }) {
  const { width, height } = ctx.canvas;
  if (outline[4 * (y * width + x)] < 128) return false;
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  // Transparent pixels act as barriers, even when the brush painted over a line.
  for (let i = 0; i < data.length; i += 4) {
    if (outline[i] < 128) data[i + 3] = 0;
  }
  const bucket = new FloodFill(pixels);
  bucket.fill(color, x, y, 0);
  if (!bucket.modifiedPixelsCount) return false;
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  ctx.putImageData(pixels, 0, 0);
  return true;
}

export function initPaint(canvas, img) {
  const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { ctx, outline: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
}

export function replay({ ctx, outline }, actions) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const action of actions) {
    if (action.points) stroke(ctx, action);
    else fill(ctx, outline, action);
  }
}

export function paintedImage(img, actions) {
  if (!img || !actions?.length) return img;
  const canvas = document.createElement('canvas');
  const layer = initPaint(canvas, img);
  replay(layer, actions);
  layer.ctx.globalCompositeOperation = 'multiply';
  layer.ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}
