import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { tStudio } from '../src/services/studioLocale.js';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('every photo place has a Take photo button that opens the camera', () => {
  for (const file of ['src/birthday/BirthdayStudio.jsx', 'src/coloring/PhotoSheetModal.jsx', 'src/coloring/PaintStudio.jsx', 'src/coloring/DrawStudio.jsx']) {
    assert.match(read(file), /onClick=\{\(\) => takePhoto\(/, file);
  }
  assert.match(read('src/services/takePhoto.js'), /setAttribute\('capture'/);
  const words = ['en', 'my', 'zh', 'th', 'ko', 'ja'].map((lang) => tStudio(lang, 'cam_take'));
  assert.equal(new Set(words).size, 6);
});

test('the phones let the app reach the camera', () => {
  assert.match(read('ios/App/App/Info.plist'), /<key>NSCameraUsageDescription<\/key>\s*<string>[^<]{20,}/);
  assert.match(read('android/app/src/main/AndroidManifest.xml'), /<queries>[\s\S]*android\.media\.action\.IMAGE_CAPTURE/);
});

test('the birthday song loads in the iPhone app, which gives music files no status', () => {
  assert.match(read('src/birthday/voice.js'), /!response\.ok && response\.status !== 0/);
  assert.match(read('src/birthday/soundtracks.js'), /await loadBirthdaySong\(\)/);
});
