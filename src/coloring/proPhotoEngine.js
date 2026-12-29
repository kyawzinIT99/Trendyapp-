// Pure on-device Pro Photo Engine (zero cloud uploads, $0 API cost):
//  - Smart edge-seeded background removal (flood-fill + soft edge feathering)
//  - Spot Healing / Content-Aware patch brush (feathered ring sampling)
//  - Levels & Tone Curve (fast 256-entry LUT)
//  - Per-color 6-band HSL Color Mixer (R, Y, G, C, B, M)
//  - CMYK Print Soft-Proof & 4-Plate Separation Sheet renderer
//  - Shape Clipping Masks (circle, rounded, heart, star)
//  - Valid Adobe Photoshop .PSD (8BPS v1, 8-bit RGBA composite) binary encoder

export const DEFAULT_PRO_COLOR = Object.freeze({
  blackPoint: 0,      // 0..100
  midtone: 1,         // 0.3..2.5 (gamma)
  whitePoint: 255,    // 155..255
  curveShadows: 0,    // -50..50
  curveHighlights: 0, // -50..50
  cmykProof: false,
  hsl: {
    red: { hue: 0, sat: 0 },
    yellow: { hue: 0, sat: 0 },
    green: { hue: 0, sat: 0 },
    cyan: { hue: 0, sat: 0 },
    blue: { hue: 0, sat: 0 },
    magenta: { hue: 0, sat: 0 },
  },
});

export const HSL_BANDS = [
  { id: 'red', label: 'Red', center: 0, color: '#ef4444' },
  { id: 'yellow', label: 'Yellow', center: 60, color: '#eab308' },
  { id: 'green', label: 'Green', center: 120, color: '#22c55e' },
  { id: 'cyan', label: 'Cyan', center: 180, color: '#06b6d4' },
  { id: 'blue', label: 'Blue', center: 240, color: '#3b82f6' },
  { id: 'magenta', label: 'Magenta', center: 300, color: '#d946ef' },
];

export const MASK_OPTIONS = [
  { id: 'none', en: 'None', my: 'မူရင်း' },
  { id: 'circle', en: 'Circle', my: 'စက်ဝိုင်း' },
  { id: 'rounded', en: 'Rounded', my: 'ထောင့်လုံး' },
  { id: 'heart', en: 'Heart', my: 'နှလုံး' },
  { id: 'star', en: 'Star', my: 'ကြယ်' },
];

function clampByte(n) {
  return Math.min(255, Math.max(0, Math.round(n)));
}

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Smart multi-seed edge background removal (flood-fill from border seeds + soft edge feathering).
 * Works on BOTH solid/white studio backdrops AND gradient/sky/two-tone photo backgrounds,
 * while protecting enclosed interior whites (eyes/teeth/shirts) inside the subject.
 */
