import assert from 'node:assert/strict';
import test from 'node:test';
import { h264Format } from '../src/services/videoFormat.js';

const size = { width: 720, height: 1280, bitrate: 2_000_000 };
test('a device with the default format keeps it', async () => {
  assert.deepEqual(await h264Format(size, async () => true), {});
});
test('a phone without High falls back to a format it has', async () => {
  assert.deepEqual(await h264Format(size, async (_, o) => o.fullCodecString === 'avc1.42001f'), { fullCodecString: 'avc1.42001f' });
});
test('one refused format does not stop the search, and no format means no video', async () => {
  assert.deepEqual(await h264Format(size, async (_, o) => { if (!o.fullCodecString) throw new Error('no'); return true; }), { fullCodecString: 'avc1.4d0028' });
  assert.equal(await h264Format(size, async () => false), null);
});
