import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANVAS_PRESETS,
  DEFAULT_ADJUSTMENTS,
  FILTER_PRESETS,
  applyAdjustmentsToImageData,
  blurPixels,
  buildCssFilter,
  clampTransform,
  computeAutoEnhance,
  fitImageRect,
  getBlendInfo,
  getCanvasSize,
  getCssBottomFadeMask,
  isDefaultAdjustments,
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

test('applyAdjustmentsToImageData accurately transforms pixels for B&W, invert, and brightness', () => {
  assert.equal(isDefaultAdjustments(DEFAULT_ADJUSTMENTS), true);
  assert.equal(isDefaultAdjustments({ grayscale: 100 }), false);

  const pxGray = new Uint8ClampedArray([255, 0, 0, 255]);
  applyAdjustmentsToImageData(pxGray, { grayscale: 100 });
  assert.equal(pxGray[0], pxGray[1]);
  assert.equal(pxGray[1], pxGray[2]);
  assert.ok(pxGray[0] > 60 && pxGray[0] < 90);
  assert.equal(pxGray[3], 255);

  const pxInv = new Uint8ClampedArray([10, 100, 200, 255]);
  applyAdjustmentsToImageData(pxInv, { invert: 100 });
  assert.deepEqual(Array.from(pxInv), [245, 155, 55, 255]);

  const pxBright = new Uint8ClampedArray([100, 100, 100, 255]);
  applyAdjustmentsToImageData(pxBright, { brightness: 150 });
  assert.equal(pxBright[0], 150);
  assert.equal(pxBright[3], 255);
});

test('CANVAS_PRESETS and getCanvasSize cover IG, Post, Story, A4, and default 4:3', () => {
  assert.ok(CANVAS_PRESETS.length >= 5);
  assert.deepEqual(getCanvasSize('1x1'), { id: '1x1', en: '1:1 IG', my: '1:1', w: 800, h: 800 });
  assert.deepEqual(getCanvasSize('9x16'), { id: '9x16', en: '9:16 Story', my: '9:16', w: 630, h: 1120 });
  assert.deepEqual(getCanvasSize('unknown').id, '4x3');
});

test('computeAutoEnhance lifts dark flat photos and returns valid bounded adjustments', () => {
  const dark = new Uint8ClampedArray(20 * 4);
  for (let i = 0; i < dark.length; i += 4) {
    dark[i] = 40; dark[i + 1] = 42; dark[i + 2] = 45; dark[i + 3] = 255;
  }
  const boosted = computeAutoEnhance(dark);
  assert.ok(boosted.brightness > 110);
  assert.ok(boosted.contrast > 110);
  assert.ok(boosted.saturate >= 114);
  assert.equal(computeAutoEnhance(new Uint8ClampedArray(0)).brightness, 100);
});

test('getCssBottomFadeMask returns undefined at 0 and clamped linear gradient for cutouts', () => {
  assert.equal(getCssBottomFadeMask(0), undefined);
  assert.equal(getCssBottomFadeMask(-10), undefined);
  assert.equal(getCssBottomFadeMask(25), 'linear-gradient(to bottom, #000 0%, #000 75%, transparent 100%)');
  assert.equal(getCssBottomFadeMask(95), 'linear-gradient(to bottom, #000 0%, #000 40%, transparent 100%)');
});

test('blurPixels softens an edge, keeps flat colour and does not bleed hidden colour', () => {
  const row = (...px) => new Uint8ClampedArray(px.flat());
  const black = [0, 0, 0, 255];
  const white = [255, 255, 255, 255];
  const edge = blurPixels(row(black, black, black, white, white, white), 6, 1, 2);
  assert.ok(edge[8] > 40 && edge[12] < 215 && edge[8] < edge[12]);
  const flat = row(white, white, white, white);
  assert.deepEqual(blurPixels(row(white, white, white, white), 2, 2, 5), flat);
  assert.deepEqual(blurPixels(row(black, white), 2, 1, 0), row(black, white));
  const cut = blurPixels(row([0, 0, 255, 0], [255, 0, 0, 255], [255, 0, 0, 255]), 3, 1, 1.5);
  assert.ok(cut[2] === 0 && cut[0] === 255 && cut[3] > 0 && cut[3] < 255);
});