export function removeBackgroundPixels(data, width, height, { tolerance = 42, feather = true, returnStats = false } = {}) {
  const out = new Uint8ClampedArray(data);
  const w = Math.max(1, width | 0);
  const h = Math.max(1, height | 0);
  const tol = Math.max(6, Math.min(180, Number(tolerance) || 42));
  const softTol = feather ? tol + 24 : tol;
  const stepTol = Math.max(10, Math.min(48, tol * 0.55));

  // Build up to 6 local border color seeds (top-left, top-mid, top-right, bottom-left, bottom-right, side-mids)
  const seedPoints = [
    [0, 0],
    [w - 1, 0],
    [Math.floor(w / 2), 0],
    [0, h - 1],
    [w - 1, h - 1],
    [0, Math.floor(h / 2)],
    [w - 1, Math.floor(h / 2)],
  ];
  const seeds = [];
  for (const [sx, sy] of seedPoints) {
    const idx = (sy * w + sx) * 4;
    if (data[idx + 3] < 20) continue;
    const c = [data[idx], data[idx + 1], data[idx + 2]];
    // Deduplicate very similar seeds to keep matching crisp
    if (!seeds.some((s) => colorDist(s[0], s[1], s[2], c[0], c[1], c[2]) < 16)) {
      seeds.push(c);
    }
  }
  const minSeedDist = (p) => {
    let best = 999;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    for (let i = 0; i < seeds.length; i += 1) {
      const s = seeds[i];
      const d = colorDist(r, g, b, s[0], s[1], s[2]);
      if (d < best) best = d;
    }
    return best;
  };

  const total = w * h;
  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const stack = new Int32Array(total);
  let sp = 0;
  let removedCount = 0;

  const tryPush = (x, y, fromP = -1) => {
    const pos = y * w + x;
    if (visited[pos]) return;
    const p = pos * 4;
    const dist = minSeedDist(p);
    // Allow gradual sky/gradient shifts along connected background pixels,
    // while blocking hard subject edges.
    const neighborOk = fromP < 0
      ? dist <= tol
      : (dist <= tol || (dist <= tol * 1.4 && colorDist(data[p], data[p + 1], data[p + 2], data[fromP], data[fromP + 1], data[fromP + 2]) <= stepTol));
    if (neighborOk) {
      visited[pos] = 1;
      removed[pos] = 1;
      out[p + 3] = 0;
      removedCount += 1;
      stack[sp++] = pos;
    }
  };

  for (let x = 0; x < w; x += 1) {
    tryPush(x, 0);
    tryPush(x, h - 1);
  }
  for (let y = 1; y < h - 1; y += 1) {
    tryPush(0, y);
    tryPush(w - 1, y);
  }

  while (sp > 0) {
    const pos = stack[--sp];
    const p = pos * 4;
    const x = pos % w;
    const y = (pos - x) / w;
    if (x > 0) tryPush(x - 1, y, p);
    if (x + 1 < w) tryPush(x + 1, y, p);
    if (y > 0) tryPush(x, y - 1, p);
    if (y + 1 < h) tryPush(x, y + 1, p);
  }

  // Soft 1px edge feather so cutout looks smooth rather than jagged
  if (feather) {
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const pos = y * w + x;
        if (removed[pos]) continue;
        const touchesRemoved = removed[pos - 1] || removed[pos + 1] || removed[pos - w] || removed[pos + w];
        if (!touchesRemoved) continue;
        const p = pos * 4;
        const dist = minSeedDist(p);
        if (dist <= softTol) {
          const factor = Math.max(0, Math.min(1, (dist - tol * 0.65) / (softTol - tol * 0.65)));
          out[p + 3] = Math.round(out[p + 3] * factor);
        }
      }
    }
  }

  if (returnStats) {
    return { data: out, removedPercent: Math.round((removedCount / Math.max(1, total)) * 100) };
  }
  return out;
}

/**
 * Bilinearly upsample an AI confidence mask (e.g. 256×256 float32 [0..1]) onto an RGBA image buffer
 * and apply a smoothstep feather threshold to preserve crisp hair & shoulder edges.
 */
