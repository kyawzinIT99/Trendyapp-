// Pure on-device Photo, Filter, Shape & Text Layer engine for DrawStudio.
// Zero network uploads; all math/filter helpers work cleanly in Node tests too.
import {
  DEFAULT_PRO_COLOR,
  applyCmykSoftProof,
  applyHslMixer,
  applyLevelsAndCurves,
  applyMaskClipPath,
  hasActiveHsl,
} from './proPhotoEngine.js';

export const DEFAULT_ADJUSTMENTS = Object.freeze({
  brightness: 100,
  contrast: 100,
  saturate: 100,
  warmth: 0,
  hue: 0,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
});

export const CANVAS_PRESETS = Object.freeze([
  { id: '4x3', en: '4:3', my: '4:3', w: 900, h: 680 },
  { id: '1x1', en: '1:1 IG', my: '1:1', w: 800, h: 800 },
  { id: '4x5', en: '4:5 Post', my: '4:5', w: 720, h: 900 },
  { id: '9x16', en: '9:16 Story', my: '9:16', w: 630, h: 1120 },
  { id: 'a4', en: 'A4 Print', my: 'A4', w: 794, h: 1123 },
]);

export function getCanvasSize(ratioId = '4x3') {
  return CANVAS_PRESETS.find((p) => p.id === ratioId) || CANVAS_PRESETS[0];
}

/**
 * On-device 1-tap Auto-Enhance analyzer ($0, zero uploads).
 * Inspects luminance percentiles (p5 / p95) and average saturation to balance dark,
 * washed-out, or flat phone photos cleanly.
 */
