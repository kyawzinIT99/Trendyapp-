import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART_DIR = path.join(ROOT_DIR, 'public', 'coloring-art');
const DEFAULT_EXCLUSIVE_DIR =
  '/Users/berry/.gemini/antigravity/brain/7822c52b-c598-4f4e-8019-aae1150a3e3f/scratch/paid-exclusive-art';

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const BRAND_OBSIDIAN = rgb(13 / 255, 31 / 255, 35 / 255);
const BRAND_GREEN = rgb(0, 105 / 255, 86 / 255);
const BRAND_MINT = rgb(182 / 255, 228 / 255, 213 / 255);
const BRAND_GOLD = rgb(217 / 255, 164 / 255, 65 / 255);
const BRAND_INK = rgb(20 / 255, 46 / 255, 51 / 255);
const MUTED_INK = rgb(90 / 255, 114 / 255, 109 / 255);
const BORDER_GRAY = rgb(214 / 255, 226 / 255, 221 / 255);
const SOFT_SURFACE = rgb(245 / 255, 249 / 255, 247 / 255);
const MAX_PDF_BYTES = 50 * 1024 * 1024;

const EXCLUSIVE_PLATES = [
  { file: '01-cyber-pop-idol-stage.jpg', title: 'Cyber Pop Idol Hologram Stage' },
  { file: '02-hoverboard-sky-park.jpg', title: 'Future Hoverboard Sky Park' },
  { file: '03-lunar-boba-dome-cafe.jpg', title: 'Lunar Dome Boba Express' },
  { file: '04-celestial-dragon-pagoda.jpg', title: 'Celestial Sky Dragon & Pagoda' },
];

const DELUXE_CURATED_PNGS = [
  'bldg-future-city.png',
  'bldg-tokyo-street.png',
  'future-sky-train.png',
  'future-mech-dragon.png',
  'future-robo-puppy.png',
  'future-holo-sub.png',
  'char-astro-cat.png',
  'char-mecha-robot.png',
  'char-gamer-pop.png',
];

function parseExclusiveDirArg(argv) {
  const idx = argv.indexOf('--exclusive-dir');
  if (idx !== -1 && argv[idx + 1]) {
    return path.resolve(argv[idx + 1]);
  }
  return DEFAULT_EXCLUSIVE_DIR;
}

async function loadEnvConfig() {
  const envMap = {};
  try {
    const raw = await fs.readFile(path.join(ROOT_DIR, '.env'), 'utf8');
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
      envMap[key] = val;
    }
  } catch {
    // Fallback to process.env when .env is absent
  }

  const supabaseUrl = String(process.env.VITE_SUPABASE_URL || envMap.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const serviceRoleKey = String(
    process.env.SUPABASE_SERVICE_ROLE_KEY || envMap.SUPABASE_SERVICE_ROLE_KEY || '',
  ).trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env or environment.');
  }

  return { supabaseUrl, serviceRoleKey };
}

