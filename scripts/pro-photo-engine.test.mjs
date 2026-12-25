import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCmykSoftProof,
  applyConfidenceMaskToImageData,
  applyCutoutBrushSpot,
  applyHslMixer,
  applyLevelsAndCurves,
  buildToneLut,
  encodePsdBuffer,
  getCssClipPath,
  magicWandErasePixels,
  removeBackgroundPixels,
  rgbToCmyk,
} from '../src/coloring/proPhotoEngine.js';

test('removeBackgroundPixels cuts out border-connected white background and keeps subject', () => {
  // 5x5 white canvas with a 3x3 dark subject in the center
  const w = 5;
  const h = 5;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = (y * w + x) * 4;
      const isCenter = x >= 1 && x <= 3 && y >= 1 && y <= 3;
      const isInnerWhite = x === 2 && y === 2;
      const val = isCenter && !isInnerWhite ? 20 : 255;
      data[p] = val;
      data[p + 1] = val;
      data[p + 2] = val;
      data[p + 3] = 255;
    }
  }
  const out = removeBackgroundPixels(data, w, h, { tolerance: 35, feather: false });
  // Corner border pixel is removed (alpha 0)
  assert.equal(out[3], 0);
  // Dark subject pixel is kept (alpha 255)
  assert.equal(out[(1 * w + 1) * 4 + 3], 255);
  // Enclosed white eye/tooth pixel inside subject is PROTECTED (alpha 255)
  assert.equal(out[(2 * w + 2) * 4 + 3], 255);

  const statsRes = removeBackgroundPixels(data, w, h, { tolerance: 35, feather: false, returnStats: true });
  assert.equal(statsRes.removedPercent, 64); // 16 of 25 outer border pixels removed
});

test('removeBackgroundPixels handles two-tone gradient backgrounds (sky top + dark bottom)', () => {
  const w = 5;
  const h = 5;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = (y * w + x) * 4;
      const isSubject = x === 2 && y === 2;
      if (isSubject) {
        data[p] = 220; data[p + 1] = 40; data[p + 2] = 40; data[p + 3] = 255; // red subject
      } else if (y < 2) {
        data[p] = 180; data[p + 1] = 215; data[p + 2] = 250; data[p + 3] = 255; // blue sky
      } else {
        data[p] = 35; data[p + 1] = 40; data[p + 2] = 45; data[p + 3] = 255; // dark table/floor
      }
    }
  }
  const { data: out, removedPercent } = removeBackgroundPixels(data, w, h, { tolerance: 30, feather: false, returnStats: true });
  assert.equal(out[3], 0);                       // top sky removed
  assert.equal(out[(4 * w + 0) * 4 + 3], 0);     // bottom dark removed
  assert.equal(out[(2 * w + 2) * 4 + 3], 255);   // red subject protected!
  assert.equal(removedPercent, 96);              // 24/25 background removed
});

test('buildToneLut and applyLevelsAndCurves shape shadows and highlights accurately', () => {
  const neutral = buildToneLut({ blackPoint: 0, midtone: 1, whitePoint: 255 });
  assert.equal(neutral[0], 0);
  assert.equal(neutral[128], 128);
  assert.equal(neutral[255], 255);

  const px = new Uint8ClampedArray([20, 128, 220, 255]);
  applyLevelsAndCurves(px, { blackPoint: 30, whitePoint: 210, midtone: 1 });
  assert.equal(px[0], 0);
  assert.equal(px[2], 255);
  assert.equal(px[3], 255);
});

test('applyHslMixer shifts targeted Red hue without affecting pure Blue', () => {
  const px = new Uint8ClampedArray([
    255, 0, 0, 255,   // pure red
    0, 0, 255, 255,   // pure blue
  ]);
  applyHslMixer(px, { red: { hue: 40, sat: 0 } });
  // Red shifted toward orange/yellow (green increased)
  assert.ok(px[1] > 100);
  // Blue untouched
  assert.deepEqual(Array.from(px.slice(4, 8)), [0, 0, 255, 255]);
});

test('rgbToCmyk and applyCmykSoftProof behave accurately for print gamut', () => {
  assert.deepEqual(rgbToCmyk(0, 0, 0), [0, 0, 0, 1]);
  assert.deepEqual(rgbToCmyk(255, 255, 255), [0, 0, 0, 0]);
  const [c, m, y, k] = rgbToCmyk(255, 0, 0);
  assert.equal(c, 0);
  assert.equal(m, 1);
  assert.equal(y, 1);
  assert.equal(k, 0);

  const px = new Uint8ClampedArray([255, 255, 255, 255]);
  applyCmykSoftProof(px);
  assert.ok(px[0] < 255 && px[0] > 235);
  assert.equal(px[3], 255);
});

