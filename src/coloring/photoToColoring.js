// Pure on-device Photo -> Coloring Page converter (Canvas 2D, zero network uploads).
// Supports three styles:
//   'lines'  -> crisp bold black ink outlines on pure white (best for Paint Live flood fill & printing)
//   'sketch' -> finer pencil-like line detail (best for portraits & pets)
//   'ghost'  -> soft faded photo guide underneath so kids can trace/paint colors right over it

/**
 * Compute grayscale edge-detected black-on-white RGBA pixels from raw RGBA ImageData.
 * Exported so it can be unit-tested cleanly in Node without a DOM.
 */
export function imageDataToLineArt(data, width, height, { detail = 50, style = 'lines' } = {}) {
  const n = width * height;
  const out = new Uint8ClampedArray(n * 4);

  if (style === 'ghost') {
    for (let i = 0; i < n; i += 1) {
      const p = i * 4;
      // Fade toward white so kids can see the subject softly while painting over it.
      out[p] = Math.round(data[p] * 0.32 + 255 * 0.68);
      out[p + 1] = Math.round(data[p + 1] * 0.32 + 255 * 0.68);
      out[p + 2] = Math.round(data[p + 2] * 0.32 + 255 * 0.68);
      out[p + 3] = 255;
    }
    return out;
  }

  // 1. Convert to luminance
  const gray = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const p = i * 4;
    gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }

  // 2. Light 3x3 box blur to suppress camera sensor noise
  const smooth = new Float32Array(n);
  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - 1);
    const y1 = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(width - 1, x + 1);
      let sum = 0;
      let count = 0;
      for (let yy = y0; yy <= y1; yy += 1) {
        const row = yy * width;
        for (let xx = x0; xx <= x1; xx += 1) {
          sum += gray[row + xx];
          count += 1;
        }
      }
      smooth[y * width + x] = sum / count;
    }
  }

  // 3. Sobel edge magnitude
  const clampedDetail = Math.max(10, Math.min(90, Number(detail) || 50));
  const threshold = style === 'sketch'
    ? Math.round(82 - clampedDetail * 0.62)
    : Math.round(112 - clampedDetail * 0.78);

  const edge = new Uint8Array(n);
  for (let y = 1; y < height - 1; y += 1) {
    const up = (y - 1) * width;
    const mid = y * width;
    const dn = (y + 1) * width;
    for (let x = 1; x < width - 1; x += 1) {
      const gx =
        -smooth[up + x - 1] + smooth[up + x + 1]
        - 2 * smooth[mid + x - 1] + 2 * smooth[mid + x + 1]
        - smooth[dn + x - 1] + smooth[dn + x + 1];
      const gy =
        -smooth[up + x - 1] - 2 * smooth[up + x] - smooth[up + x + 1]
        + smooth[dn + x - 1] + 2 * smooth[dn + x] + smooth[dn + x + 1];
      const mag = Math.abs(gx) + Math.abs(gy);
      if (mag >= threshold) {
        edge[mid + x] = 1;
      }
    }
  }

  // 4. For 'lines' mode, thicken edges by 1px so flood-fill stays cleanly inside outlines.
  for (let i = 0; i < n; i += 1) {
    const p = i * 4;
    let isInk = edge[i] === 1;
    if (!isInk && style === 'lines') {
      const x = i % width;
      const y = (i - x) / width;
      if (x > 0 && edge[i - 1]) isInk = true;
      else if (x + 1 < width && edge[i + 1]) isInk = true;
      else if (y > 0 && edge[i - width]) isInk = true;
      else if (y + 1 < height && edge[i + width]) isInk = true;
    }
    const v = isInk ? 22 : 255;
    out[p] = v;
    out[p + 1] = v;
    out[p + 2] = v;
    out[p + 3] = 255;
  }

  return out;
}

export function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image. Try a JPG, PNG, or WebP photo.'));
    };
    img.src = url;
  });
}

export function photoToColoringImage(sourceImg, { style = 'lines', detail = 50, maxSide = 1000 } = {}) {
  const iw = sourceImg.naturalWidth || sourceImg.width;
  const ih = sourceImg.naturalHeight || sourceImg.height;
  const scale = Math.min(1, maxSide / Math.max(iw, ih));
  const w = Math.max(16, Math.round(iw * scale));
  const h = Math.max(16, Math.round(ih * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(sourceImg, 0, 0, w, h);

  const src = ctx.getImageData(0, 0, w, h);
  const converted = imageDataToLineArt(src.data, w, h, { style, detail });
  const dst = new ImageData(converted, w, h);
  ctx.putImageData(dst, 0, 0);

  return new Promise((resolve, reject) => {
    const outImg = new Image();
    outImg.onload = () => resolve(outImg);
    outImg.onerror = () => reject(new Error('Could not prepare coloring outline.'));
    outImg.src = work.toDataURL('image/png');
  });
}