function formatSceneTitle(filename) {
  return path.basename(filename, path.extname(filename))
    .split('-')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function fitRect(imgWidth, imgHeight, maxWidth, maxHeight) {
  const scale = Math.min(maxWidth / imgWidth, maxHeight / imgHeight);
  return {
    width: imgWidth * scale,
    height: imgHeight * scale,
  };
}

async function embedImage(pdfDoc, filePath) {
  const bytes = await fs.readFile(filePath);
  const isPng = bytes.length >= 4
    && bytes[0] === 0x89
    && bytes[1] === 0x50
    && bytes[2] === 0x4e
    && bytes[3] === 0x47;
  return isPng ? pdfDoc.embedPng(bytes) : pdfDoc.embedJpg(bytes);
}

function drawLuxuryCover(page, { title, subtitle, coverImg, totalPages, fontBold, fontRegular }) {
  // Full-bleed deep obsidian-emerald cover
  page.drawRectangle({
    x: 0,
    y: 0,
    width: A4_WIDTH,
    height: A4_HEIGHT,
    color: BRAND_OBSIDIAN,
  });

  // Gold double gallery border
  page.drawRectangle({
    x: 24,
    y: 24,
    width: A4_WIDTH - 48,
    height: A4_HEIGHT - 48,
    borderWidth: 2,
    borderColor: BRAND_GOLD,
  });
  page.drawRectangle({
    x: 32,
    y: 32,
    width: A4_WIDTH - 64,
    height: A4_HEIGHT - 64,
    borderWidth: 0.75,
    borderColor: BRAND_MINT,
  });

  // Top edition pill
  page.drawRectangle({
    x: 48,
    y: A4_HEIGHT - 84,
    width: 312,
    height: 26,
    color: BRAND_GOLD,
  });
  page.drawText("COLLECTOR'S EDITION · EXCLUSIVE PAID RELEASE", {
    x: 58,
    y: A4_HEIGHT - 75,
    size: 9.5,
    font: fontBold,
    color: BRAND_OBSIDIAN,
  });

  page.drawText(title, {
    x: 48,
    y: A4_HEIGHT - 126,
    size: 22,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(subtitle, {
    x: 48,
    y: A4_HEIGHT - 150,
    size: 11.5,
    font: fontRegular,
    color: BRAND_MINT,
  });

  // Framed cover art mat
  const matW = A4_WIDTH - 108;
  const matH = 448;
  const matX = 54;
  const matY = 176;
  page.drawRectangle({
    x: matX,
    y: matY,
    width: matW,
    height: matH,
    color: rgb(1, 1, 1),
    borderWidth: 2.2,
    borderColor: BRAND_GOLD,
  });

  const coverSize = fitRect(coverImg.width, coverImg.height, matW - 24, matH - 24);
  page.drawImage(coverImg, {
    x: matX + (matW - coverSize.width) / 2,
    y: matY + (matH - coverSize.height) / 2,
    width: coverSize.width,
    height: coverSize.height,
  });

  // Four feature pills under cover art
  const pills = [
    'EXCLUSIVE UNRELEASED ART',
    '300 DPI A4 PRINT',
    'MARKER SWATCH SHEET',
    'VIP ARTIST CERTIFICATE',
  ];
  const pillW = (A4_WIDTH - 108) / 2;
  pills.forEach((label, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const px = 48 + col * (pillW + 12);
    const py = 122 - row * 34;
    page.drawRectangle({
      x: px,
      y: py,
      width: pillW,
      height: 24,
      color: BRAND_GREEN,
      borderWidth: 0.75,
      borderColor: BRAND_MINT,
    });
    page.drawText(label, {
      x: px + 12,
      y: py + 8,
      size: 9,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
  });

  page.drawText(`TRENDY STUDIO · TRENDYSHOP.APP · ${totalPages} A4 PAGES`, {
    x: 48,
    y: 48,
    size: 9.5,
    font: fontRegular,
    color: BRAND_GOLD,
  });
}

function drawNameplateSwatchPage(page, { title, totalPages, fontBold, fontRegular }) {
  page.drawRectangle({
    x: 28,
    y: 28,
    width: A4_WIDTH - 56,
    height: A4_HEIGHT - 56,
    borderWidth: 2,
    borderColor: BRAND_GOLD,
  });
  page.drawRectangle({
    x: 36,
    y: 36,
    width: A4_WIDTH - 72,
    height: A4_HEIGHT - 72,
    borderWidth: 0.75,
    borderColor: BORDER_GRAY,
  });

  page.drawRectangle({
    x: 54,
    y: A4_HEIGHT - 108,
    width: A4_WIDTH - 108,
    height: 44,
    color: SOFT_SURFACE,
    borderWidth: 1,
    borderColor: BORDER_GRAY,
  });
  page.drawText("COLLECTOR'S NAMEPLATE & COLOR SWATCH SHEET", {
    x: 72,
    y: A4_HEIGHT - 91,
    size: 13,
    font: fontBold,
    color: BRAND_GREEN,
  });

  page.drawText(title, {
    x: 54,
    y: A4_HEIGHT - 144,
    size: 16,
    font: fontBold,
    color: BRAND_INK,
  });

  page.drawText("THIS COLLECTOR'S EDITION BELONGS TO:", {
    x: 54,
    y: A4_HEIGHT - 196,
    size: 10.5,
    font: fontBold,
    color: MUTED_INK,
  });
  page.drawLine({
    start: { x: 54, y: A4_HEIGHT - 236 },
    end: { x: A4_WIDTH - 54, y: A4_HEIGHT - 236 },
    thickness: 1.3,
    color: BRAND_INK,
  });

  page.drawText('DATE STARTED: ______________________    FAVORITE PALETTE: ______________________', {
    x: 54,
    y: A4_HEIGHT - 274,
    size: 10.5,
    font: fontRegular,
    color: MUTED_INK,
  });

  page.drawText('MARKER & PENCIL COLOR TEST PALETTE (TEST PENS BEFORE COLORING)', {
    x: 54,
    y: A4_HEIGHT - 332,
    size: 11,
    font: fontBold,
    color: BRAND_GREEN,
  });

  const cols = 4;
  const rows = 3;
  const cellW = (A4_WIDTH - 108) / cols;
  const startY = A4_HEIGHT - 398;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c + 1;
      const cx = 54 + c * cellW + cellW / 2;
      const cy = startY - r * 116;
      page.drawCircle({
        x: cx,
        y: cy,
        size: 32,
        borderWidth: 1.5,
        borderColor: BRAND_INK,
      });
      page.drawText(`#${idx}`, {
        x: cx - 7,
        y: cy - 48,
        size: 9.5,
        font: fontBold,
        color: MUTED_INK,
      });
    }
  }

  page.drawText(`Page 2 / ${totalPages} · Trendy Studio Collector's Edition · trendyshop.app`, {
    x: 54,
    y: 48,
    size: 9.5,
    font: fontRegular,
    color: MUTED_INK,
  });
}

function drawScenePage(page, { title, badge, isExclusive, img, pageNum, totalPages, fontBold, fontRegular }) {
  // Clean gallery double-border on white print sheet
  page.drawRectangle({
    x: 24,
    y: 24,
    width: A4_WIDTH - 48,
    height: A4_HEIGHT - 48,
    borderWidth: 1.4,
    borderColor: isExclusive ? BRAND_GOLD : BRAND_INK,
  });
  page.drawRectangle({
    x: 30,
    y: 30,
    width: A4_WIDTH - 60,
    height: A4_HEIGHT - 60,
    borderWidth: 0.6,
    borderColor: BORDER_GRAY,
  });

  // Top header row
  page.drawText(title, {
    x: 42,
    y: A4_HEIGHT - 58,
    size: 15,
    font: fontBold,
    color: BRAND_INK,
  });

  const badgeW = isExclusive ? 84 : 76;
  page.drawRectangle({
    x: A4_WIDTH - 42 - badgeW,
    y: A4_HEIGHT - 64,
    width: badgeW,
    height: 20,
    color: isExclusive ? BRAND_GOLD : BRAND_GREEN,
  });
  page.drawText(badge, {
    x: A4_WIDTH - 42 - badgeW + 10,
    y: A4_HEIGHT - 57,
    size: 8.5,
    font: fontBold,
    color: isExclusive ? BRAND_OBSIDIAN : rgb(1, 1, 1),
  });

  page.drawLine({
    start: { x: 42, y: A4_HEIGHT - 72 },
    end: { x: A4_WIDTH - 42, y: A4_HEIGHT - 72 },
    thickness: 0.75,
    color: BORDER_GRAY,
  });

  // Artwork area centered cleanly
  const maxW = A4_WIDTH - 88;
  const maxH = A4_HEIGHT - 178;
  const fitted = fitRect(img.width, img.height, maxW, maxH);
  page.drawImage(img, {
    x: (A4_WIDTH - fitted.width) / 2,
    y: 92 + (maxH - fitted.height) / 2,
    width: fitted.width,
    height: fitted.height,
  });

  // Bottom 6-circle Color Test strip + page number
  page.drawText('Color Test:', {
    x: 42,
    y: 52,
    size: 8.5,
    font: fontBold,
    color: MUTED_INK,
  });
  for (let c = 0; c < 6; c += 1) {
    page.drawCircle({
      x: 108 + c * 22,
      y: 55,
      size: 7,
      borderWidth: 1,
      borderColor: BRAND_INK,
    });
  }

  page.drawText(`Page ${pageNum} / ${totalPages} · trendyshop.app`, {
    x: A4_WIDTH - 178,
    y: 51,
    size: 9,
    font: fontRegular,
    color: MUTED_INK,
  });
}

function drawVipCertificatePage(page, { title, pageNum, totalPages, fontBold, fontRegular }) {
  page.drawRectangle({
    x: 28,
    y: 34,
    width: A4_WIDTH - 56,
    height: A4_HEIGHT - 68,
    borderWidth: 3.5,
    borderColor: BRAND_GOLD,
  });
  page.drawRectangle({
    x: 38,
    y: 44,
    width: A4_WIDTH - 76,
    height: A4_HEIGHT - 88,
    borderWidth: 1,
    borderColor: BRAND_GREEN,
  });

  page.drawRectangle({
    x: 148,
    y: A4_HEIGHT - 134,
    width: A4_WIDTH - 296,
    height: 32,
    color: BRAND_GREEN,
  });
  page.drawText('TRENDY STUDIO VIP ARTIST', {
    x: 196,
    y: A4_HEIGHT - 122,
    size: 13,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  page.drawText('Certificate of Creativity', {
    x: 134,
    y: A4_HEIGHT - 196,
    size: 29,
    font: fontBold,
    color: BRAND_OBSIDIAN,
  });

  page.drawText('Presented in recognition of colorful imagination and creative mastery.', {
    x: 106,
    y: A4_HEIGHT - 238,
    size: 12,
    font: fontRegular,
    color: MUTED_INK,
  });

  page.drawText('AWARDED TO', {
    x: 256,
    y: A4_HEIGHT - 320,
    size: 11,
    font: fontBold,
    color: BRAND_GOLD,
  });
  page.drawLine({
    start: { x: 96, y: A4_HEIGHT - 368 },
    end: { x: A4_WIDTH - 96, y: A4_HEIGHT - 368 },
    thickness: 1.5,
    color: BRAND_INK,
  });

  page.drawText(`For completing the ${title}`, {
    x: 138,
    y: A4_HEIGHT - 426,
    size: 12,
    font: fontRegular,
    color: BRAND_INK,
  });

  page.drawCircle({
    x: A4_WIDTH / 2,
    y: 290,
    size: 46,
    color: SOFT_SURFACE,
    borderWidth: 2,
    borderColor: BRAND_GOLD,
  });
  page.drawText('VIP SEAL', {
    x: A4_WIDTH / 2 - 24,
    y: 286,
    size: 11,
    font: fontBold,
    color: BRAND_GREEN,
  });

  page.drawLine({
    start: { x: 96, y: 162 },
    end: { x: 248, y: 162 },
    thickness: 1,
    color: BORDER_GRAY,
  });
  page.drawText('Date', {
    x: 158,
    y: 142,
    size: 10.5,
    font: fontRegular,
    color: MUTED_INK,
  });

  page.drawLine({
    start: { x: 348, y: 162 },
    end: { x: A4_WIDTH - 96, y: 162 },
    thickness: 1,
    color: BORDER_GRAY,
  });
  page.drawText('Parent / Teacher', {
    x: 382,
    y: 142,
    size: 10.5,
    font: fontRegular,
    color: MUTED_INK,
  });

  page.drawText(`Page ${pageNum} / ${totalPages} · Trendy Studio Collector's Edition · trendyshop.app/coloring/`, {
    x: 122,
    y: 72,
    size: 9.5,
    font: fontBold,
    color: BRAND_GREEN,
  });
}

async function createCollectorPackPdf({ title, subtitle, coverPath, exclusiveDir, curatedFiles }) {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${title} - Trendy Studio Collector's Edition`);
  pdfDoc.setAuthor('Trendy Studio');
  pdfDoc.setCreator('trendyshop.app/coloring/');

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const scenes = [
    ...EXCLUSIVE_PLATES.map(plate => ({
      title: plate.title,
      filePath: path.join(exclusiveDir, plate.file),
      isExclusive: true,
    })),
    ...curatedFiles.map(file => ({
      title: formatSceneTitle(file),
      filePath: path.join(ART_DIR, file),
      isExclusive: false,
    })),
  ];

  // Cover (1) + Nameplate/Swatch (1) + scenes + VIP Certificate (1)
  const totalPages = 3 + scenes.length;

  const coverImg = await embedImage(pdfDoc, coverPath);
  drawLuxuryCover(pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]), {
    title,
    subtitle,
    coverImg,
    totalPages,
    fontBold,
    fontRegular,
  });

  drawNameplateSwatchPage(pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]), {
    title,
    totalPages,
    fontBold,
    fontRegular,
  });

  for (let i = 0; i < scenes.length; i += 1) {
    const scene = scenes[i];
    const sceneImg = await embedImage(pdfDoc, scene.filePath);
    const badge = scene.isExclusive
      ? 'EXCLUSIVE'
      : `SCENE ${String(i + 1).padStart(2, '0')}`;
    drawScenePage(pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]), {
      title: scene.title,
      badge,
      isExclusive: scene.isExclusive,
      img: sceneImg,
      pageNum: i + 3,
      totalPages,
      fontBold,
      fontRegular,
    });
  }

  drawVipCertificatePage(pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]), {
    title,
    pageNum: totalPages,
    totalPages,
    fontBold,
    fontRegular,
  });

  const pdfBytes = await pdfDoc.save();
  if (pdfBytes.byteLength > MAX_PDF_BYTES) {
    throw new Error(`${title} exceeds 50 MB limit (${pdfBytes.byteLength} bytes).`);
  }
  return { pdfBytes, pageCount: pdfDoc.getPageCount() };
}