export function applyConfidenceMaskToImageData(
  data,
  width,
  height,
  maskValues,
  maskW,
  maskH,
  { threshold = 0.48, softness = 0.22, invert = false } = {},
) {
  const out = new Uint8ClampedArray(data);
  const w = Math.max(1, width | 0);
  const h = Math.max(1, height | 0);
  const mw = Math.max(1, maskW | 0);
  const mh = Math.max(1, maskH | 0);
  const half = Math.max(0.01, Math.min(0.45, Number(softness) / 2));
  const lo = Math.max(0, Number(threshold) - half);
  const hi = Math.min(1, Number(threshold) + half);
  const span = Math.max(0.001, hi - lo);

  let removedCount = 0;
  let keptCount = 0;
  const total = w * h;

  for (let y = 0; y < h; y += 1) {
    const fy = h > 1 ? (y / (h - 1)) * (mh - 1) : 0;
    const y0 = Math.floor(fy);
    const y1 = Math.min(mh - 1, y0 + 1);
    const wy = fy - y0;
    const row0 = y0 * mw;
    const row1 = y1 * mw;

    for (let x = 0; x < w; x += 1) {
      const fx = w > 1 ? (x / (w - 1)) * (mw - 1) : 0;
      const x0 = Math.floor(fx);
      const x1 = Math.min(mw - 1, x0 + 1);
      const wx = fx - x0;

      const v00 = maskValues[row0 + x0];
      const v10 = maskValues[row0 + x1];
      const v01 = maskValues[row1 + x0];
      const v11 = maskValues[row1 + x1];
      const top = v00 + (v10 - v00) * wx;
      const bot = v01 + (v11 - v01) * wx;
      let conf = top + (bot - top) * wy;
      if (invert) conf = 1 - conf;

      // Smoothstep feather across [lo, hi]
      const t = Math.max(0, Math.min(1, (conf - lo) / span));
      const alphaFactor = t * t * (3 - 2 * t);
      const p = (y * w + x) * 4;
      const nextA = Math.round(out[p + 3] * alphaFactor);
      out[p + 3] = nextA;
      if (nextA <= 20) removedCount += 1;
      else keptCount += 1;
    }
  }

  return {
    data: out,
    removedPercent: Math.round((removedCount / Math.max(1, total)) * 100),
    keptPercent: Math.round((keptCount / Math.max(1, total)) * 100),
  };
}

/**
 * Magic Wand tap-to-erase: flood-fills a connected color pocket starting at (startX, startY)
 * so users can clean any stained background region left between arms, hair, chairs, or sky.
 */
export function magicWandErasePixels(
  data,
  width,
  height,
  startX,
  startY,
  { tolerance = 38, feather = true } = {},
) {
  const out = new Uint8ClampedArray(data);
  const w = Math.max(1, width | 0);
  const h = Math.max(1, height | 0);
  const sx = Math.max(0, Math.min(w - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(startY)));
  const sp0 = (sy * w + sx) * 4;
  if (out[sp0 + 3] < 10) {
    return { data: out, removedPercent: 0, removedCount: 0 };
  }

  const sr = data[sp0];
  const sg = data[sp0 + 1];
  const sb = data[sp0 + 2];
  const tol = Math.max(6, Math.min(180, Number(tolerance) || 38));
  const softTol = feather ? tol + 22 : tol;

  const total = w * h;
  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const stack = new Int32Array(total);
  let sp = 0;
  let removedCount = 0;

  const seedPos = sy * w + sx;
  visited[seedPos] = 1;
  removed[seedPos] = 1;
  out[sp0 + 3] = 0;
  removedCount = 1;
  stack[sp++] = seedPos;

  const tryPush = (x, y) => {
    const pos = y * w + x;
    if (visited[pos]) return;
    visited[pos] = 1;
    const p = pos * 4;
    if (data[p + 3] < 10) return;
    if (colorDist(data[p], data[p + 1], data[p + 2], sr, sg, sb) <= tol) {
      removed[pos] = 1;
      out[p + 3] = 0;
      removedCount += 1;
      stack[sp++] = pos;
    }
  };

  while (sp > 0) {
    const pos = stack[--sp];
    const x = pos % w;
    const y = (pos - x) / w;
    if (x > 0) tryPush(x - 1, y);
    if (x + 1 < w) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y + 1 < h) tryPush(x, y + 1);
  }

  if (feather) {
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const pos = y * w + x;
        if (removed[pos]) continue;
        const touchesRemoved = removed[pos - 1] || removed[pos + 1] || removed[pos - w] || removed[pos + w];
        if (!touchesRemoved) continue;
        const p = pos * 4;
        const dist = colorDist(data[p], data[p + 1], data[p + 2], sr, sg, sb);
        if (dist <= softTol) {
          const factor = Math.max(0, Math.min(1, (dist - tol * 0.65) / (softTol - tol * 0.65)));
          out[p + 3] = Math.round(out[p + 3] * factor);
        }
      }
    }
  }

  return {
    data: out,
    removedCount,
    removedPercent: Math.round((removedCount / Math.max(1, total)) * 100),
  };
}