export function computeAutoEnhance(rgba) {
  if (!rgba || rgba.length < 16) {
    return { ...DEFAULT_ADJUSTMENTS };
  }
  const hist = new Uint32Array(256);
  let total = 0;
  let satSum = 0;
  let warmSum = 0;
  const step = Math.max(4, Math.floor(rgba.length / 4 / 20000) * 4);
  for (let i = 0; i < rgba.length; i += step) {
    if (rgba[i + 3] < 32) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const lum = Math.min(255, Math.max(0, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
    hist[lum] += 1;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    satSum += maxC > 0 ? (maxC - minC) / maxC : 0;
    warmSum += (r - b) / 255;
    total += 1;
  }
  if (total === 0) return { ...DEFAULT_ADJUSTMENTS };

  let acc = 0;
  let p5 = 0;
  let p50 = 128;
  let p95 = 255;
  let found5 = false;
  let found50 = false;
  for (let v = 0; v < 256; v += 1) {
    acc += hist[v];
    if (!found5 && acc >= total * 0.05) { p5 = v; found5 = true; }
    if (!found50 && acc >= total * 0.50) { p50 = v; found50 = true; }
    if (acc >= total * 0.95) { p95 = v; break; }
  }

  const spread = Math.max(40, p95 - p5);
  const targetMid = 132;
  const brightness = Math.round(clampNum(100 + (targetMid - p50) * 0.36, 86, 132, 100));
  const contrast = Math.round(clampNum(100 + (215 - spread) * 0.28, 96, 138, 100));
  const avgSat = satSum / total;
  const saturate = Math.round(clampNum(avgSat < 0.28 ? 124 : avgSat < 0.42 ? 114 : 106, 100, 132, 110));
  const avgWarm = warmSum / total;
  // Slightly correct heavy cold blue casts without over-warming golden photos
  const warmth = Math.round(clampNum(avgWarm < -0.06 ? 14 : avgWarm > 0.14 ? -8 : 4, -18, 22, 0));

  return {
    ...DEFAULT_ADJUSTMENTS,
    brightness,
    contrast,
    saturate,
    warmth,
  };
}

export function drawVignette(ctx, width, height, strength = 0) {
  const s = clampNum(strength, 0, 100, 0) / 100;
  if (s <= 0.01) return;
  const cx = width / 2;
  const cy = height / 2;
  const innerR = Math.min(width, height) * 0.36;
  const outerR = Math.hypot(cx, cy) * 1.04;
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(10,12,24,${(s * 0.72).toFixed(3)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export const DEFAULT_PHOTO_TRANSFORM = Object.freeze({
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  flipX: false,
  flipY: false,
  fit: 'contain', // 'contain' | 'cover'
});

export const BLEND_MODES = [
  { id: 'normal', label: 'Normal', canvas: 'source-over', css: 'normal' },
  { id: 'multiply', label: 'Multiply', canvas: 'multiply', css: 'multiply' },
  { id: 'screen', label: 'Screen', canvas: 'screen', css: 'screen' },
  { id: 'overlay', label: 'Overlay', canvas: 'overlay', css: 'overlay' },
  { id: 'darken', label: 'Darken', canvas: 'darken', css: 'darken' },
  { id: 'lighten', label: 'Lighten', canvas: 'lighten', css: 'lighten' },
];

export const FILTER_PRESETS = [
  { id: 'original', en: 'Original', my: 'မူရင်း', adjust: {} },
  { id: 'vivid', en: 'Vivid', my: 'စိုပြေ', adjust: { contrast: 118, saturate: 138, brightness: 104 } },
  { id: 'warm', en: 'Warm', my: 'နွေးထွေး', adjust: { warmth: 35, saturate: 114, brightness: 103 } },
  { id: 'cool', en: 'Cool', my: 'အေးမြ', adjust: { warmth: -32, saturate: 106, brightness: 102 } },
  { id: 'bw', en: 'B&W', my: 'အဖြူအမည်း', adjust: { grayscale: 100, contrast: 115 } },
  { id: 'noir', en: 'Noir', my: 'နက်နဲ', adjust: { grayscale: 100, contrast: 155, brightness: 92 } },
  { id: 'vintage', en: 'Vintage', my: 'ရှေးဟောင်း', adjust: { sepia: 55, contrast: 96, brightness: 105, saturate: 82 } },
  { id: 'fade', en: 'Fade', my: 'မှုန်ဝါး', adjust: { contrast: 82, brightness: 110, saturate: 78 } },
  { id: 'pop', en: 'Pop Art', my: 'တောက်ပ', adjust: { contrast: 145, saturate: 175, brightness: 102 } },
  { id: 'sketch', en: 'Sketch', my: 'ခဲခြစ်', edgeStyle: 'sketch', adjust: { contrast: 115 } },
  { id: 'lines', en: 'Line Art', my: 'မျဉ်းကောက်', edgeStyle: 'lines', adjust: { contrast: 120 } },
];

export const SHAPE_TOOLS = [
  { id: 'line', en: 'Line', my: 'မျဉ်း', icon: '╱' },
  { id: 'arrow', en: 'Arrow', my: 'မြား', icon: '↗' },
  { id: 'rect', en: 'Box', my: 'လေးထောင့်', icon: '▭' },
  { id: 'circle', en: 'Circle', my: 'စက်ဝိုင်း', icon: '◯' },
  { id: 'star', en: 'Star', my: 'ကြယ်', icon: '★' },
  { id: 'heart', en: 'Heart', my: 'နှလုံး', icon: '♥' },
];

export const FONT_OPTIONS = [
  { id: 'sans', label: 'Modern', family: '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif' },
  { id: 'myanmar', label: 'မြန်မာ', family: '"Noto Sans Myanmar Variable", "Noto Sans Myanmar", system-ui, sans-serif' },
  { id: 'rounded', label: 'Rounded', family: '"Outfit", "Trebuchet MS", "Plus Jakarta Sans", sans-serif' },
  { id: 'serif', label: 'Serif', family: 'Georgia, "Times New Roman", serif' },
  { id: 'mono', label: 'Mono', family: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
];

function clampNum(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeAdjustments(adj = {}) {
  return {
    brightness: clampNum(adj.brightness, 20, 200, DEFAULT_ADJUSTMENTS.brightness),
    contrast: clampNum(adj.contrast, 20, 220, DEFAULT_ADJUSTMENTS.contrast),
    saturate: clampNum(adj.saturate, 0, 250, DEFAULT_ADJUSTMENTS.saturate),
    warmth: clampNum(adj.warmth, -100, 100, DEFAULT_ADJUSTMENTS.warmth),
    hue: clampNum(adj.hue, -180, 180, DEFAULT_ADJUSTMENTS.hue),
    blur: clampNum(adj.blur, 0, 16, DEFAULT_ADJUSTMENTS.blur),
    grayscale: clampNum(adj.grayscale, 0, 100, DEFAULT_ADJUSTMENTS.grayscale),
    sepia: clampNum(adj.sepia, 0, 100, DEFAULT_ADJUSTMENTS.sepia),
    invert: clampNum(adj.invert, 0, 100, DEFAULT_ADJUSTMENTS.invert),
  };
}

export function buildCssFilter(raw = {}) {
  const a = normalizeAdjustments(raw);
  const parts = [];
  if (a.brightness !== 100) parts.push(`brightness(${a.brightness}%)`);
  if (a.contrast !== 100) parts.push(`contrast(${a.contrast}%)`);
  // Warmth shifts gently between warm golden sepia/hue and crisp cool hue.
  const effSepia = Math.min(100, Math.round(a.sepia + (a.warmth > 0 ? a.warmth * 0.42 : 0)));
  const effHue = Math.round(a.hue + (a.warmth < 0 ? a.warmth * 0.35 : a.warmth * -0.06));
  const effSat = Math.max(0, Math.round(a.saturate + (a.warmth > 0 ? a.warmth * 0.15 : a.warmth * -0.05)));
  if (effSat !== 100) parts.push(`saturate(${effSat}%)`);
  if (effHue !== 0) parts.push(`hue-rotate(${effHue}deg)`);
  if (a.grayscale > 0) parts.push(`grayscale(${a.grayscale}%)`);
  if (effSepia > 0) parts.push(`sepia(${effSepia}%)`);
  if (a.invert > 0) parts.push(`invert(${a.invert}%)`);
  if (a.blur > 0) parts.push(`blur(${a.blur}px)`);
  return parts.length ? parts.join(' ') : 'none';
}

export function clampTransform(t = {}) {
  return {
    x: clampNum(t.x, -1200, 1200, 0),
    y: clampNum(t.y, -1200, 1200, 0),
    scale: clampNum(t.scale, 0.15, 5, 1),
    rotation: clampNum(t.rotation, -180, 180, 0),
    flipX: Boolean(t.flipX),
    flipY: Boolean(t.flipY),
    fit: t.fit === 'cover' ? 'cover' : 'contain',
  };
}

export function fitImageRect(imgW, imgH, canvasW, canvasH, fit = 'contain') {
  const iw = Math.max(1, Number(imgW) || 1);
  const ih = Math.max(1, Number(imgH) || 1);
  const cw = Math.max(1, Number(canvasW) || 1);
  const ch = Math.max(1, Number(canvasH) || 1);
  const scale = fit === 'cover'
    ? Math.max(cw / iw, ch / ih)
    : Math.min(cw / iw, ch / ih);
  const w = iw * scale;
  const h = ih * scale;
  return {
    x: (cw - w) / 2,
    y: (ch - h) / 2,
    w,
    h,
    scale,
  };
}

export function getBlendInfo(id) {
  return BLEND_MODES.find((b) => b.id === id) || BLEND_MODES[0];
}

export function getFontFamily(id) {
  return (FONT_OPTIONS.find((f) => f.id === id) || FONT_OPTIONS[0]).family;
}

export function rgbToHex(r, g, b) {
  const hex = (n) => Math.max(0, Math.min(255, Math.round(Number(n) || 0))).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

export function drawBackground(ctx, width, height, { mode, foilTheme, foilThemes, bgColor }) {
  ctx.clearRect(0, 0, width, height);
  if (mode === 'scratch') {
    const theme = foilThemes.find((t) => t.id === foilTheme) || foilThemes[0];
    const grad = ctx.createLinearGradient(0, 0, width, height);
    theme.stops.forEach((c, i) => grad.addColorStop(i / Math.max(1, theme.stops.length - 1), c));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }
  if (bgColor && bgColor !== 'transparent') {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);
  }
}

export function isDefaultAdjustments(raw = {}) {
  const a = normalizeAdjustments(raw);
  return Object.keys(DEFAULT_ADJUSTMENTS).every((k) => a[k] === DEFAULT_ADJUSTMENTS[k]);
}

// Pure cross-platform RGBA pixel filter (works identically on Web, Android WebView & iOS WKWebView
// even where CanvasRenderingContext2D.filter is ignored).
export function applyAdjustmentsToImageData(data, raw = {}) {
  const a = normalizeAdjustments(raw);
  const bright = a.brightness / 100;
  const contrast = a.contrast / 100;
  const effSat = Math.max(0, (a.saturate + (a.warmth > 0 ? a.warmth * 0.15 : a.warmth * -0.05)) / 100);
  const grayMix = a.grayscale / 100;
  const sepiaMix = Math.min(1, (a.sepia + (a.warmth > 0 ? a.warmth * 0.42 : 0)) / 100);
  const invertMix = a.invert / 100;
  const warmShift = a.warmth * 0.42;
  const hueRad = ((a.hue + (a.warmth < 0 ? a.warmth * 0.35 : a.warmth * -0.06)) * Math.PI) / 180;
  const cosH = Math.cos(hueRad);
  const sinH = Math.sin(hueRad);
  const hasHue = Math.abs(hueRad) > 0.001;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] * bright;
    let g = data[i + 1] * bright;
    let b = data[i + 2] * bright;

    // Contrast around mid-gray (128)
    r = (r - 128) * contrast + 128;
    g = (g - 128) * contrast + 128;
    b = (b - 128) * contrast + 128;

    // Warm / cool balance shift
    if (warmShift !== 0) {
      r += warmShift;
      g += warmShift * 0.18;
      b -= warmShift * 0.9;
    }

    // Saturation
    if (effSat !== 1) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lum + (r - lum) * effSat;
      g = lum + (g - lum) * effSat;
      b = lum + (b - lum) * effSat;
    }

    // Hue rotation matrix
    if (hasHue) {
      const nr = r * (0.213 + cosH * 0.787 - sinH * 0.213)
        + g * (0.715 - cosH * 0.715 - sinH * 0.715)
        + b * (0.072 - cosH * 0.072 + sinH * 0.928);
      const ng = r * (0.213 - cosH * 0.213 + sinH * 0.143)
        + g * (0.715 + cosH * 0.285 + sinH * 0.140)
        + b * (0.072 - cosH * 0.072 - sinH * 0.283);
      const nb = r * (0.213 - cosH * 0.213 - sinH * 0.787)
        + g * (0.715 - cosH * 0.715 + sinH * 0.715)
        + b * (0.072 + cosH * 0.928 + sinH * 0.072);
      r = nr;
      g = ng;
      b = nb;
    }

    // Grayscale
    if (grayMix > 0) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = r * (1 - grayMix) + lum * grayMix;
      g = g * (1 - grayMix) + lum * grayMix;
      b = b * (1 - grayMix) + lum * grayMix;
    }

    // Sepia
    if (sepiaMix > 0) {
      const sr = 0.393 * r + 0.769 * g + 0.189 * b;
      const sg = 0.349 * r + 0.686 * g + 0.168 * b;
      const sb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = r * (1 - sepiaMix) + sr * sepiaMix;
      g = g * (1 - sepiaMix) + sg * sepiaMix;
      b = b * (1 - sepiaMix) + sb * sepiaMix;
    }

    // Invert
    if (invertMix > 0) {
      r = r * (1 - invertMix) + (255 - r) * invertMix;
      g = g * (1 - invertMix) + (255 - g) * invertMix;
      b = b * (1 - invertMix) + (255 - b) * invertMix;
    }

    data[i] = Math.min(255, Math.max(0, Math.round(r)));
    data[i + 1] = Math.min(255, Math.max(0, Math.round(g)));
    data[i + 2] = Math.min(255, Math.max(0, Math.round(b)));
  }
  return data;
}

// Three box passes come close to a Gaussian blur. Canvas filters are missing in many Safari versions.
export function blurPixels(data, w, h, sigma) {
  const radius = Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2);
  if (!(radius > 0)) return data;
  let from = new Float32Array(data.length);
  let to = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    from[i] = data[i] * a;
    from[i + 1] = data[i + 1] * a;
    from[i + 2] = data[i + 2] * a;
    from[i + 3] = data[i + 3];
  }
  const size = radius * 2 + 1;
  const pass = (lines, count, lineStep, step) => {
    for (let line = 0; line < lines; line += 1) {
      for (let c = 0; c < 4; c += 1) {
        const start = line * lineStep + c;
        const at = (n) => from[start + Math.min(count - 1, Math.max(0, n)) * step];
        let sum = 0;
        for (let n = -radius; n <= radius; n += 1) sum += at(n);
        for (let n = 0; n < count; n += 1) {
          to[start + n * step] = sum / size;
          sum += at(n + radius + 1) - at(n - radius);
        }
      }
    }
    [from, to] = [to, from];
  };
  for (let k = 0; k < 3; k += 1) {
    pass(h, w, w * 4, 4);
    pass(w, h, 4, w * 4);
  }
  for (let i = 0; i < data.length; i += 4) {
    const a = from[i + 3] / 255;
    data[i] = a ? from[i] / a : 0;
    data[i + 1] = a ? from[i + 1] / a : 0;
    data[i + 2] = a ? from[i + 2] / a : 0;
    data[i + 3] = from[i + 3];
  }
  return data;
}

export function getCssBottomFadeMask(fadePercent = 0) {
  const f = clampNum(fadePercent, 0, 60, 0);
  if (f <= 0) return undefined;
  const solidStop = Math.round(100 - f);
  return `linear-gradient(to bottom, #000 0%, #000 ${solidStop}%, transparent 100%)`;
}

function applyBottomFadeToCanvas(source, w, h, fadePercent) {
  const f = clampNum(fadePercent, 0, 60, 0);
  if (f <= 0 || typeof document === 'undefined') return source;
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(w));
  off.height = Math.max(1, Math.round(h));
  const octx = off.getContext('2d');
  octx.drawImage(source, 0, 0, off.width, off.height);
  const solidRatio = Math.max(0, Math.min(1, 1 - f / 100));
  const g = octx.createLinearGradient(0, 0, 0, off.height);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(solidRatio, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  octx.globalCompositeOperation = 'destination-in';
  octx.fillStyle = g;
  octx.fillRect(0, 0, off.width, off.height);
  octx.globalCompositeOperation = 'source-over';
  return off;
}

export function renderPhotoLayer(ctx, img, width, height, {
  transform = DEFAULT_PHOTO_TRANSFORM,
  opacity = 1,
  adjustments = DEFAULT_ADJUSTMENTS,
  blendMode = 'normal',
  mask = 'none',
  proColor = DEFAULT_PRO_COLOR,
  shadowBlur = 0,
  bottomFade = 0,
} = {}) {
  const iw = img?.naturalWidth || img?.width || 0;
  const ih = img?.naturalHeight || img?.height || 0;
  if (!iw || !ih) return;

  const tr = clampTransform(transform);
  const normAdj = normalizeAdjustments(adjustments);
  const rect = fitImageRect(iw, ih, width, height, tr.fit);
  const blend = getBlendInfo(blendMode);
  const pc = proColor || DEFAULT_PRO_COLOR;
  const hasPro =
    Number(pc.blackPoint || 0) !== 0 ||
    Number(pc.midtone ?? 1) !== 1 ||
    Number(pc.whitePoint ?? 255) !== 255 ||
    Number(pc.curveShadows || 0) !== 0 ||
    Number(pc.curveHighlights || 0) !== 0 ||
    Boolean(pc.cmykProof) ||
    hasActiveHsl(pc.hsl);
  let source = img;

  // Bake color adjustments + Levels/Curves/HSL/CMYK via pixel processor for exact cross-platform export!
  if ((!isDefaultAdjustments(normAdj) || hasPro) && typeof document !== 'undefined') {
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(rect.w));
    off.height = Math.max(1, Math.round(rect.h));
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.drawImage(img, 0, 0, off.width, off.height);
    const imgData = octx.getImageData(0, 0, off.width, off.height);
    blurPixels(imgData.data, off.width, off.height, normAdj.blur);
    if (!isDefaultAdjustments(normAdj)) applyAdjustmentsToImageData(imgData.data, normAdj);
    if (hasPro) {
      applyLevelsAndCurves(imgData.data, pc);
      applyHslMixer(imgData.data, pc.hsl);
      if (pc.cmykProof) applyCmykSoftProof(imgData.data);
    }
    octx.putImageData(imgData, 0, 0);
    source = off;
  }

  if (bottomFade > 0) {
    source = applyBottomFadeToCanvas(source, rect.w, rect.h, bottomFade);
  }

  ctx.save();
  ctx.globalAlpha = clampNum(opacity, 0, 1, 1);
  ctx.globalCompositeOperation = blend.canvas;
  ctx.translate(width / 2 + tr.x, height / 2 + tr.y);
  ctx.rotate((tr.rotation * Math.PI) / 180);
  ctx.scale(tr.flipX ? -tr.scale : tr.scale, tr.flipY ? -tr.scale : tr.scale);
  if (mask && mask !== 'none') {
    applyMaskClipPath(ctx, mask, -rect.w / 2, -rect.h / 2, rect.w, rect.h);
  }
  const sb = clampNum(shadowBlur, 0, 60, 0);
  if (sb > 0) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.48)';
    ctx.shadowBlur = sb;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(sb * 0.28);
  }
  ctx.drawImage(source, -rect.w / 2, -rect.h / 2, rect.w, rect.h);
  ctx.restore();
}

