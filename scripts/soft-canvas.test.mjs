import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { softContext } from '../src/coloring/softContext.js';

test('a painting surface is always asked for as the kind Android cannot lose', () => {
  let asked; softContext({ getContext: (...a) => { asked = a; } });
  assert.deepEqual(asked, ['2d', { willReadFrequently: true }]);
});

test('Paint, Draw and Time-Lapse never make an ordinary canvas', () => {
  for (const file of ['paint.js', 'drawing.js', 'PaintStudio.jsx', 'DrawStudio.jsx', 'TimeLapseModal.jsx'])
    assert.doesNotMatch(readFileSync(new URL('../src/coloring/' + file, import.meta.url), 'utf8'), /\.getContext\(/, file);
});