/**
 * Non-destructive Cutout Brush dab:
 *  - mode='erase': feathers alpha down toward 0 to remove leftover stains/halos
 *  - mode='restore': restores original RGBA & alpha from origData to bring back clipped hair/objects
 */
export function applyCutoutBrushSpot(
  workingData,
  origData,
  width,
  height,
  cx,
  cy,
  radius = 22,
  mode = 'erase',
) {
  const w = Math.max(1, width | 0);
  const h = Math.max(1, height | 0);
  const r = Math.max(4, Math.min(140, Number(radius) || 22));
  const x0 = Math.max(0, Math.floor(cx - r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const x1 = Math.min(w - 1, Math.ceil(cx + r));
  const y1 = Math.min(h - 1, Math.ceil(cy + r));
  const rSq = r * r;
  let changed = false;

  for (let y = y0; y <= y1; y += 1) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x += 1) {
      const dx = x - cx;
      const dSq = dx * dx + dy * dy;
      if (dSq > rSq) continue;
      const norm = Math.sqrt(dSq) / r;
      // Soft feather outer 35% of the brush
      const strength = norm <= 0.65 ? 1 : Math.max(0, (1 - norm) / 0.35);
      const p = (y * w + x) * 4;
      if (mode === 'restore') {
        if (!origData) continue;
        workingData[p] = Math.round(workingData[p] * (1 - strength) + origData[p] * strength);
        workingData[p + 1] = Math.round(workingData[p + 1] * (1 - strength) + origData[p + 1] * strength);
        workingData[p + 2] = Math.round(workingData[p + 2] * (1 - strength) + origData[p + 2] * strength);
        workingData[p + 3] = Math.max(workingData[p + 3], Math.round(origData[p + 3] * strength));
        changed = true;
      } else {
        const nextA = Math.round(workingData[p + 3] * (1 - strength));
        if (nextA !== workingData[p + 3]) {
          workingData[p + 3] = nextA;
          changed = true;
        }
      }
    }
  }
  return changed;
}

/** A stroke of the cutout brush. A quick finger gives only a few points, so the places between them are filled too. */
export function applyCutoutBrushLine(workingData, origData, width, height, from, to, radius = 22, mode = 'erase') {
  const start = from || to, steps = Math.max(1, Math.ceil(Math.hypot(to.px - start.px, to.py - start.py) / Math.max(2, radius * 0.4)));
  let changed = false;
  for (let i = from ? 1 : steps; i <= steps; i += 1) {
    const t = i / steps;
    if (applyCutoutBrushSpot(workingData, origData, width, height, start.px + (to.px - start.px) * t, start.py + (to.py - start.py) * t, radius, mode)) changed = true;
  }
  return changed;
}

export function buildToneLut({
  blackPoint = 0,
  midtone = 1,
  whitePoint = 255,
  curveShadows = 0,
  curveHighlights = 0,
} = {}) {
  const lut = new Uint8ClampedArray(256);
  const bp = Math.min(150, Math.max(0, Number(blackPoint) || 0));
  const wp = Math.max(bp + 10, Math.min(255, Number(whitePoint) || 255));
  const gamma = Math.max(0.25, Math.min(3, Number(midtone) || 1));
  const invGamma = 1 / gamma;
  const sh = Math.max(-50, Math.min(50, Number(curveShadows) || 0)) * 0.7;
  const hi = Math.max(-50, Math.min(50, Number(curveHighlights) || 0)) * 0.7;

  for (let i = 0; i < 256; i += 1) {
    let t = (i - bp) / (wp - bp);
    if (t <= 0) t = 0;
    else if (t >= 1) t = 1;
    t = Math.pow(t, invGamma);
    // Smooth quadratic shadow/highlight curve adjustment
    const shadowWeight = 4 * t * (1 - t) * (1 - t);
    const highWeight = 4 * t * t * (1 - t);
    lut[i] = clampByte(t * 255 + sh * shadowWeight + hi * highWeight);
  }
  return lut;
}