function drawStarPath(ctx, cx, cy, outerR, innerR, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawHeartPath(ctx, x, y, w, h) {
  const topY = y + h * 0.28;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + h);
  ctx.bezierCurveTo(x, y + h * 0.68, x, y, x + w * 0.3, y);
  ctx.bezierCurveTo(x + w * 0.44, y, x + w / 2, topY * 0.55 + y * 0.45, x + w / 2, topY);
  ctx.bezierCurveTo(x + w / 2, topY * 0.55 + y * 0.45, x + w * 0.56, y, x + w * 0.7, y);
  ctx.bezierCurveTo(x + w, y, x + w, y + h * 0.68, x + w / 2, y + h);
  ctx.closePath();
}

export function drawShape(ctx, shape) {
  if (!shape || shape.visible === false) return;
  const {
    kind = 'rect',
    x1 = 0,
    y1 = 0,
    x2 = 0,
    y2 = 0,
    stroke = '#1b1340',
    fill = '',
    strokeWidth = 4,
    opacity = 1,
  } = shape;

  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;

  ctx.save();
  ctx.globalAlpha = clampNum(opacity, 0.05, 1, 1);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill || 'transparent';
  ctx.lineWidth = Math.max(1, Number(strokeWidth) || 4);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'line') {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else if (kind === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = Math.max(12, strokeWidth * 3.2);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  } else if (kind === 'rect') {
    ctx.beginPath();
    ctx.rect(minX, minY, w, h);
    if (fill) ctx.fill();
    if (strokeWidth > 0) ctx.stroke();
  } else if (kind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    if (fill) ctx.fill();
    if (strokeWidth > 0) ctx.stroke();
  } else if (kind === 'star') {
    const outerR = Math.max(4, Math.min(w, h) / 2);
    drawStarPath(ctx, cx, cy, outerR, outerR * 0.44, 5);
    if (fill) ctx.fill();
    if (strokeWidth > 0) ctx.stroke();
  } else if (kind === 'heart') {
    drawHeartPath(ctx, minX, minY, Math.max(6, w), Math.max(6, h));
    if (fill) ctx.fill();
    if (strokeWidth > 0) ctx.stroke();
  }

  ctx.restore();
}

