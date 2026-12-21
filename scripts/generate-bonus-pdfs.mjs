// Generates 3 crisp, print-ready bonus PDFs using pure pdf-lib vector layout + lossless PNG art.
// Zero JPEG ringing artifacts, exact A5 (148×210 mm) & A4 (210×297 mm) page sizes, no trim required.
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const A4 = { w: 595.28, h: 841.89, label: 'A4 (210 x 297 mm)' };
const A5 = { w: 419.53, h: 595.28, label: 'A5 (148 x 210 mm)' };

const OUT_DIR = path.resolve('public/books');
const ART_DIR = path.resolve('public/coloring-art');
const COVER_DIR = path.resolve('public');

const BLACK = rgb(0.08, 0.08, 0.09);
const GRAY = rgb(0.38, 0.4, 0.42);
const LIGHT = rgb(0.72, 0.74, 0.76);
const WHITE = rgb(1, 1, 1);
const INDIGO = rgb(0.106, 0.098, 0.212);
const GOLD = rgb(0.953, 0.784, 0.427);
const MIST = rgb(0.83, 0.85, 0.925);

function drawFrame(page, size, margin = 22) {
  page.drawRectangle({
    x: margin,
    y: margin,
    width: size.w - margin * 2,
    height: size.h - margin * 2,
    borderColor: BLACK,
    borderWidth: 1.8,
  });
}

function drawDoubleFrame(page, size, margin = 20) {
  page.drawRectangle({
    x: margin,
    y: margin,
    width: size.w - margin * 2,
    height: size.h - margin * 2,
    borderColor: BLACK,
    borderWidth: 2.2,
  });
  page.drawRectangle({
    x: margin + 5,
    y: margin + 5,
    width: size.w - (margin + 5) * 2,
    height: size.h - (margin + 5) * 2,
    borderColor: BLACK,
    borderWidth: 0.9,
  });
}

function centerText(page, text, y, font, fontSize, color = BLACK) {
  const tw = font.widthOfTextAtSize(text, fontSize);
  page.drawText(text, {
    x: (page.getWidth() - tw) / 2,
    y,
    size: fontSize,
    font,
    color,
  });
}