export function applyLevelsAndCurves(data, opts = {}) {
  const bp = Number(opts.blackPoint) || 0;
  const mid = Number(opts.midtone ?? 1);
  const wp = Number(opts.whitePoint ?? 255);
  const sh = Number(opts.curveShadows) || 0;
  const hi = Number(opts.curveHighlights) || 0;
  if (bp === 0 && mid === 1 && wp === 255 && sh === 0 && hi === 0) return data;
  const lut = buildToneLut(opts);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = lut[data[i]];
    data[i + 1] = lut[data[i + 1]];
    data[i + 2] = lut[data[i + 2]];
  }
  return data;
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h * 360, s, l];
}

function hueToRgb(p, q, t) {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hslToRgb(h, s, l) {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s <= 0) {
    const v = clampByte(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    clampByte(hueToRgb(p, q, hn + 1 / 3) * 255),
    clampByte(hueToRgb(p, q, hn) * 255),
    clampByte(hueToRgb(p, q, hn - 1 / 3) * 255),
  ];
}

export function hasActiveHsl(hsl) {
  if (!hsl) return false;
  return HSL_BANDS.some((b) => {
    const e = hsl[b.id];
    return e && (Number(e.hue) !== 0 || Number(e.sat) !== 0);
  });
}

export function applyHslMixer(data, hsl = {}) {
  if (!hasActiveHsl(hsl)) return data;
  for (let i = 0; i < data.length; i += 4) {
    let [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 0.04) continue;
    let dH = 0;
    let dS = 0;
    for (const band of HSL_BANDS) {
      const entry = hsl[band.id];
      if (!entry || (!entry.hue && !entry.sat)) continue;
      let dist = Math.abs(h - band.center);
      if (dist > 180) dist = 360 - dist;
      if (dist < 48) {
        const w = 1 - dist / 48;
        dH += (Number(entry.hue) || 0) * w;
        dS += (Number(entry.sat) || 0) * w;
      }
    }
    if (dH !== 0 || dS !== 0) {
      h += dH;
      s = Math.max(0, Math.min(1, s * (1 + dS / 100)));
      const [nr, ng, nb] = hslToRgb(h, s, l);
      data[i] = nr;
      data[i + 1] = ng;
      data[i + 2] = nb;
    }
  }
  return data;
}

export function rgbToCmyk(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) return [0, 0, 0, 1];
  return [
    (1 - rn - k) / (1 - k),
    (1 - gn - k) / (1 - k),
    (1 - bn - k) / (1 - k),
    k,
  ];
}

// Simulate offset/inkjet CMYK gamut compression (slightly muted neon blues & greens)
export function applyCmykSoftProof(data) {
  for (let i = 0; i < data.length; i += 4) {
    const [c, m, y, k] = rgbToCmyk(data[i], data[i + 1], data[i + 2]);
    // Gentle paper-ink dot gain & gamut rolloff
    const pc = Math.min(1, c * 0.96 + 0.015);
    const pm = Math.min(1, m * 0.96 + 0.012);
    const py = Math.min(1, y * 0.96 + 0.012);
    const pk = Math.min(1, k * 0.95);
    const maxW = 248; // warm uncoated stock peak
    data[i] = clampByte(maxW * (1 - pc) * (1 - pk));
    data[i + 1] = clampByte(maxW * (1 - pm) * (1 - pk));
    data[i + 2] = clampByte(maxW * (1 - py) * (1 - pk));
  }
  return data;
}