export function measureTextLayerBox(ctx, item) {
  const fontSize = clampNum(item.fontSize, 12, 180, 44);
  const weight = item.bold ? '800' : '600';
  const family = getFontFamily(item.font);
  ctx.font = `${weight} ${fontSize}px ${family}`;
  const lines = String(item.text || '').split('\n');
  let maxW = 0;
  for (const line of lines) {
    maxW = Math.max(maxW, ctx.measureText(line || ' ').width);
  }
  const lineHeight = fontSize * 1.24;
  const padX = item.bg ? Math.round(fontSize * 0.36) : 8;
  const padY = item.bg ? Math.round(fontSize * 0.22) : 6;
  return {
    w: maxW + padX * 2,
    h: lines.length * lineHeight + padY * 2,
    lineHeight,
    lines,
    fontSize,
    font: `${weight} ${fontSize}px ${family}`,
  };
}

export function drawTextLayer(ctx, item, selected = false) {
  if (!item || item.visible === false || !String(item.text || '').trim()) return;
  const { w, h, lineHeight, lines, fontSize, font } = measureTextLayerBox(ctx, item);
  const x = Number(item.x) || 0;
  const y = Number(item.y) || 0;
  const rot = ((Number(item.rotation) || 0) * Math.PI) / 180;

  ctx.save();
  ctx.globalAlpha = clampNum(item.opacity, 0.05, 1, 1);
  ctx.translate(x, y);
  ctx.rotate(rot);

  if (item.bg && item.bg !== 'transparent') {
    const r = Math.min(20, Math.round(fontSize * 0.3));
    ctx.fillStyle = item.bg;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(-w / 2, -h / 2, w, h, r);
    } else {
      ctx.rect(-w / 2, -h / 2, w, h);
    }
    ctx.fill();
  }

  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = -((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, i) => {
    const ly = startY + i * lineHeight;
    if (item.outline && item.outline !== 'transparent') {
      ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.14));
      ctx.lineJoin = 'round';
      ctx.strokeStyle = item.outline;
      ctx.strokeText(line, 0, ly);
    }
    ctx.fillStyle = item.color || '#1b1340';
    ctx.fillText(line, 0, ly);
  });

  if (selected) {
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#6366f1';
    ctx.strokeRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
    ctx.setLineDash([]);
  }

  ctx.restore();
}