async function ensurePrivateBucket(supabaseUrl, serviceRoleKey) {
  const res = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: 'paid-packs',
      name: 'paid-packs',
      public: false,
      file_size_limit: MAX_PDF_BYTES,
      allowed_mime_types: ['application/pdf'],
    }),
  });

  if (res.ok) return 'created';
  const body = await res.text().catch(() => '');
  if ((res.status === 400 || res.status === 409) && /already exists|duplicate/i.test(body)) {
    return 'existing';
  }
  throw new Error(`Bucket creation failed with HTTP ${res.status}: ${body.slice(0, 160)}`);
}

async function uploadPdf(supabaseUrl, serviceRoleKey, storagePath, pdfBytes) {
  const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(`${supabaseUrl}/storage/v1/object/paid-packs/${encodedPath}`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/pdf',
      'x-upsert': 'true',
    },
    body: pdfBytes,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Upload failed for ${storagePath} (HTTP ${res.status}): ${detail.slice(0, 160)}`);
  }
}

async function verifyPrivateAndSigned(supabaseUrl, serviceRoleKey, storagePath) {
  const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/');
  const publicRes = await fetch(
    `${supabaseUrl}/storage/v1/object/public/paid-packs/${encodedPath}`,
  );
  if (publicRes.status === 200) {
    throw new Error(`Security check failed: ${storagePath} was publicly readable.`);
  }

  const signRes = await fetch(
    `${supabaseUrl}/storage/v1/object/sign/paid-packs/${encodedPath}`,
    {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: 60 }),
    },
  );
  if (!signRes.ok) {
    const detail = await signRes.text().catch(() => '');
    throw new Error(`Signing failed for ${storagePath} (HTTP ${signRes.status}): ${detail.slice(0, 140)}`);
  }

  const signJson = await signRes.json();
  const rawSigned = signJson?.signedURL || signJson?.signedUrl || '';
  if (!rawSigned) throw new Error(`Missing signedURL in response for ${storagePath}`);

  const fullSignedUrl = /^https?:\/\//i.test(rawSigned)
    ? rawSigned
    : rawSigned.startsWith('/storage/v1/')
      ? `${supabaseUrl}${rawSigned}`
      : `${supabaseUrl}/storage/v1${rawSigned.startsWith('/') ? rawSigned : `/${rawSigned}`}`;

  const downloadCheck = await fetch(fullSignedUrl, {
    method: 'GET',
    headers: { Range: 'bytes=0-3' },
  });
  const contentType = downloadCheck.headers.get('content-type') || '';
  if ((downloadCheck.status !== 200 && downloadCheck.status !== 206) || !contentType.includes('application/pdf')) {
    throw new Error(
      `Signed download verification failed for ${storagePath}: HTTP ${downloadCheck.status}, type=${contentType}`,
    );
  }

  return {
    publicStatus: publicRes.status,
    signedStatus: downloadCheck.status,
    contentType,
  };
}

async function main() {
  const exclusiveDir = parseExclusiveDirArg(process.argv.slice(2));
  const { supabaseUrl, serviceRoleKey } = await loadEnvConfig();

  const allArt = (await fs.readdir(ART_DIR)).filter(f => f.endsWith('.png')).sort();
  const deluxeSet = new Set(DELUXE_CURATED_PNGS);
  const megaCuratedPngs = allArt.filter(f => !deluxeSet.has(f)).slice(0, 41);

  const packs = [
    {
      storagePath: 'packs/future-worlds-deluxe.pdf',
      title: 'Future Worlds Deluxe Print Pack',
      subtitle: "Collector's Edition · 4 Exclusive Unreleased Plates + 9 Future Scenes",
      coverPath: path.join(ROOT_DIR, 'public', 'cover-cyber.jpg'),
      curatedFiles: DELUXE_CURATED_PNGS,
    },
    {
      storagePath: 'packs/mega-bilingual-bundle.pdf',
      title: 'Mega Bilingual Reading & Coloring Bundle',
      subtitle: "Collector's Edition · 4 Exclusive Plates + 41 Curated Scenes + VIP Certificate",
      coverPath: path.join(ROOT_DIR, 'public', 'cover-galaxy.jpg'),
      curatedFiles: megaCuratedPngs,
    },
  ];

  const bucketState = await ensurePrivateBucket(supabaseUrl, serviceRoleKey);
  console.log(`Bucket paid-packs (private): ${bucketState}`);

  for (const pack of packs) {
    const { pdfBytes, pageCount } = await createCollectorPackPdf({
      ...pack,
      exclusiveDir,
    });
    await uploadPdf(supabaseUrl, serviceRoleKey, pack.storagePath, pdfBytes);
    const check = await verifyPrivateAndSigned(supabaseUrl, serviceRoleKey, pack.storagePath);
    const sizeMb = (pdfBytes.byteLength / (1024 * 1024)).toFixed(2);
    console.log(
      `Verified ${pack.storagePath}: ${pageCount} pages, ${sizeMb} MB, public HTTP ${check.publicStatus}, signed HTTP ${check.signedStatus} (${check.contentType})`,
    );
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