async function addCoverPage(doc, size, fonts, { title, subtitle, kicker, artFile, coverFile }) {
  const page = doc.addPage([size.w, size.h]);
  const s = size.w / A4.w;
  const coverPath = coverFile ? path.join(COVER_DIR, coverFile) : null;
  if (coverPath && fs.existsSync(coverPath)) {
    // Rich full-color midnight-indigo + gold bookstore cover matching Trendy Studio sample PDFs.
    page.drawRectangle({ x: 0, y: 0, width: size.w, height: size.h, color: INDIGO });
    const m = Math.round(24 * s);
    page.drawRectangle({ x: m, y: m, width: size.w - m * 2, height: size.h - m * 2, borderColor: GOLD, borderWidth: 2.2 * s });
    page.drawRectangle({ x: m + 6 * s, y: m + 6 * s, width: size.w - (m + 6 * s) * 2, height: size.h - (m + 6 * s) * 2, borderColor: GOLD, borderWidth: 0.7 * s, borderOpacity: 0.45 });

    centerText(page, kicker.toUpperCase(), size.h - 70 * s, fonts.bold, 11.5 * s, GOLD);
    centerText(page, title, size.h - 118 * s, fonts.bold, 30 * s, WHITE);
    centerText(page, subtitle, size.h - 146 * s, fonts.regular, 13.5 * s, MIST);

    const jpgBytes = fs.readFileSync(coverPath);
    const img = await doc.embedJpg(jpgBytes);
    const maxW = size.w - 88 * s;
    const maxH = size.h - 280 * s;
    const scale = Math.min(maxW / img.width, maxH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const ax = (size.w - dw) / 2;
    const ay = 104 * s + (maxH - dh) / 2;
    page.drawRectangle({ x: ax - 4 * s, y: ay - 4 * s, width: dw + 8 * s, height: dh + 8 * s, borderColor: GOLD, borderWidth: 2 * s, color: INDIGO });
    page.drawImage(img, { x: ax, y: ay, width: dw, height: dh });

    centerText(page, `Print-ready ${size.label}  ·  No trim required  ·  Trendy Studio`, 50 * s, fonts.regular, 10 * s, MIST);
    return;
  }

  drawDoubleFrame(page, size, Math.round(24 * s));
  centerText(page, kicker.toUpperCase(), size.h - 68 * s, fonts.bold, 11 * s, GRAY);
  centerText(page, title, size.h - 116 * s, fonts.bold, 30 * s, BLACK);
  centerText(page, subtitle, size.h - 144 * s, fonts.regular, 13.5 * s, GRAY);

  const imgBytes = fs.readFileSync(path.join(ART_DIR, artFile));
  const img = await doc.embedPng(imgBytes);
  const artBox = Math.min(size.w - 96 * s, size.h - 255 * s);
  const ax = (size.w - artBox) / 2;
  const ay = 78 * s;
  page.drawRectangle({ x: ax - 6 * s, y: ay - 6 * s, width: artBox + 12 * s, height: artBox + 12 * s, borderColor: BLACK, borderWidth: 1.4 });
  page.drawImage(img, { x: ax, y: ay, width: artBox, height: artBox });

  centerText(page, `Print-ready ${size.label}  ·  No trim required  ·  Trendy Studio`, 42 * s, fonts.regular, 10 * s, GRAY);
}

function addBelongsToPage(doc, size, fonts, title) {
  const page = doc.addPage([size.w, size.h]);
  const s = size.w / A4.w;
  drawDoubleFrame(page, size, Math.round(24 * s));
  centerText(page, 'THIS BOOK BELONGS TO', size.h - 110 * s, fonts.bold, 22 * s, BLACK);
  centerText(page, title, size.h - 138 * s, fonts.regular, 12.5 * s, GRAY);

  const lineW = size.w * 0.62;
  const lx = (size.w - lineW) / 2;
  const fields = [
    { label: 'NAME', y: size.h - 270 * s },
    { label: 'AGE / CLASS', y: size.h - 360 * s },
    { label: 'FAVORITE COLOR', y: size.h - 450 * s },
    { label: 'STARTED ON', y: size.h - 540 * s },
  ];
  for (const f of fields) {
    centerText(page, f.label, f.y + 12 * s, fonts.bold, 10 * s, GRAY);
    page.drawLine({ start: { x: lx, y: f.y }, end: { x: lx + lineW, y: f.y }, thickness: 1.4, color: BLACK });
  }

  // Cute mini color-in crest box
  const boxW = 190 * s;
  const boxH = 82 * s;
  const bx = (size.w - boxW) / 2;
  const by = 120 * s;
  page.drawRectangle({ x: bx, y: by, width: boxW, height: boxH, borderColor: BLACK, borderWidth: 1.3 });
  centerText(page, 'DRAW YOUR FAVORITE DOODLE', by + boxH - 18 * s, fonts.bold, 8.5 * s, GRAY);
  centerText(page, 'Trendy Coloring Studio  ·  Personal & Classroom Edition', 46 * s, fonts.regular, 9.5 * s, GRAY);
}

function addColorTestPage(doc, size, fonts, includeBlending = false) {
  const page = doc.addPage([size.w, size.h]);
  const s = size.w / A4.w;
  drawFrame(page, size, Math.round(24 * s));
  centerText(page, 'COLOR TEST & SWATCH PAGE', size.h - 62 * s, fonts.bold, 20 * s, BLACK);
  centerText(page, 'Test markers, pencils & crayons here before coloring your pages', size.h - 84 * s, fonts.regular, 11 * s, GRAY);

  const cols = 4;
  const rows = includeBlending ? 5 : 6;
  const gridLeft = 56 * s;
  const gridRight = size.w - 56 * s;
  const gridTop = size.h - 118 * s;
  const gridBottom = includeBlending ? 245 * s : 76 * s;
  const gapX = 16 * s;
  const gapY = 18 * s;
  const cellW = (gridRight - gridLeft - gapX * (cols - 1)) / cols;
  const cellH = (gridTop - gridBottom - gapY * (rows - 1)) / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = gridLeft + c * (cellW + gapX);
      const y = gridTop - (r + 1) * cellH - r * gapY;
      page.drawRectangle({
        x,
        y: y + 14 * s,
        width: cellW,
        height: cellH - 14 * s,
        borderColor: BLACK,
        borderWidth: 1.15,
        color: WHITE,
      });
      page.drawLine({ start: { x, y: y + 4 * s }, end: { x: x + cellW, y: y + 4 * s }, thickness: 0.7, color: LIGHT });
      const idx = r * cols + c + 1;
      page.drawText(String(idx).padStart(2, '0'), { x: x + 4 * s, y: y + cellH - 12 * s, size: 7.5 * s, font: fonts.bold, color: GRAY });
    }
  }

  if (includeBlending) {
    centerText(page, 'GRADIENT & BLENDING STRIPS', 216 * s, fonts.bold, 12 * s, BLACK);
    const barW = gridRight - gridLeft;
    for (let i = 0; i < 4; i += 1) {
      const by = 182 * s - i * 34 * s;
      page.drawRectangle({ x: gridLeft, y: by, width: barW, height: 22 * s, borderColor: BLACK, borderWidth: 1.1 });
      for (let seg = 1; seg < 6; seg += 1) {
        const sx = gridLeft + (barW / 6) * seg;
        page.drawLine({ start: { x: sx, y: by }, end: { x: sx, y: by + 22 * s }, thickness: 0.6, color: LIGHT });
      }
    }
  }

  centerText(page, 'Tip: Place a scrap sheet behind pages when using alcohol markers', 42 * s, fonts.regular, 9.5 * s, GRAY);
}

