// On-device AI Background Removal powered by MediaPipe ImageSegmenter (selfie_segmenter.tflite).
// Runs 100% locally / offline on Web, iOS, and Android — $0 per image, zero cloud uploads,
// preserves 100% of original face/subject pixels via alpha masking.
import { applyConfidenceMaskToImageData } from './proPhotoEngine.js';

let segmenterPromise = null;

function resolveMediapipeBaseUrl() {
  if (typeof window === 'undefined') return './mediapipe';
  const pathname = window.location.pathname || '';
  const rel = /\/coloring(\/|$)/.test(pathname) && !pathname.endsWith('/coloring')
    ? '../mediapipe'
    : './mediapipe';
  return new URL(rel, window.location.href).href.replace(/\/$/, '');
}

export const mediapipeBase = resolveMediapipeBaseUrl;

async function getSegmenter() {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
      const baseUrl = resolveMediapipeBaseUrl();
      const vision = await FilesetResolver.forVisionTasks(baseUrl);
      const modelAssetPath = `${baseUrl}/selfie_segmenter.tflite`;
      return ImageSegmenter.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath,
          // CPU delegate avoids WebGL context loss & shader crashes inside mobile WebViews
          // and runs a single 256×256 cutout in ~50–150ms.
          delegate: 'CPU',
        },
        runningMode: 'IMAGE',
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
    })().catch((err) => {
      segmenterPromise = null;
      throw err;
    });
  }
  return segmenterPromise;
}

// The person part of a segmenter result.
function pickPersonMask(result, segmenter) {
  const masks = result?.confidenceMasks || [];
  if (!masks.length) {
    throw new Error('AI segmenter returned no confidence mask.');
  }

  const labels = typeof segmenter.getLabels === 'function' ? segmenter.getLabels() : [];
  const firstLabel = String(labels[0] || '').toLowerCase();

  // Standard MediaPipe selfie_segmenter returns [background, person] or single [background] mask.
  let maskIdx = 0;
  let invert = false;
  if (masks.length >= 2) {
    maskIdx = firstLabel.includes('person') || firstLabel.includes('selfie') ? 0 : 1;
    invert = false;
  } else {
    // Single-mask fallback: invert if label says background or if average border confidence is high.
    const single = masks[0].getAsFloat32Array();
    const mw = masks[0].width;
    const mh = masks[0].height;
    if (firstLabel.includes('person') || firstLabel.includes('selfie')) {
      invert = false;
    } else if (firstLabel.includes('background')) {
      invert = true;
    } else {
      const cornerAvg = (
        single[0] +
        single[mw - 1] +
        single[(mh - 1) * mw] +
        single[mh * mw - 1]
      ) / 4;
      invert = cornerAvg > 0.5;
    }
  }
  return { mask: masks[maskIdx], invert };
}

/** Small, fast person mask (0-255) of a video frame or picture, for the live camera guide. */
export async function personMask(source, w, h) {
  const segmenter = await getSegmenter();
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  const result = segmenter.segment(canvas);
  try {
    const { mask, invert } = pickPersonMask(result, segmenter), v = mask.getAsFloat32Array(), out = new Uint8Array(w * h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const u = Math.max(0, Math.min(mask.width - 1.001, (x + 0.5) * mask.width / w - 0.5)), t = Math.max(0, Math.min(mask.height - 1.001, (y + 0.5) * mask.height / h - 0.5)), a = Math.floor(u), b = Math.floor(t), o = b * mask.width + a;
      const p = (v[o] * (1 - u + a) + v[o + 1] * (u - a)) * (1 - t + b) + (v[o + mask.width] * (1 - u + a) + v[o + mask.width + 1] * (u - a)) * (t - b);
      out[y * w + x] = 255 * (invert ? 1 - p : p);
    }
    return { mask: out, rgba: ctx.getImageData(0, 0, w, h).data };
  } finally { result?.close?.(); }
}

/**
 * Segment a photo on-device and return a transparent PNG data URL plus stats.
 * Supports smooth edge feathering and adjustable threshold for clean hair/shoulder cutouts.
 */
export async function runAiBackgroundRemoval(imageEl, {
  maxSide = 960,
  threshold = 0.48,
  softness = 0.22,
} = {}) {
  const natW = imageEl?.naturalWidth || imageEl?.width || 0;
  const natH = imageEl?.naturalHeight || imageEl?.height || 0;
  if (!natW || !natH) {
    throw new Error('Image is not loaded yet.');
  }

  const segmenter = await getSegmenter();
  const scale = Math.min(1, maxSide / Math.max(natW, natH));
  const cw = Math.max(16, Math.round(natW * scale));
  const ch = Math.max(16, Math.round(natH * scale));

  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(imageEl, 0, 0, cw, ch);
  const src = ctx.getImageData(0, 0, cw, ch);

  const result = segmenter.segment(off);
  try {
    const { mask: chosenMask, invert } = pickPersonMask(result, segmenter);
    const maskValues = chosenMask.getAsFloat32Array();
    const { data: outData, removedPercent, keptPercent } = applyConfidenceMaskToImageData(
      src.data,
      cw,
      ch,
      maskValues,
      chosenMask.width,
      chosenMask.height,
      { threshold, softness, invert },
    );

    ctx.putImageData(new ImageData(outData, cw, ch), 0, 0);
    return {
      dataUrl: off.toDataURL('image/png'),
      width: cw,
      height: ch,
      removedPercent,
      keptPercent,
    };
  } finally {
    if (typeof result?.close === 'function') result.close();
  }
}