export function renderCmykSeparationCanvas(sourceCanvas) {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const halfW = Math.max(200, Math.round(sw / 2));
  const halfH = Math.max(150, Math.round(sh / 2));
  const labelH = 26;
  const pad = 12;

  const out = document.createElement('canvas');
  out.width = halfW * 2 + pad * 3;
  out.height = (halfH + labelH) * 2 + pad * 3;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, out.width, out.height);

  const tmp = document.createElement('canvas');
  tmp.width = halfW;
  tmp.height = halfH;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(sourceCanvas, 0, 0, halfW, halfH);
  const src = tctx.getImageData(0, 0, halfW, halfH).data;

  const plates = [
    { label: 'C · CYAN PLATE', gx: pad, gy: pad, map: (c) => [255 * (1 - c), 255, 255] },
    { label: 'M · MAGENTA PLATE', gx: halfW + pad * 2, gy: pad, map: (_c, m) => [255, 255 * (1 - m), 255] },
    { label: 'Y · YELLOW PLATE', gx: pad, gy: halfH + labelH + pad * 2, map: (_c, _m, y) => [255, 255, 255 * (1 - y)] },
    { label: 'K · BLACK KEY PLATE', gx: halfW + pad * 2, gy: halfH + labelH + pad * 2, map: (_c, _m, _y, k) => { const v = 255 * (1 - k); return [v, v, v]; } },
  ];

  for (const plate of plates) {
    const imgData = tctx.createImageData(halfW, halfH);
    const dst = imgData.data;
    for (let i = 0; i < src.length; i += 4) {
      const [c, m, y, k] = rgbToCmyk(src[i], src[i + 1], src[i + 2]);
      const [r, g, b] = plate.map(c, m, y, k);
      dst[i] = clampByte(r);
      dst[i + 1] = clampByte(g);
      dst[i + 2] = clampByte(b);
      dst[i + 3] = 255;
    }
    ctx.putImageData(imgData, plate.gx, plate.gy + labelH);
    ctx.fillStyle = '#1b1340';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(plate.label, plate.gx + 2, plate.gy + 17);
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(plate.gx, plate.gy + labelH, halfW, halfH);
  }
  return out;
}

/**
 * Content-aware local spot healing patch (blends outer ring color cleanly inward).
 */
export function applyHealingSpot(ctx, cx, cy, radius = 22) {
  const r = Math.max(6, Math.min(80, Math.round(radius)));
  const outer = Math.round(r * 1.45);
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const x0 = Math.max(0, Math.floor(cx - outer));
  const y0 = Math.max(0, Math.floor(cy - outer));
  const x1 = Math.min(w, Math.ceil(cx + outer));
  const y1 = Math.min(h, Math.ceil(cy + outer));
  const bw = x1 - x0;
  const bh = y1 - y0;
  if (bw <= 4 || bh <= 4) return false;

  const imgData = ctx.getImageData(x0, y0, bw, bh);
  const d = imgData.data;

  let sr = 0;
  let sg = 0;
  let sb = 0;
  let count = 0;
  for (let y = 0; y < bh; y += 1) {
    for (let x = 0; x < bw; x += 1) {
      const dist = Math.hypot(x0 + x - cx, y0 + y - cy);
      if (dist >= r && dist <= outer) {
        const p = (y * bw + x) * 4;
        if (d[p + 3] > 20) {
          sr += d[p];
          sg += d[p + 1];
          sb += d[p + 2];
          count += 1;
        }
      }
    }
  }
  if (!count) return false;
  const ar = sr / count;
  const ag = sg / count;
  const ab = sb / count;

  for (let y = 0; y < bh; y += 1) {
    for (let x = 0; x < bw; x += 1) {
      const dist = Math.hypot(x0 + x - cx, y0 + y - cy);
      if (dist < r) {
        const p = (y * bw + x) * 4;
        const blend = Math.pow(1 - dist / r, 1.35) * 0.72;
        d[p] = clampByte(d[p] * (1 - blend) + ar * blend);
        d[p + 1] = clampByte(d[p + 1] * (1 - blend) + ag * blend);
        d[p + 2] = clampByte(d[p + 2] * (1 - blend) + ab * blend);
      }
    }
  }
  ctx.putImageData(imgData, x0, y0);
  return true;
}

// One outline for the screen and for the saved picture, so both always match.
function maskOutline(mask, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  if (mask === 'star') {
    const outer = Math.min(w, h) / 2;
    return Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 === 0 ? outer : outer * 0.44;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
  }
  if (mask === 'heart') {
    const half = [
      [[0.5, 1], [0, 0.68], [0, 0], [0.3, 0]],
      [[0.3, 0], [0.44, 0], [0.5, 0.154], [0.5, 0.28]],
    ].flatMap((c) => Array.from({ length: 16 }, (_, i) => {
      const t = i / 16;
      const u = 1 - t;
      const at = (k) => u ** 3 * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t ** 3 * c[3][k];
      return [at(0), at(1)];
    }));
    const right = half.slice(1).reverse().map(([x, y]) => [1 - x, y]);
    return [...half, [0.5, 0.28], ...right].map(([x, y]) => [x * w, y * h]);
  }
  return null;
}