test('encodePsdBuffer outputs valid 8BPS v1 8-bit RGBA PSD binary', () => {
  const rgba = new Uint8ClampedArray([
    255, 0, 0, 255,
    0, 255, 0, 128,
  ]);
  const buf = encodePsdBuffer(rgba, 2, 1);
  const view = new DataView(buf);
  const u8 = new Uint8Array(buf);
  // Magic '8BPS'
  assert.equal(String.fromCharCode(u8[0], u8[1], u8[2], u8[3]), '8BPS');
  assert.equal(view.getUint16(4, false), 1);   // version 1
  assert.equal(view.getUint16(12, false), 4);  // 4 RGBA channels
  assert.equal(view.getUint32(14, false), 1);  // height 1
  assert.equal(view.getUint32(18, false), 2);  // width 2
  assert.equal(view.getUint16(22, false), 8);  // 8-bit depth
  assert.equal(view.getUint16(24, false), 3);  // RGB color mode
  assert.equal(buf.byteLength, 40 + 8);        // 40-byte header + 8 bytes planar RGBA
  // First pixel R=255, second pixel G=255, second pixel A=128
  assert.equal(u8[40], 255);
  assert.equal(u8[43], 255);
  assert.equal(u8[47], 128);
});

test('getCssClipPath supports circle, rounded, heart, and star masks', () => {
  assert.equal(getCssClipPath('none'), undefined);
  assert.equal(getCssClipPath('circle', 200, 100), 'ellipse(25% 50% at 50% 50%)');
  assert.match(getCssClipPath('rounded'), /round/);
  assert.match(getCssClipPath('heart'), /polygon/);
  assert.match(getCssClipPath('star'), /polygon/);
});

test('applyConfidenceMaskToImageData upsamples AI mask bilinearly and respects invert', () => {
  const w = 4;
  const h = 4;
  const rgba = new Uint8ClampedArray(w * h * 4);
  rgba.fill(255);
  // 2x2 AI background mask: left column background (1.0), right column person (0.0)
  const mask = new Float32Array([
    1.0, 0.0,
    1.0, 0.0,
  ]);
  const res = applyConfidenceMaskToImageData(rgba, w, h, mask, 2, 2, {
    threshold: 0.5,
    softness: 0.2,
    invert: true,
  });
  // Left edge (background) erased
  assert.equal(res.data[3], 0);
  // Right edge (person) kept fully opaque
  assert.equal(res.data[3 * 4 + 3], 255);
  assert.equal(res.removedPercent, 50);
  assert.equal(res.keptPercent, 50);
});

test('magicWandErasePixels removes only the connected pocket tapped by the user', () => {
  const w = 5;
  const h = 5;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = (y * w + x) * 4;
      // Vertical black wall at x=2 separating left white pocket (x=0,1) and right white pocket (x=3,4)
      const val = x === 2 ? 10 : 250;
      data[p] = val; data[p + 1] = val; data[p + 2] = val; data[p + 3] = 255;
    }
  }
  const { data: out, removedCount } = magicWandErasePixels(data, w, h, 0, 2, { tolerance: 30, feather: false });
  assert.equal(removedCount, 10);              // only left 2x5 pocket erased
  assert.equal(out[3], 0);                     // left pocket removed
  assert.equal(out[2 * 4 + 3], 255);           // barrier kept
  assert.equal(out[4 * 4 + 3], 255);           // right pocket untouched!
});

test('applyCutoutBrushSpot erases stains and restores original pixels non-destructively', () => {
  const w = 12;
  const h = 12;
  const orig = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    orig[i * 4] = 200; orig[i * 4 + 1] = 100; orig[i * 4 + 2] = 50; orig[i * 4 + 3] = 255;
  }
  const work = new Uint8ClampedArray(orig);
  // Erase center spot (radius 4)
  assert.equal(applyCutoutBrushSpot(work, orig, w, h, 6, 6, 4, 'erase'), true);
  assert.equal(work[(6 * w + 6) * 4 + 3], 0);
  // Corner (0,0) outside brush radius (dist 8.49 > 4) untouched
  assert.equal(work[3], 255);

  // Restore center spot from orig
  assert.equal(applyCutoutBrushSpot(work, orig, w, h, 6, 6, 4, 'restore'), true);
  assert.equal(work[(6 * w + 6) * 4 + 3], 255);
  assert.equal(work[(6 * w + 6) * 4], 200);
});
