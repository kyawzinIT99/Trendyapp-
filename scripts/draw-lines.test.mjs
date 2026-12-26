import assert from 'node:assert/strict';
import test from 'node:test';
import { isLineStroke } from '../src/coloring/drawing.js';

test('thin pen lines and thin scratches stay above the paint', () => {
  assert.equal(isLineStroke('draw', { brush: 'pen', size: 16, erase: false }), true);
  assert.equal(isLineStroke('trace', { brush: 'pen', size: 8, erase: false }), true);
  assert.equal(isLineStroke('scratch', { brush: 'crayon', size: 16, erase: false }), true);
});

test('paint brushes, wide strokes and the eraser are not lines', () => {
  assert.equal(isLineStroke('draw', { brush: 'crayon', size: 8, erase: false }), false);
  assert.equal(isLineStroke('draw', { brush: 'pen', size: 40, erase: false }), false);
  assert.equal(isLineStroke('scratch', { brush: 'pen', size: 40, erase: false }), false);
  assert.equal(isLineStroke('draw', { brush: 'pen', size: 8, erase: true }), false);
});