function addBlendingWorksheetPage(doc, size, fonts) {
  const page = doc.addPage([size.w, size.h]);
  const s = size.w / A4.w;
  drawFrame(page, size, Math.round(24 * s));
  centerText(page, 'BLENDING & PRESSURE PRACTICE', size.h - 62 * s, fonts.bold, 20 * s, BLACK);
  centerText(page, 'Light -> Medium -> Dark shading drills for colored pencils & markers', size.h - 84 * s, fonts.regular, 11 * s, GRAY);

  const left = 60 * s;
  const width = size.w - 120 * s;
  const labels = ['Warm Sunset Blend', 'Ocean Cool Blend', 'Forest Leaf Blend', 'Pastel Candy Blend', 'Shadow Depth Drill', 'Highlight Fade Drill'];
  labels.forEach((label, idx) => {
    const y = size.h - (155 + idx * 96) * s;
    page.drawText(label, { x: left, y: y + 48 * s, size: 11 * s, font: fonts.bold, color: BLACK });
    page.drawRectangle({ x: left, y, width, height: 40 * s, borderColor: BLACK, borderWidth: 1.2 });
    for (let k = 1; k < 5; k += 1) {
      const sx = left + (width / 5) * k;
      page.drawLine({ start: { x: sx, y }, end: { x: sx, y: y + 40 * s }, thickness: 0.7, color: LIGHT });
    }
    const hints = ['Light', 'Soft', 'Medium', 'Deep', 'Rich'];
    hints.forEach((h, hi) => {
      const hx = left + (width / 5) * hi + 8 * s;
      page.drawText(h, { x: hx, y: y - 12 * s, size: 8.5 * s, font: fonts.regular, color: GRAY });
    });
  });

  centerText(page, 'Trendy Coloring Studio  ·  Practice Sheet', 42 * s, fonts.regular, 9.5 * s, GRAY);
}

async function addArtPage(doc, size, fonts, { artFile, caption, pageNum, totalPages }) {
  const page = doc.addPage([size.w, size.h]);
  const s = size.w / A4.w;
  drawFrame(page, size, Math.round(24 * s));

  page.drawText(caption, { x: 42 * s, y: size.h - 48 * s, size: 12 * s, font: fonts.bold, color: BLACK });
  const pgLabel = `Page ${pageNum} of ${totalPages}`;
  page.drawText(pgLabel, {
    x: size.w - 42 * s - fonts.regular.widthOfTextAtSize(pgLabel, 10.5 * s),
    y: size.h - 48 * s,
    size: 10.5 * s,
    font: fonts.regular,
    color: GRAY,
  });
  page.drawLine({ start: { x: 38 * s, y: size.h - 58 * s }, end: { x: size.w - 38 * s, y: size.h - 58 * s }, thickness: 0.9, color: BLACK });

  const imgBytes = fs.readFileSync(path.join(ART_DIR, artFile));
  const img = await doc.embedPng(imgBytes);
  const availW = size.w - 86 * s;
  const availH = size.h - 175 * s;
  const artBox = Math.min(availW, availH);
  const ax = (size.w - artBox) / 2;
  const ay = (size.h - 58 * s + 52 * s) / 2 - artBox / 2;

  page.drawRectangle({ x: ax - 4 * s, y: ay - 4 * s, width: artBox + 8 * s, height: artBox + 8 * s, borderColor: BLACK, borderWidth: 1.2 });
  page.drawImage(img, { x: ax, y: ay, width: artBox, height: artBox });

  centerText(page, caption, 64 * s, fonts.bold, 15 * s, BLACK);
  centerText(page, 'Trendy Coloring Studio  ·  Zero-trim printable page', 38 * s, fonts.regular, 9 * s, GRAY);
}

