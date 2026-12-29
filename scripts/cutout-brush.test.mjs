import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCutoutBrushLine } from '../src/coloring/proPhotoEngine.js';

test('a quick swipe of the cutout brush is one line, not dots, and Restore brings it back', () => {
  const w = 300, h = 60, orig = new Uint8ClampedArray(w * h * 4).fill(200), work = orig.slice(), a = (x) => work[(30 * w + x) * 4 + 3];
  orig.forEach((_, i) => { if (i % 4 === 3) { orig[i] = 255; work[i] = 255; } });
  assert.ok(applyCutoutBrushLine(work, orig, w, h, { px: 30, py: 30 }, { px: 270, py: 30 }, 12, 'erase'));
  for (let x = 40; x <= 270; x += 1) assert.ok(a(x) < 10, `erased at ${x}`);
  assert.equal(a(5), 255); assert.equal(work[(5 * w + 150) * 4 + 3], 255);
  applyCutoutBrushLine(work, orig, w, h, { px: 30, py: 30 }, { px: 270, py: 30 }, 12, 'restore');
  for (let x = 40; x <= 270; x += 1) assert.ok(a(x) > 245, `restored at ${x}`);
  assert.ok(!applyCutoutBrushLine(new Uint8ClampedArray(w * h * 4), null, w, h, null, { px: 50, py: 30 }, 12, 'erase'));
});
