// Shared 2D Canvas page renderer for screen preview, 200 DPI print PNG, and multi-page PDF.
// Uses normalized coordinates (width = 1000) so preview and printed PDF match identically.
import { LINE_MODES, PAPER_SIZES, toMyanmarDigits } from './catalog.js';
import { drawCountGrid, drawIllustration } from './illustrations.js';
import outfitUrl from '../birthday/fonts/Outfit-Variable.ttf?url';
import myanmarUrl from '../birthday/fonts/NotoSansMyanmar-Variable.ttf?url';

export const FONT_LATIN = 'TCS Latin';
export const FONT_MYANMAR = 'TCS Myanmar';
const FAMILY = `"${FONT_LATIN}", "${FONT_MYANMAR}", sans-serif`;

let fontsPromise = null;
export function loadColoringFonts() {
  if (fontsPromise) return fontsPromise;
  fontsPromise = (async () => {
    const faces = [
      new FontFace(FONT_LATIN, `url(${outfitUrl})`, {
        weight: '100 900',
        unicodeRange: 'U+0000-024F, U+2000-206F, U+20AC, U+2122',
      }),
      new FontFace(FONT_MYANMAR, `url(${myanmarUrl})`, { weight: '100 900' }),
    ];
    await Promise.all(faces.map(async (face) => {
      await face.load();
      document.fonts.add(face);
    }));
    await Promise.all([
      document.fonts.load(`700 40px "${FONT_LATIN}"`, 'Aa'),
      document.fonts.load(`700 40px "${FONT_MYANMAR}"`, 'မြန်မာ'),
    ]);
  })();
  fontsPromise.catch(() => { fontsPromise = null; });
  return fontsPromise;
}

const fontStr = (weight, size) => `${weight} ${size}px ${FAMILY}`;

const graphemeSegmenter = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

function wrapSingleLine(ctx, text, maxWidth, weight, maxSize, minSize) {
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = fontStr(weight, size);
    if (ctx.measureText(text).width <= maxWidth) return { size, lines: [text], fits: true };
  }
  ctx.font = fontStr(weight, minSize);
  const words = text.split(/\s+/);
  if (words.length > 1) {
    const lines = [];
    let cur = '';
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (!cur || ctx.measureText(cand).width <= maxWidth) cur = cand;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    const fits = Math.max(...lines.map((l) => ctx.measureText(l).width)) <= maxWidth + 1;
    return { size: minSize, lines, fits };
  }
  const gs = graphemeSegmenter ? Array.from(graphemeSegmenter.segment(text), (s) => s.segment) : Array.from(text);
  const lines = [];
  let cur = '';
  for (const g of gs) {
    if (!cur || ctx.measureText(cur + g).width <= maxWidth) cur += g;
    else { lines.push(cur); cur = g; }
  }
  if (cur) lines.push(cur);
  return { size: minSize, lines, fits: true };
}

function strokeRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.stroke();
}

function drawHollowStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.stroke();
}

function drawPageFrame(ctx, W, H, strokeScale) {
  const m = 48;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3.5 * strokeScale;
  strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 26);
  ctx.restore();
}