function addAwardPage(doc, size, fonts, bookTitle) {
  const page = doc.addPage([size.w, size.h]);
  const s = size.w / A4.w;
  drawDoubleFrame(page, size, Math.round(24 * s));
  centerText(page, 'SUPER ARTIST AWARD', size.h - 120 * s, fonts.bold, 25 * s, BLACK);
  centerText(page, 'PROUDLY PRESENTED TO', size.h - 210 * s, fonts.bold, 12 * s, GRAY);

  const lineW = size.w * 0.64;
  const lx = (size.w - lineW) / 2;
  page.drawLine({ start: { x: lx, y: size.h - 280 * s }, end: { x: lx + lineW, y: size.h - 280 * s }, thickness: 1.8, color: BLACK });
  centerText(page, `for completing "${bookTitle}" with creativity and joy!`, size.h - 330 * s, fonts.regular, 12.5 * s, BLACK);

  // Decorative star ring
  const cx = size.w / 2;
  const cy = size.h * 0.42;
  page.drawCircle({ x: cx, y: cy, size: 70 * s, borderColor: BLACK, borderWidth: 2 });
  page.drawCircle({ x: cx, y: cy, size: 58 * s, borderColor: BLACK, borderWidth: 1 });
  centerText(page, 'COLORING', cy + 8 * s, fonts.bold, 13 * s, BLACK);
  centerText(page, 'CHAMPION', cy - 10 * s, fonts.bold, 13 * s, BLACK);

  page.drawLine({ start: { x: 64 * s, y: 120 * s }, end: { x: size.w * 0.42, y: 120 * s }, thickness: 1.2, color: BLACK });
  page.drawLine({ start: { x: size.w * 0.58, y: 120 * s }, end: { x: size.w - 64 * s, y: 120 * s }, thickness: 1.2, color: BLACK });
  page.drawText('Date', { x: 126 * s, y: 102 * s, size: 10 * s, font: fonts.regular, color: GRAY });
  page.drawText('Parent / Teacher', { x: size.w * 0.63, y: 102 * s, size: 10 * s, font: fonts.regular, color: GRAY });
  centerText(page, 'Trendy Coloring Studio  ·  Keep creating!', 42 * s, fonts.regular, 9.5 * s, GRAY);
}

async function buildBook({ outFile, size, title, author, kicker, subtitle, coverArt, coverFile, sheets, includeBlending = false }) {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor(author);
  doc.setCreator('Trendy Coloring Studio');
  doc.setSubject(`Print-ready ${size.label} Coloring Book`);

  const fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };

  await addCoverPage(doc, size, fonts, { title, subtitle, kicker, artFile: coverArt, coverFile });
  addBelongsToPage(doc, size, fonts, title);
  addColorTestPage(doc, size, fonts, includeBlending);
  if (includeBlending) {
    addBlendingWorksheetPage(doc, size, fonts);
  }
  for (let i = 0; i < sheets.length; i += 1) {
    await addArtPage(doc, size, fonts, {
      artFile: sheets[i].file,
      caption: sheets[i].caption,
      pageNum: i + 1,
      totalPages: sheets.length,
    });
  }
  if (!includeBlending) {
    addAwardPage(doc, size, fonts, title);
  }

  const bytes = await doc.save();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const target = path.join(OUT_DIR, outFile);
  fs.writeFileSync(target, bytes);
  console.log(`Wrote ${target} | ${doc.getPageCount()}p | ${(bytes.length / 1024 / 1024).toFixed(2)} MB | ${size.label}`);
}

