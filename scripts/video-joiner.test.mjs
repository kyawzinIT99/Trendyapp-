import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUDIO_RATE,
  MAX_TOTAL_SEC,
  applyEdgeFadePcm,
  computeFitRect,
  computeOutputSize,
  computeTransitionAlpha,
  evenDim,
  formatDuration,
  resampleToMono48k,
  validateClipPair,
} from '../src/video/videoJoiner.js';

test('evenDim always produces even H.264-safe dimensions', () => {
  assert.equal(evenDim(720), 720);
  assert.equal(evenDim(721), 720);
  assert.equal(evenDim(1), 2);
});

test('computeOutputSize handles fixed presets and auto cap', () => {
  assert.deepEqual(computeOutputSize('9:16'), { width: 720, height: 1280, id: '9:16' });
  assert.deepEqual(computeOutputSize('1:1'), { width: 720, height: 720, id: '1:1' });
  assert.deepEqual(computeOutputSize('16:9'), { width: 1280, height: 720, id: '16:9' });
  const scaled = computeOutputSize('auto', 3840, 2160);
  assert.equal(scaled.width, 1280);
  assert.equal(scaled.height, 720);
});

test('computeFitRect centers contain and cover framing accurately', () => {
  const contain = computeFitRect(1600, 900, 720, 1280, 'contain');
  assert.equal(Math.round(contain.w), 720);
  assert.equal(Math.round(contain.h), 405);
  assert.equal(Math.round(contain.x), 0);
  assert.equal(Math.round(contain.y), Math.round((1280 - 405) / 2));

  const cover = computeFitRect(1600, 900, 720, 1280, 'cover');
  assert.equal(Math.round(cover.h), 1280);
  assert.ok(cover.w > 720);
  assert.ok(cover.x < 0);
});

test('computeTransitionAlpha fades only at the interior seam', () => {
  assert.equal(computeTransitionAlpha(0, 5, { transition: 'cut', isFirst: true, isLast: false }), 1);
  assert.equal(computeTransitionAlpha(0, 5, { transition: 'fade', isFirst: true, isLast: false }), 1);
  assert.ok(computeTransitionAlpha(4.9, 5, { transition: 'fade', isFirst: true, isLast: false }) < 0.3);
  assert.ok(computeTransitionAlpha(0.1, 5, { transition: 'fade', isFirst: false, isLast: true }) < 0.3);
  assert.equal(computeTransitionAlpha(4.9, 5, { transition: 'fade', isFirst: false, isLast: true }), 1);
});

test('formatDuration and validateClipPair enforce limits cleanly', () => {
  assert.equal(formatDuration(12.34), '12.3s');
  assert.equal(formatDuration(65.2), '1:05');
  assert.equal(validateClipPair(null, { duration: 10 }).ok, false);
  assert.equal(validateClipPair({ duration: 30 }, { duration: 25 }).ok, true);
  assert.equal(validateClipPair({ duration: 50 }, { duration: MAX_TOTAL_SEC }).reason, 'too_long');
});

test('resampleToMono48k downmixes stereo and applyEdgeFadePcm tapers edges', () => {
  const left = new Float32Array(2400).fill(0.5);
  const right = new Float32Array(2400).fill(0.9);
  const mono = resampleToMono48k([left, right], 24_000, AUDIO_RATE);
  assert.equal(mono.length, 4800);
  assert.ok(Math.abs(mono[100] - 0.7) < 0.01);

  applyEdgeFadePcm(mono, AUDIO_RATE, 0.02, { fadeIn: true, fadeOut: true });
  assert.equal(mono[0], 0);
  assert.equal(mono[mono.length - 1], 0);
  assert.ok(Math.abs(mono[2400] - 0.7) < 0.01);
});