export function applyMaskClipPath(ctx, mask, x, y, w, h) {
  if (!mask || mask === 'none') return;
  ctx.beginPath();
  if (mask === 'circle') {
    ctx.ellipse(x + w / 2, y + h / 2, Math.min(w, h) / 2, Math.min(w, h) / 2, 0, 0, Math.PI * 2);
  } else if (mask === 'rounded') {
    const r = Math.min(w, h) * 0.16;
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  } else {
    maskOutline(mask, w, h)?.forEach(([px, py], i) => (i ? ctx.lineTo(x + px, y + py) : ctx.moveTo(x + px, y + py)));
  }
  ctx.closePath();
  ctx.clip();
}

export function getCssClipPath(mask, w = 1, h = 1) {
  const pct = (n) => `${Number((n * 100).toFixed(2))}%`;
  const side = Math.min(w, h);
  if (mask === 'circle') return `ellipse(${pct(side / 2 / w)} ${pct(side / 2 / h)} at 50% 50%)`;
  if (mask === 'rounded') return `inset(0 round ${pct((side * 0.16) / w)} / ${pct((side * 0.16) / h)})`;
  const points = maskOutline(mask, w, h);
  return points ? `polygon(${points.map(([x, y]) => `${pct(x / w)} ${pct(y / h)}`).join(', ')})` : undefined;
}

/**
 * Valid Adobe Photoshop .PSD binary encoder (8BPS v1, 8-bit RGBA planar uncompressed).
 * Opens cleanly in Photoshop, Photopea, Affinity Photo, GIMP, and macOS Preview.
 */
export function encodePsdBuffer(rgba, width, height) {
  const w = Math.max(1, width | 0);
  const h = Math.max(1, height | 0);
  const pixels = w * h;
  if (rgba.length !== pixels * 4) {
    throw new Error('RGBA buffer length must equal width * height * 4.');
  }

  // Header (26) + ColorModeLen (4) + ImageResourcesLen (4) + LayerMaskLen (4) + Compression (2) + 4 channels
  const headerBytes = 26 + 4 + 4 + 4 + 2;
  const totalBytes = headerBytes + pixels * 4;
  const buf = new ArrayBuffer(totalBytes);
  const view = new DataView(buf);
  const u8 = new Uint8Array(buf);

  // Signature '8BPS'
  u8[0] = 0x38; u8[1] = 0x42; u8[2] = 0x50; u8[3] = 0x53;
  view.setUint16(4, 1, false);       // Version 1 (PSD)
  // Bytes 6..11 reserved (0)
  view.setUint16(12, 4, false);      // Channels: R, G, B, A
  view.setUint32(14, h, false);      // Height
  view.setUint32(18, w, false);      // Width
  view.setUint16(22, 8, false);      // Depth: 8 bits/channel
  view.setUint16(24, 3, false);      // Color Mode: RGB (3)

  // Color Mode Data len (0), Image Resources len (0), Layer & Mask Info len (0)
  view.setUint32(26, 0, false);
  view.setUint32(30, 0, false);
  view.setUint32(34, 0, false);

  // Compression: 0 = Raw uncompressed
  view.setUint16(38, 0, false);

  // Planar channels: R, G, B, A
  const rOff = headerBytes;
  const gOff = rOff + pixels;
  const bOff = gOff + pixels;
  const aOff = bOff + pixels;
  for (let i = 0; i < pixels; i += 1) {
    const p = i * 4;
    u8[rOff + i] = rgba[p];
    u8[gOff + i] = rgba[p + 1];
    u8[bOff + i] = rgba[p + 2];
    u8[aOff + i] = rgba[p + 3];
  }
  return buf;
}