await buildBook({
  outFile: 'cozy-cute-a5.pdf',
  size: A5,
  title: 'Cozy & Cute Bold & Easy',
  author: 'Trendy Coloring Studio',
  kicker: 'True A5 Pocket Edition',
  subtitle: '12 relaxing illustrations · Swatch test · Award page',
  coverArt: 'cozy-boba-panda.png',
  coverFile: 'cover-boba.jpg',
  sheets: [
    { file: 'cozy-boba-panda.png', caption: 'Boba Panda Shop' },
    { file: 'cozy-cloud-cafe.png', caption: 'Cloud Cafe Morning' },
    { file: 'char-chill-capybara.png', caption: 'Chill Capybara Spa' },
    { file: 'cozy-ramen-shop.png', caption: 'Cozy Ramen Corner' },
    { file: 'cozy-picnic-bear.png', caption: 'Sunny Picnic Bear' },
    { file: 'char-bubble-axolotl.png', caption: 'Bubble Axolotl Friend' },
    { file: 'cozy-cat-room.png', caption: 'Cozy Cat Bedroom' },
    { file: 'cafe-books.png', caption: 'Owl Bookshop Nook' },
    { file: 'cafe-teapot.png', caption: 'Warm Teapot Corner' },
    { file: 'cafe-tent.png', caption: 'Blanket Fort Hideout' },
    { file: 'town-bakery.png', caption: 'Bunny Morning Bakery' },
    { file: 'festival-lantern-parade.png', caption: 'Star Lantern Parade' },
  ],
});

await buildBook({
  outFile: 'future-heroes-a5.pdf',
  size: A5,
  title: 'Future Worlds & Cool Heroes',
  author: 'Trendy Coloring Studio',
  kicker: 'True A5 Pocket Edition',
  subtitle: '12 action illustrations · Swatch test · Award page',
  coverArt: 'future-hover-board.png',
  coverFile: 'cover-cyber.jpg',
  sheets: [
    { file: 'future-hover-board.png', caption: 'Sky Hover Rider' },
    { file: 'future-robo-puppy.png', caption: 'Robo Puppy Patrol' },
    { file: 'future-mech-dragon.png', caption: 'Mech Dragon Skies' },
    { file: 'char-gamer-pop.png', caption: 'Arcade Gamer Hero' },
    { file: 'char-skate-shiba.png', caption: 'Skate Shiba Park' },
    { file: 'char-mecha-robot.png', caption: 'Mecha Guardian Bot' },
    { file: 'future-sky-train.png', caption: 'Cloud Monorail Line' },
    { file: 'future-crystal-train.png', caption: 'Aurora Sky Express' },
    { file: 'future-space-cafe.png', caption: 'Orbital Star Cafe' },
    { file: 'future-holo-sub.png', caption: 'Holo Explorer Sub' },
    { file: 'bldg-future-city.png', caption: 'Solarpunk Skyline' },
    { file: 'char-astro-cat.png', caption: 'Astro Cat Explorer' },
  ],
});

await buildBook({
  outFile: 'marker-color-test-a4.pdf',
  size: A4,
  title: 'Marker & Color Test Pack',
  author: 'Trendy Coloring Studio',
  kicker: 'Pro Coloring Companion',
  subtitle: 'Swatch charts, blending drills & 8 cozy test sheets',
  coverArt: 'cool-sneaker-pop.png',
  coverFile: 'cover-sneaker.jpg',
  includeBlending: true,
  sheets: [
    { file: 'cool-sneaker-pop.png', caption: 'Street Sneaker Pop' },
    { file: 'char-astro-cat.png', caption: 'Astro Cat Explorer' },
    { file: 'cozy-cat-room.png', caption: 'Cozy Cat Room' },
    { file: 'ocean-turtle.png', caption: 'Little Sea Turtle' },
    { file: 'char-pocket-fox.png', caption: 'Pocket Fox Friend' },
    { file: 'char-kpop-idol.png', caption: 'Star Stage Idol' },
    { file: 'party-balloons.png', caption: 'Festival Balloons' },
    { file: 'fantasy-unicorn-castle.png', caption: 'Crystal Castle Skies' },
  ],
});
