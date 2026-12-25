import test from 'node:test';
import assert from 'node:assert/strict';
import { COPY_COUNTS, DESIGNS, sheetLayout } from '../src/coloring/photoSheet.js';
import { tStudio } from '../src/services/studioLocale.js';

test('every choice puts exactly that many equal copies on the page without overlap', () => {
  for (const paper of ['a4', 'a5', 'letter', 'square']) for (const count of COPY_COUNTS) for (const aspect of [0.56, 0.75, 1, 1.33, 1.78]) for (const fit of ['whole', 'fill']) {
    const page = sheetLayout({ count, paper, aspect, fit });
    assert.equal(page.boxes.length, count);
    page.boxes.forEach((a, i) => {
      assert.ok(a.w > 20 && a.h > 20 && a.x > 0 && a.y > 0 && a.x + a.w < page.width && a.y + a.h < page.height);
      assert.ok(Math.abs(a.w - page.boxes[0].w) < 0.01 && Math.abs(a.h - page.boxes[0].h) < 0.01);
      if (fit === 'whole') assert.ok(Math.abs(a.w / a.h - aspect) < 0.001, 'the photo is not stretched or cropped');
      for (const b of page.boxes.slice(i + 1)) assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01);
    });
  }
});

test('the paper turns sideways when that makes the copies bigger', () => {
  const two = sheetLayout({ count: 2, paper: 'a4', aspect: 0.75 });
  assert.ok(two.width > two.height && two.ptW > two.ptH);
  assert.ok(sheetLayout({ count: 6, paper: 'a4', aspect: 1 }).height > 2000);
});

test('unknown choices fall back safely', () => {
  assert.equal(sheetLayout({ count: 7, paper: 'x', aspect: NaN }).boxes.length, 6);
});

test('the Duplicate tool speaks all six languages', () => {
  for (const key of ['dup', 'dup_title', 'dup_pdf', 'dup_paint', 'dup_private']) {
    const words = ['en', 'my', 'zh', 'th', 'ko', 'ja'].map((lang) => tStudio(lang, key));
    assert.equal(new Set(words).size, 6, key);
  }
});

test('Big & small keeps the exact number of copies, in two sizes, without overlap', () => {
  for (const paper of ['a4', 'a5', 'letter', 'square']) for (const count of COPY_COUNTS.filter((n) => n > 2)) for (const aspect of [0.6, 1, 1.6]) {
    const page = sheetLayout({ count, paper, aspect, mixed: true });
    assert.equal(page.boxes.length, count);
    assert.equal(new Set(page.boxes.map((b) => Math.round(b.w))).size, 2);
    page.boxes.forEach((a, i) => {
      assert.ok(a.x > 0 && a.y > 0 && a.x + a.w < page.width && a.y + a.h < page.height);
      for (const b of page.boxes.slice(i + 1)) assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01);
    });
  }
  assert.equal(sheetLayout({ count: 2, mixed: true }).boxes.length, 2);
});

test('every design has a name in all six languages and saving never waits for an idle screen', async () => {
  for (const lang of ['en', 'my', 'zh', 'th', 'ko', 'ja']) for (const id of DESIGNS) assert.notEqual(tStudio(lang, `dup_d_${id}`), `dup_d_${id}`);
  const { readFile } = await import('node:fs/promises');
  for (const file of ['photoSheet.js', 'PaintStudio.jsx', 'DrawStudio.jsx']) {
    assert.doesNotMatch(await readFile(new URL(`../src/coloring/${file}`, import.meta.url), 'utf8'), /\.toBlob\(/, file);
  }
});