function drawBubbleLetter(ctx, text, cx, cy, size) {
  ctx.save();
  ctx.font = fontStr(800, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#000000';
  ctx.fillStyle = '#ffffff';
  ctx.strokeText(text, cx, cy);
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

function drawCover(ctx, W, H, model, page, strokeScale, issues) {
  const m = 48;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 5 * strokeScale;
  strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 28);
  ctx.lineWidth = 2 * strokeScale;
  strokeRoundRect(ctx, m + 14, m + 14, W - (m + 14) * 2, H - (m + 14) * 2, 20);
  [
    [m + 34, m + 34], [W - m - 34, m + 34],
    [m + 34, H - m - 34], [W - m - 34, H - m - 34],
  ].forEach(([sx, sy]) => drawHollowStar(ctx, sx, sy, 18));
  ctx.restore();

  const { name, age, language } = model;
  const { theme } = page;
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const kicker = language === 'my'
    ? 'မင်္ဂလာပါ'
    : language === 'en'
      ? 'PERSONALIZED COLORING BOOK'
      : 'PERSONALIZED COLORING BOOK';
  ctx.font = fontStr(700, 24);
  ctx.fillText(kicker, W / 2, 130);

  const mainTitle = language === 'my'
    ? `${name} ၏`
    : `${name}'s`;
  const fitName = wrapSingleLine(ctx, mainTitle, 780, 800, 62, 34);
  if (!fitName.fits) issues.push('cover_name_overflow');
  ctx.font = fontStr(800, fitName.size);
  const nameLineH = fitName.size * 1.32;
  fitName.lines.forEach((line, i) => ctx.fillText(line, W / 2, 204 + i * nameLineH));

  const subTitleY = 204 + fitName.lines.length * nameLineH + 14;
  const subTitle = language === 'my'
    ? 'ဆေးရောင်ခြယ်စာအုပ်'
    : language === 'en'
      ? 'Coloring Book'
      : 'Coloring Book · ဆေးရောင်ခြယ်စာအုပ်';
  const fitSub = wrapSingleLine(ctx, subTitle, 780, 800, 48, 28);
  ctx.font = fontStr(800, fitSub.size);
  fitSub.lines.forEach((line, i) => ctx.fillText(line, W / 2, subTitleY + i * (fitSub.size * 1.35)));

  // Theme & optional age badge
  const badgeY = subTitleY + fitSub.lines.length * (fitSub.size * 1.35) + 18;
  const themeLabel = language === 'my'
    ? theme.label.my
    : language === 'en'
      ? theme.label.en
      : `${theme.label.my} · ${theme.label.en}`;
  const ageSuffix = age
    ? (language === 'my' ? ` · အသက် ${toMyanmarDigits(age)} နှစ်` : ` · Age ${age}`)
    : '';
  const pillText = `${themeLabel}${ageSuffix}`;
  ctx.font = fontStr(700, 26);
  const pillW = Math.min(760, ctx.measureText(pillText).width + 64);
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3 * strokeScale;
  strokeRoundRect(ctx, W / 2 - pillW / 2, badgeY, pillW, 54, 27);
  ctx.restore();
  ctx.fillText(pillText, W / 2, badgeY + 36);

  // Hero cover coloring illustration
  const artTop = Math.max(badgeY + 86, 440);
  const artH = H - artTop - 165;
  drawIllustration(ctx, page.subject, { x: 140, y: artTop, w: W - 280, h: artH }, strokeScale * 1.05);

  ctx.font = fontStr(600, 21);
  ctx.fillStyle = '#444444';
  ctx.fillText('Trendy Coloring Studio · trendyshop.app', W / 2, H - 82);
}

function drawActivityPage(ctx, W, H, model, page, strokeScale, issues) {
  drawPageFrame(ctx, W, H, strokeScale);
  const { name, language } = model;
  const { item, pageNum, totalPages } = page;

  // Header row (Name on left, Page N/8 on right)
  ctx.save();
  ctx.fillStyle = '#111111';
  ctx.font = fontStr(700, 22);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const shortOwner = name.length > 22 ? `${name.slice(0, 21)}…` : name;
  ctx.fillText(shortOwner, 82, 98);
  ctx.textAlign = 'right';
  const pageTag = language === 'my'
    ? `စာမျက်နှာ ${toMyanmarDigits(pageNum)}/${toMyanmarDigits(totalPages)}`
    : `Page ${pageNum} of ${totalPages}`;
  ctx.fillText(pageTag, W - 82, 98);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, 114);
  ctx.lineTo(W - 76, 114);
  ctx.stroke();
  ctx.restore();

  // Main illustration area
  const artY = 140;
  const artH = Math.round(H * 0.49);
  if (item.bubbleMy || item.bubbleEn) {
    // Bilingual letter badges along the top inside the art zone
    drawBubbleLetter(ctx, item.bubbleMy, W * 0.28, artY + 95, 130);
    drawBubbleLetter(ctx, item.bubbleEn, W * 0.72, artY + 95, 122);
    drawIllustration(ctx, item.id, { x: 140, y: artY + 170, w: W - 280, h: artH - 180 }, strokeScale);
  } else if (item.count) {
    drawCountGrid(ctx, item.count, item.shape, { x: 110, y: artY + 16, w: W - 220, h: artH - 32 }, strokeScale);
  } else {
    drawIllustration(ctx, item.id, { x: 110, y: artY + 10, w: W - 220, h: artH - 20 }, strokeScale);
  }

  // Vocabulary label below illustration
  const labelY = artY + artH + 54;
  const caption = language === 'my'
    ? item.my
    : language === 'en'
      ? item.en
      : `${item.my}  ·  ${item.en}`;
  const fitCap = wrapSingleLine(ctx, caption, 820, 800, 48, 28);
  if (!fitCap.fits) issues.push(`page_${pageNum}_caption_overflow`);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = fontStr(800, fitCap.size);
  fitCap.lines.forEach((line, i) => ctx.fillText(line, W / 2, labelY + i * (fitCap.size * 1.3)));

  // Dotted tracing practice rows
  const traceTop = labelY + fitCap.lines.length * (fitCap.size * 1.3) + 26;
  const rowGap = 112;
  const rowWidth = W - 180;
  const traceWord = language === 'my' ? item.my : (item.traceEn || item.en.toUpperCase());

  for (let r = 0; r < 2; r += 1) {
    const ry = traceTop + r * rowGap;
    if (ry + 82 > H - 105) break;
    // Ruled baseline & dashed midline
    ctx.save();
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(90, ry);
    ctx.lineTo(W - 90, ry);
    ctx.moveTo(90, ry + 36);
    ctx.lineTo(W - 90, ry + 36);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(90, ry + 72);
    ctx.lineTo(W - 90, ry + 72);
    ctx.stroke();
    ctx.restore();

    // Light gray tracing guide words repeated cleanly
    ctx.save();
    const traceFit = wrapSingleLine(ctx, traceWord, rowWidth * 0.45, 700, 44, 24);
    ctx.font = fontStr(700, traceFit.size);
    ctx.fillStyle = '#c4c4c4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const guideText = traceFit.lines[0];
    ctx.fillText(guideText, W * 0.31, ry + 60);
    ctx.fillText(guideText, W * 0.69, ry + 60);
    ctx.restore();
  }

  // Footer
  ctx.fillStyle = '#555555';
  ctx.font = fontStr(500, 18);
  ctx.textAlign = 'center';
  ctx.fillText('Trendy Coloring Studio · trendyshop.app', W / 2, H - 74);
}

