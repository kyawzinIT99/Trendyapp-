import test from 'node:test';
import assert from 'node:assert/strict';
import { imageDataToLineArt } from '../src/coloring/photoToColoring.js';

function makeBoxImage(w, h) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = (y * w + x) * 4;
      const inside = x >= 6 && x < w - 6 && y >= 6 && y < h - 6;
      const v = inside ? 20 : 240;
      data[p] = v;
      data[p + 1] = v;
      data[p + 2] = v;
      data[p + 3] = 255;
    }
  }
  return data;
}

test('lines and sketch detect box edges as dark ink on white background', () => {
  const w = 24;
  const h = 24;
  const src = makeBoxImage(w, h);

  const lines = imageDataToLineArt(src, w, h, { style: 'lines', detail: 52 });
  const sketch = imageDataToLineArt(src, w, h, { style: 'sketch', detail: 52 });

  const countInk = (buf) => {
    let c = 0;
    for (let i = 0; i < w * h; i += 1) {
      if (buf[i * 4] < 100) c += 1;
    }
    return c;
  };

  assert.equal(lines.length, w * h * 4);
  assert.ok(countInk(lines) > 40, 'lines should contain dark outline pixels');
  assert.ok(countInk(lines) < w * h * 0.6, 'background should stay mostly white');
  assert.ok(countInk(sketch) > 20, 'sketch should detect edges');
  // Center inside solid box should remain pure white for flood fill
  assert.equal(lines[(12 * w + 12) * 4], 255);
  assert.equal(lines[(0 * w + 0) * 4], 255);
});

test('ghost mode softens dark pixels toward white while keeping full opacity', () => {
  const w = 8;
  const h = 8;
  const src = new Uint8ClampedArray(w * h * 4);
  src.fill(255);
  src[0] = 0;
  src[1] = 0;
  src[2] = 0;
  src[3] = 255;

  const ghost = imageDataToLineArt(src, w, h, { style: 'ghost' });
  assert.ok(ghost[0] > 160 && ghost[0] < 200);
  assert.equal(ghost[3], 255);
});