export function hitTestTextLayer(ctx, layers, px, py) {
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const item = layers[i];
    if (!item || item.type !== 'text' || item.visible === false || item.locked) continue;
    const { w, h } = measureTextLayerBox(ctx, item);
    const dx = px - (Number(item.x) || 0);
    const dy = py - (Number(item.y) || 0);
    const rot = -((Number(item.rotation) || 0) * Math.PI) / 180;
    const lx = dx * Math.cos(rot) - dy * Math.sin(rot);
    const ly = dx * Math.sin(rot) + dy * Math.cos(rot);
    if (Math.abs(lx) <= w / 2 + 10 && Math.abs(ly) <= h / 2 + 10) {
      return item;
    }
  }
  return null;
}

export function drawPhotoObject(ctx, obj, selected = false) {
  if (!obj || obj.visible === false || !obj._img?.naturalWidth) return;
  const w = Math.max(20, (Number(obj.w) || 260) * (Number(obj.scale) || 1));
  const h = Math.max(20, (Number(obj.h) || 200) * (Number(obj.scale) || 1));
  const x = Number(obj.x) || 0;
  const y = Number(obj.y) || 0;
  const rot = ((Number(obj.rotation) || 0) * Math.PI) / 180;
  const blend = getBlendInfo(obj.blendMode);
  const srcImg = obj.bottomFade > 0 ? applyBottomFadeToCanvas(obj._img, w, h, obj.bottomFade) : obj._img;

  ctx.save();
  ctx.globalAlpha = clampNum(obj.opacity, 0.05, 1, 1);
  ctx.globalCompositeOperation = blend.canvas;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(obj.flipX ? -1 : 1, obj.flipY ? -1 : 1);
  ctx.save();
  if (obj.mask && obj.mask !== 'none') {
    applyMaskClipPath(ctx, obj.mask, -w / 2, -h / 2, w, h);
  }
  const sb = clampNum(obj.shadowBlur, 0, 60, 0);
  if (sb > 0) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.48)';
    ctx.shadowBlur = sb;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(sb * 0.28);
  }
  ctx.drawImage(srcImg, -w / 2, -h / 2, w, h);
  ctx.restore();

  if (selected) {
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#0ea5e9';
    ctx.strokeRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6);
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function hitTestPhotoLayer(layers, px, py) {
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const item = layers[i];
    if (!item || item.type !== 'photo' || item.visible === false || item.locked) continue;
    const w = Math.max(20, (Number(item.w) || 260) * (Number(item.scale) || 1));
    const h = Math.max(20, (Number(item.h) || 200) * (Number(item.scale) || 1));
    const dx = px - (Number(item.x) || 0);
    const dy = py - (Number(item.y) || 0);
    const rot = -((Number(item.rotation) || 0) * Math.PI) / 180;
    const lx = dx * Math.cos(rot) - dy * Math.sin(rot);
    const ly = dx * Math.sin(rot) + dy * Math.cos(rot);
    if (Math.abs(lx) <= w / 2 + 8 && Math.abs(ly) <= h / 2 + 8) {
      return item;
    }
  }
  return null;
}

export function renderDesignObjects(ctx, objects, { draftShape = null, selectedId = null, showSelection = true } = {}) {
  for (const obj of objects || []) {
    if (obj.visible === false) continue;
    if (obj.type === 'shape') drawShape(ctx, obj);
    else if (obj.type === 'photo') drawPhotoObject(ctx, obj, showSelection && obj.id === selectedId);
    else if (obj.type === 'text') drawTextLayer(ctx, obj, showSelection && obj.id === selectedId);
  }
  if (draftShape) drawShape(ctx, draftShape);
}