function drawCertificate(ctx, W, H, model, strokeScale, issues) {
  const m = 52;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 5 * strokeScale;
  strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 28);
  ctx.lineWidth = 2 * strokeScale;
  strokeRoundRect(ctx, m + 16, m + 16, W - (m + 16) * 2, H - (m + 16) * 2, 20);
  [[m + 36, m + 36], [W - m - 36, m + 36], [m + 36, H - m - 36], [W - m - 36, H - m - 36]].forEach(([sx, sy]) => {
    drawHollowStar(ctx, sx, sy, 18);
  });
  ctx.restore();

  const { name, language } = model;
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.font = fontStr(800, 46);
  const heading = language === 'my'
    ? 'ထူးချွန် ပန်းချီဆရာလေး'
    : language === 'en'
      ? 'SUPER ARTIST AWARD'
      : 'SUPER ARTIST · ထူးချွန်ဆု';
  ctx.fillText(heading, W / 2, 165);

  drawIllustration(ctx, 'trophy', { x: 240, y: 205, w: W - 480, h: 420 }, strokeScale * 1.05);

  ctx.font = fontStr(600, 28);
  ctx.fillText(language === 'my' ? 'ဂုဏ်ပြုအပ်ပါသည်' : 'Proudly presented to', W / 2, 695);

  const fitName = wrapSingleLine(ctx, name, 760, 800, 60, 32);
  if (!fitName.fits) issues.push('cert_name_overflow');
  ctx.font = fontStr(800, fitName.size);
  const lh = fitName.size * 1.3;
  fitName.lines.forEach((line, i) => ctx.fillText(line, W / 2, 770 + i * lh));

  const ruleY = 770 + fitName.lines.length * lh + 8;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(150, ruleY);
  ctx.lineTo(W - 150, ruleY);
  ctx.stroke();
  ctx.restore();

  const praise = language === 'my'
    ? 'ဆေးရောင်ခြယ်စာအုပ် တစ်အုပ်လုံး ပြီးမြောက်အောင် ရောင်ခြယ်နိုင်ခဲ့ပါသည်။'
    : 'for coloring every page with creativity and joy!';
  const fitPraise = wrapSingleLine(ctx, praise, 780, 600, 28, 22);
  ctx.font = fontStr(600, fitPraise.size);
  fitPraise.lines.forEach((line, i) => ctx.fillText(line, W / 2, ruleY + 64 + i * 40));

  // Date & Signature lines
  const sigY = H - 200;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(140, sigY); ctx.lineTo(420, sigY);
  ctx.moveTo(W - 420, sigY); ctx.lineTo(W - 140, sigY);
  ctx.stroke();
  ctx.font = fontStr(600, 22);
  ctx.fillText(language === 'my' ? 'နေ့စွဲ · Date' : 'Date', 280, sigY + 34);
  ctx.fillText(language === 'my' ? 'မိဘ / ဆရာ လက်မှတ်' : 'Parent / Teacher', W - 280, sigY + 34);
  ctx.restore();

  ctx.fillStyle = '#555555';
  ctx.font = fontStr(500, 18);
  ctx.fillText('Trendy Coloring Studio · trendyshop.app', W / 2, H - 82);
}

/** Render one page to target canvas. Returns { issues }. */
export function renderColoringPage(canvas, page, model) {
  const paper = PAPER_SIZES[model.paperSize] || PAPER_SIZES.a4;
  const lineMode = LINE_MODES[model.lineMode] || LINE_MODES.bold;
  const VW = 1000;
  const VH = Math.round((1000 * paper.ptH) / paper.ptW);

  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / VW, canvas.height / VH);

  const issues = [];
  if (page.kind === 'cover') drawCover(ctx, VW, VH, model, page, lineMode.strokeScale, issues);
  else if (page.kind === 'certificate') drawCertificate(ctx, VW, VH, model, lineMode.strokeScale, issues);
  else drawActivityPage(ctx, VW, VH, model, page, lineMode.strokeScale, issues);

  ctx.restore();
  return { issues };
}
