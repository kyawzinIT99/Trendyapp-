import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADJUSTMENTS,
  FILTER_PRESETS,
  buildCssFilter,
  clampTransform,
  fitImageRect,
  getBlendInfo,
  normalizeAdjustments,
  rgbToHex,
} from '../src/coloring/photoEditor.js';
import { BRUSH_TOOLS } from '../src/coloring/drawing.js';

test('buildCssFilter omits defaults and encodes warmth, bw, blur cleanly', () => {
  assert.equal(buildCssFilter(DEFAULT_ADJUSTMENTS), 'none');
  const warm = buildCssFilter({ warmth: 40, brightness: 110, contrast: 120 });
  assert.match(warm, /brightness\(110%\)/);
  assert.match(warm, /contrast\(120%\)/);
  assert.match(warm, /sepia\(/);
  assert.equal(buildCssFilter({ grayscale: 100, blur: 3 }), 'grayscale(100%) blur(3px)');
  assert.equal(normalizeAdjustments({ brightness: 999, blur: -5 }).brightness, 200);
  assert.equal(normalizeAdjustments({ brightness: 999, blur: -5 }).blur, 0);
});

test('FILTER_PRESETS include non-destructive Sketch and Line Art modes', () => {
  const ids = FILTER_PRESETS.map((p) => p.id);
  assert.ok(ids.includes('original'));
  assert.ok(ids.includes('sketch'));
  assert.ok(ids.includes('lines'));
  assert.equal(FILTER_PRESETS.find((p) => p.id === 'sketch').edgeStyle, 'sketch');
  assert.equal(FILTER_PRESETS.find((p) => p.id === 'lines').edgeStyle, 'lines');
});

test('clampTransform and fitImageRect behave accurately for contain and cover', () => {
  const clamped = clampTransform({ x: 5000, y: -5000, scale: 99, rotation: 360, flipX: 1, fit: 'cover' });
  assert.equal(clamped.x, 1200);
  assert.equal(clamped.y, -1200);
  assert.equal(clamped.scale, 5);
  assert.equal(clamped.rotation, 180);
  assert.equal(clamped.flipX, true);
  assert.equal(clamped.fit, 'cover');

  const contain = fitImageRect(1000, 500, 900, 680, 'contain');
  assert.equal(Math.round(contain.w), 900);
  assert.equal(Math.round(contain.h), 450);
  assert.equal(Math.round(contain.x), 0);
  assert.equal(Math.round(contain.y), 115);

  const cover = fitImageRect(1000, 500, 900, 680, 'cover');
  assert.equal(Math.round(cover.h), 680);
  assert.ok(cover.w > 900);
});

test('rgbToHex, blend modes, and highlighter brush tool are wired', () => {
  assert.equal(rgbToHex(255, 209, 102), '#ffd166');
  assert.equal(rgbToHex(-4, 300, 15.6), '#00ff10');
  assert.equal(getBlendInfo('multiply').canvas, 'multiply');
  assert.equal(getBlendInfo('unknown').canvas, 'source-over');
  assert.ok(BRUSH_TOOLS.some((b) => b.id === 'highlighter'));
});
