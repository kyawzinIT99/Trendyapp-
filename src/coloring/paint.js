import FloodFill from 'q-floodfill';
import { softContext } from './softContext.js';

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

/** Deterministic integer hash in [0, 1) so FX strokes replay identically. */
function hash2d(x, y, salt) {
  let n = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(y ^ salt, 0xc2b2ae35);
  n = (n ^ (n >>> 15)) >>> 0;
  return n / 4294967296;
}

function drawStar4(ctx, cx, cy, outerR, color) {
  const innerR = outerR * 0.28;
  ctx.beginPath();
  for (let k = 0; k < 8; k += 1) {
    const angle = (k * Math.PI) / 4;
    const r = k % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1.5, innerR * 0.72), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

function drawSparkleStamp(ctx, x, y, size, color, seedIndex) {
  const r = Math.max(8, size * 0.52);
  drawStar4(ctx, x, y, r, color);
  for (let k = 0; k < 4; k += 1) {
    const angle = hash2d(x, y, seedIndex * 11 + k) * Math.PI * 2;
    const dist = (0.35 + hash2d(y, x, seedIndex * 17 + k) * 0.75) * size;
    const sx = x + Math.cos(angle) * dist;
    const sy = y + Math.sin(angle) * dist;
    const subR = Math.max(2.5, r * (0.28 + 0.25 * hash2d(x + k, y - k, 3)));
    drawStar4(ctx, sx, sy, subR, color);
  }
}

function drawSprayStamp(ctx, x, y, size, color, seedIndex) {
  const radius = Math.max(10, size * 0.85);
  const dotR = Math.max(1.6, size * 0.085);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(2.2, dotR * 1.4), 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.34;
  for (let k = 0; k < 20; k += 1) {
    const angle = hash2d(x, y, seedIndex * 23 + k) * Math.PI * 2;
    const dist = Math.sqrt(hash2d(y, x, seedIndex * 29 + k)) * radius;
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, dotR, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPoly(ctx, points, start) {
  ctx.beginPath();
  ctx.moveTo(points[start], points[start + 1]);
  for (let i = start + 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

function drawStrokePass(ctx, points, size, color, mode, start) {
  if (!points?.length) return;
  if (mode === 'solid') {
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
    drawPoly(ctx, points, start);
    return;
  }

  ctx.save();
  try {
    ctx.lineJoin = ctx.lineCap = 'round';

    if (mode === 'neon') {
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(12, size * 0.9);
      if (points.length === 2) {
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(points[0], points[1], size * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(points[0], points[1], Math.max(2, size * 0.19), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.76;
        ctx.strokeStyle = color;
        ctx.lineWidth = size * 1.12;
        drawPoly(ctx, points, start);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.62;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2.5, size * 0.34);
        drawPoly(ctx, points, start);
      }
      return;
    }

    if (mode === 'rainbow') {
      const baseHue = (points[0] + points[1]) % 360;
      if (points.length === 2) {
        ctx.fillStyle = `hsl(${baseHue}, 94%, 56%)`;
        ctx.beginPath();
        ctx.arc(points[0], points[1], size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.lineWidth = size;
        for (let i = start; i < points.length - 2; i += 2) {
          const hue = (baseHue + i * 9) % 360;
          ctx.strokeStyle = `hsl(${hue}, 94%, 56%)`;
          ctx.beginPath();
          ctx.moveTo(points[i], points[i + 1]);
          ctx.lineTo(points[i + 2], points[i + 3]);
          ctx.stroke();
        }
      }
      return;
    }

    if (mode === 'sparkle') {
      if (points.length === 2) {
        drawSparkleStamp(ctx, points[0], points[1], size, color, 0);
      } else {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(3, size * 0.26);
        drawPoly(ctx, points, start);
        ctx.restore();
        for (let i = start + 2; i < points.length; i += 2) {
          if (i % 4 === 2) drawSparkleStamp(ctx, points[i], points[i + 1], size, color, i);
        }
      }
      return;
    }

    if (mode === 'spray') {
      if (points.length === 2) {
        drawSprayStamp(ctx, points[0], points[1], size, color, 0);
      } else {
        for (let i = start + 2; i < points.length; i += 2) {
          drawSprayStamp(ctx, points[i], points[i + 1], size, color, i);
        }
      }
    }
  } finally {
    ctx.restore();
  }
}

function isBarrierPixel(outline, idx) {
  const lum = (outline[idx] * 299 + outline[idx + 1] * 587 + outline[idx + 2] * 114) / 1000;
  return lum < 198;
}

function buildBarrierWall(outline, width, height) {
  const wall = new Uint8Array(width * height);
  for (let py = 0; py < height; py += 1) {
    const row = py * width;
    for (let px = 0; px < width; px += 1) {
      if (isBarrierPixel(outline, 4 * (row + px))) {
        wall[row + px] = 1;
        if (px > 0) wall[row + px - 1] = 1;
        if (px + 1 < width) wall[row + px + 1] = 1;
        if (py > 0) wall[row - width + px] = 1;
        if (py + 1 < height) wall[row + width + px] = 1;
      }
    }
  }
  return wall;
}

/** Build an alpha mask canvas for the single enclosed shape containing (startX, startY). */
export function buildRegionMask(outline, width, height, startX, startY) {
  if (startX < 0 || startY < 0 || startX >= width || startY >= height) return null;
  if (isBarrierPixel(outline, 4 * (startY * width + startX))) return null;
  const wall = buildBarrierWall(outline, width, height);
  wall[startY * width + startX] = 0;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const mctx = softContext(maskCanvas);
  const imgData = mctx.createImageData(width, height);
  const data = imgData.data;

  // Iterative BFS flood-fill inside the closed margin wall (zero stack overflow risk)
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  const startIdx = startY * width + startX;
  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  while (head < tail) {
    const idx = queue[head++];
    const p4 = idx * 4;
    data[p4] = 255;
    data[p4 + 1] = 255;
    data[p4 + 2] = 255;
    data[p4 + 3] = 255;

    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) {
      const n = idx - 1;
      if (!visited[n] && !wall[n]) { visited[n] = 1; queue[tail++] = n; }
    }
    if (x + 1 < width) {
      const n = idx + 1;
      if (!visited[n] && !wall[n]) { visited[n] = 1; queue[tail++] = n; }
    }
    if (y > 0) {
      const n = idx - width;
      if (!visited[n] && !wall[n]) { visited[n] = 1; queue[tail++] = n; }
    }
    if (y + 1 < height) {
      const n = idx + width;
      if (!visited[n] && !wall[n]) { visited[n] = 1; queue[tail++] = n; }
    }
  }

  mctx.putImageData(imgData, 0, 0);
  return maskCanvas;
}

/** Paint a primary stroke and, when mirror symmetry is enabled, its horizontal reflection. */
export function stroke(ctx, action, start = 0) {
  const { points, size, color, mode = 'solid', mirror = false } = action;
  drawStrokePass(ctx, points, size, color, mode, start);
  if (mirror) {
    const maxX = ctx.canvas.width - 1;
    const mirrored = points.map((v, idx) => (idx % 2 === 0 ? maxX - v : v));
    drawStrokePass(ctx, mirrored, size, color, mode, start);
  }
}

export function replayStrokeInRegion(ctx, outline, action, maskCanvas = null, baseCanvas = null, scratchCanvas = null, startIndex = 0) {
  const { width, height } = ctx.canvas;
  const mask = maskCanvas || buildRegionMask(outline, width, height, action.points[0], action.points[1]);
  if (!mask) {
    stroke(ctx, action, startIndex);
    return;
  }
  const tmp = scratchCanvas || document.createElement('canvas');
  if (tmp.width !== width || tmp.height !== height) {
    tmp.width = width;
    tmp.height = height;
  }
  const tctx = softContext(tmp);
  // During live dragging with a pre-allocated scratchCanvas, only draw the newest segment.
  tctx.globalCompositeOperation = 'source-over';
  if (!scratchCanvas) tctx.clearRect(0, 0, width, height);
  stroke(tctx, action, startIndex);
  tctx.globalCompositeOperation = 'destination-in';
  tctx.drawImage(mask, 0, 0);
  tctx.globalCompositeOperation = 'source-over';

  if (baseCanvas) {
    ctx.drawImage(baseCanvas, 0, 0);
  }
  ctx.drawImage(tmp, 0, 0);
}

export function fill(ctx, outline, { x, y, color }) {
  const { width, height } = ctx.canvas;
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  if (isBarrierPixel(outline, 4 * (y * width + x))) return false;
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  const wall = buildBarrierWall(outline, width, height);
  wall[y * width + x] = 0;
  for (let p = 0; p < wall.length; p += 1) {
    if (wall[p]) data[p * 4 + 3] = 0;
  }
  const bucket = new FloodFill(pixels);
  bucket.fill(color, x, y, 0);
  if (!bucket.modifiedPixelsCount) return false;
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  ctx.putImageData(pixels, 0, 0);
  return true;
}

export function initPaint(canvas, img) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scale = Math.min(1, 1400 / Math.max(iw, ih));
  canvas.width = Math.round(iw * scale);
  canvas.height = Math.round(ih * scale);
  const ctx = softContext(canvas);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { ctx, outline: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
}

export function replay({ ctx, outline }, actions) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const action of actions) {
    if (action.points) {
      if (action.inside) replayStrokeInRegion(ctx, outline, action);
      else stroke(ctx, action);
    } else fill(ctx, outline, action);
  }
}

// `lines` is an optional sharper outline of the same picture, used for print.
export function paintedImage(img, actions, lines = img) {
  if (!img || !actions?.length) return lines;
  const canvas = document.createElement('canvas');
  const layer = initPaint(canvas, img);
  replay(layer, actions);
  if (lines !== img && lines.naturalWidth > canvas.width) {
    const print = document.createElement('canvas');
    print.width = lines.naturalWidth;
    print.height = lines.naturalHeight;
    const ctx = softContext(print);
    ctx.drawImage(canvas, 0, 0, print.width, print.height);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(lines, 0, 0, print.width, print.height);
    return print;
  }
  layer.ctx.globalCompositeOperation = 'multiply';
  layer.ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}
