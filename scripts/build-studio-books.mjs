// Build only. Never put customer downloads under public/ or dist/.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import sharp from 'sharp';
import { PICTURES } from '../src/coloring/catalog.js';
import { FALLBACK_PAID_PACKS } from '../src/coloring/paidPacks.js';
import { gifts } from '../src/gift/offers.js';

const cozy = [
  'cozy-boba-panda', 'cozy-cat-room', 'cozy-ramen-shop', 'cozy-picnic-bear', 'cozy-cloud-cafe',
  'town-bakery', 'town-garden', 'town-bike', 'town-train', 'char-chill-capybara',
  'cafe-books', 'cafe-teapot', 'cafe-clock', 'cafe-tent', 'cafe-umbrella',
  'park-bike', 'park-balloons', 'park-boba', 'park-cakes', 'park-cheer',
  'park-catch', 'park-mango', 'park-home', 'party-letter', 'party-table',
  'party-market', 'party-balloons', 'party-band', 'valley-boat', 'valley-balloon',
  'valley-lantern', 'ocean-turtle', 'ocean-whale', 'ocean-crab', 'moon-home',
].map(id => PICTURES.find(pic => pic.artId === id));
const output = '.studio-books.local';
await mkdir(output, { recursive: true, mode: 0o700 });
const A4 = [595.28, 841.89];
const [w, h] = A4;
const ink = rgb(.11, .10, .19);
const grey = rgb(.32, .32, .36);
const white = rgb(1, 1, 1);
const accents = [rgb(1, .76, .22), rgb(.45, .9, .8), rgb(1, .58, .54)];
const prompts = [
  'Choose three colours. Can you finish the picture using only those three?',
  'Where would you hide a little star? Draw one and ask someone to find it.',
  'Try colouring this scene as if the sun were just coming up.',
  'Pick one small detail. Give it the brightest colour on the page.',
  'Add a pattern of dots, stripes or little hearts somewhere in the picture.',
  'Imagine it is midnight. Which parts would still be glowing?',
  'Swap colours with a friend halfway through. What changed?',
];

for (const pack of FALLBACK_PAID_PACKS) {
  const shop = pack.id === 'shop-school-commercial-pack';
  const covers = shop ? gifts : [{ id: 'boba', en: 'Cozy & Cute' }];
  const plates = shop ? PICTURES : cozy;
  if (process.argv.includes('--samples')) {
    const source = await PDFDocument.load(await readFile(output + '/' + pack.id + '.pdf'));
    if (source.getPageCount() !== pack.page_count) throw Error('Unexpected source length');
    const sample = await PDFDocument.create();
    sample.setTitle('Free preview: ' + pack.title_en);
    const font = await sample.embedFont(StandardFonts.HelveticaBold);
    const first = covers.length;
    const cover = shop ? covers.findIndex(c => c.id === 'shiba') : 0;
    const pages = await sample.copyPages(source, [cover, first, first + 1, first + 2]);
    for (const [i, page] of pages.entries()) {
      sample.addPage(page);
      if (!i) page.drawRectangle({ x: 26, y: 40, width: w - 52, height: 33, color: ink });
      const label = 'FREE PREVIEW    /    PERSONAL USE ONLY';
      page.drawText(label, { x: (w - font.widthOfTextAtSize(label, 10)) / 2,
        y: i ? 22 : 56, size: 10, font, color: i ? grey : white });
    }
    const name = shop ? 'shop-license' : 'cozy-cute';
    const bytes = await sample.save();
    await writeFile('public/samples/' + name + '-sample.pdf', bytes);
    console.log(name, pages.length, bytes.length);
    continue;
  }
  if (new Set(plates.map(p => p.artId)).size + covers.length !== pack.page_count) {
    throw Error('Check the contents of ' + pack.id);
  }
  const doc = await PDFDocument.create();
  doc.setTitle(pack.title_en);
  doc.setAuthor('Trendy Studio');
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  function text(page, label, y, size, font = bold, color = ink) {
    const width = font.widthOfTextAtSize(label, size);
    if (width > w - 56) throw Error('Text too wide: ' + label);
    page.drawText(label, { x: (w - width) / 2, y, size, font, color });
  }
  async function place(page, file, y, height, colour) {
    const source = sharp('public/' + file).flatten({ background: '#fff' });
    const image = colour
      ? await doc.embedJpg(await source.resize({ width: 1740, withoutEnlargement: true }).jpeg({ quality: 93 }).toBuffer())
      : await doc.embedPng(await source.greyscale().png().toBuffer());
    const { width, height: fitted } = image.scaleToFit(w - 72, height);
    page.drawImage(image, { x: (w - width) / 2, y: y + (height - fitted) / 2, width, height: fitted });
  }
  for (const [i, cover] of covers.entries()) {
    const page = doc.addPage(A4);
    const accent = accents[i % accents.length];
    page.drawRectangle({ x: 26, y: 26, width: w - 52, height: h - 52, color: ink });
    text(page, 'TRENDY     /     COLOURING CLUB', 771, 12, bold, accent);
    text(page, cover.en, 705, 43, bold, white);
    text(page, shop ? 'My colouring book' : '35 pictures to colour and keep', 673, 17, regular, white);
    await place(page, 'cover-' + cover.id + '.jpg', 244, 405, true);
    text(page, 'THIS BOOK BELONGS TO', 195, 11, bold, accent);
    page.drawRectangle({ x: 105, y: 119, width: w - 210, height: 54, color: white });
    text(page, 'Print one-sided on A4 or fit to A5. Place a spare sheet under each page for markers.', 81, 11, regular, white);
    text(page, shop ? 'Shop & School edition   /   Print and sell physical copies only' : 'Home edition   /   Personal use only', 56, 11, bold, accent);
  }
  for (const [i, pic] of plates.entries()) {
    const page = doc.addPage(A4);
    text(page, 'TRENDY    /    COLOURING CLUB                                      ' +
      String(i + 1).padStart(2, '0') + '   OF   ' + plates.length, 786, 11, bold, grey);
    text(page, pic.en, 730, 27);
    await place(page, 'coloring-art/' + pic.artId + '.png', 164, 536, false);
    text(page, prompts[i % prompts.length], 127, 13, regular);
    for (let j = -2; j <= 2; j++) {
      page.drawCircle({ x: w / 2 + 42 * j, y: 85, size: 13, borderWidth: 1, borderColor: grey });
    }
    text(page, 'MY COLOURS', 48, 9, bold, grey);
  }
  const bytes = await doc.save();
  const pages = (await PDFDocument.load(bytes)).getPages();
  if (pages.length !== pack.page_count || pages.some(p => !p.node.Contents())) throw Error('Incomplete PDF');
  await writeFile(output + '/' + pack.id + '.pdf', bytes, { mode: 0o600 });
  console.log(pack.id, pages.length, bytes.length);
}
