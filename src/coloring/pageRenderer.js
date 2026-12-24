// Shared 2D Canvas page renderer for screen preview, 200 DPI print PNG, and multi-page PDF.
// Uses normalized coordinates (width = 1000) so preview and printed PDF match identically.
import { COVER_THEMES, PAPER_SIZES, themeCoverFile, toMyanmarDigits } from './catalog.js';
import { drawIllustration } from './illustrations.js';
import qrcode from 'qrcode-generator';
import { gifts, publicLink } from '../gift/offers.js';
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

const ART_CACHE = new Map();
const COVER_CACHE = new Map();
export function artThumbnail(artId) {
  return new URL(`../coloring-art/thumbs/${artId}.webp`, window.location.href).href;
}

export function themeCoverUrl(themeId) {
  return new URL(`../${themeCoverFile(themeId)}`, window.location.href).href;
}

export function loadCoverImage(themeId) {
  if (!themeId) return Promise.resolve(null);
  const cached = COVER_CACHE.get(themeId);
  if (cached) return cached;

  const p = new Promise((resolve) => {
    const img = new Image();
    img.fetchPriority = 'high';
    img.onload = () => resolve(img);
    img.onerror = () => {
      COVER_CACHE.delete(themeId);
      resolve(null);
    };
    img.src = themeCoverUrl(themeId);
  });
  COVER_CACHE.set(themeId, p);
  if (COVER_CACHE.size > 6) COVER_CACHE.delete(COVER_CACHE.keys().next().value);
  return p;
}

export function loadArtImage(artId) {
  if (!artId) return Promise.resolve(null);
  const cached = ART_CACHE.get(artId);
  if (cached) return cached;

  const p = new Promise((resolve) => {
    const img = new Image();
    img.fetchPriority = 'high';
    img.onload = () => resolve(img);
    img.onerror = () => {
      ART_CACHE.delete(artId);
      resolve(null);
    };
    // Built Vite app runs at /coloring/ -> art files live at ../coloring-art/<id>.png
    img.src = new URL(`../coloring-art/${artId}.png`, window.location.href).href;
  });
  ART_CACHE.set(artId, p);
  if (ART_CACHE.size > 6) ART_CACHE.delete(ART_CACHE.keys().next().value);
  return p;
}

// Vector outline of the same picture, for anything that is printed or saved.
// The pixel picture stays the one people paint on, and the fallback here.
export function loadPrintLines(artId) {
  if (!artId) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(loadArtImage(artId));
    img.src = new URL(`../coloring-lines/${artId}.svg`, window.location.href).href;
  });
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

function drawArtBox(ctx, img, box, radius = 18, framed = false) {
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, radius);
  else ctx.rect(box.x, box.y, box.w, box.h);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();

  if (img) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const pad = framed ? 16 : 0;
    const availW = box.w - pad * 2;
    const availH = box.h - pad * 2;
    const scale = Math.min(availW / iw, availH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = box.x + (box.w - dw) / 2;
    const dy = box.y + (box.h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }
  ctx.restore();

  if (framed) {
    ctx.save();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    strokeRoundRect(ctx, box.x, box.y, box.w, box.h, radius);
    ctx.restore();
  }
}

function drawCoverImageBox(ctx, img, box, radius = 22, borderColor = '#f3c86d', borderWidth = 4) {
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, radius);
  else ctx.rect(box.x, box.y, box.w, box.h);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.clip();

  if (img) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    // Use cover-fill so the rich full-color bookstore artwork fills the entire frame cleanly.
    const scale = Math.max(box.w / iw, box.h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = box.x + (box.w - dw) / 2;
    const dy = box.y + (box.h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = borderWidth;
  strokeRoundRect(ctx, box.x, box.y, box.w, box.h, radius);
  ctx.restore();
}

function drawCover(ctx, W, H, model, page, artMap, issues) {
  const { name, age, language } = model;
  const { theme } = page;
  const coverImg = model.colorCover !== false ? (artMap?.get(`cover:${theme.id}`) || null) : null;
  const useColor = model.colorCover !== false && Boolean(coverImg);

  if (useColor) {
    const pal = COVER_THEMES.find((c) => c.id === model.coverTheme) || COVER_THEMES[0];
    const m = 42;
    ctx.save();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4;
    strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 28);
    ctx.strokeStyle = pal.innerBorder;
    ctx.lineWidth = 1.5;
    strokeRoundRect(ctx, m + 14, m + 14, W - (m + 14) * 2, H - (m + 14) * 2, 22);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    const kicker = language === 'my'
      ? 'TRENDY  ·  ဆေးရောင်ခြယ် စာအုပ်'
      : 'TRENDY  /  COLOURING CLUB EDITION';
    ctx.fillStyle = pal.accent;
    ctx.font = fontStr(700, 22);
    ctx.fillText(kicker, W / 2, 118);

    const themeTitle = language === 'my' ? theme.label.my : theme.label.en;
    const fitTitle = wrapSingleLine(ctx, themeTitle, 800, 800, 58, 32);
    if (!fitTitle.fits) issues.push('cover_name_overflow');
    ctx.fillStyle = pal.title;
    ctx.font = fontStr(800, fitTitle.size);
    const titleLH = fitTitle.size * 1.24;
    fitTitle.lines.forEach((line, i) => ctx.fillText(line, W / 2, 188 + i * titleLH));

    const subY = 188 + fitTitle.lines.length * titleLH + 4;
    const ageSuffix = age
      ? (language === 'my' ? ` · အသက် ${toMyanmarDigits(age)} နှစ်` : ` · Age ${age}`)
      : '';
    const subLine = language === 'my'
      ? `ဆေးခြယ်ပုံ ${toMyanmarDigits(theme.pages.length)} ပုံ${ageSuffix}`
      : `${theme.pages.length} pictures to colour & keep${ageSuffix}`;
    ctx.fillStyle = pal.sub;
    ctx.font = fontStr(600, 25);
    ctx.fillText(subLine, W / 2, subY);

    const artTop = Math.max(subY + 42, 290);
    const boxBottom = H - 245;
    const boxW = W - 136;
    const boxH = Math.min(Math.round(boxW * 0.78), boxBottom - artTop);
    const boxY = artTop + Math.max(0, (boxBottom - artTop - boxH) / 2);
    drawCoverImageBox(ctx, coverImg, { x: (W - boxW) / 2, y: boxY, w: boxW, h: boxH }, 22, pal.accent, 4);

    // "THIS BOOK BELONGS TO" crisp nameplate with child's name printed inside
    const plateY = H - 210;
    ctx.fillStyle = pal.accent;
    ctx.font = fontStr(700, 20);
    ctx.fillText(language === 'my' ? 'ဤစာအုပ်ပိုင်ရှင်' : 'THIS BOOK BELONGS TO', W / 2, plateY);

    const plateW = 640;
    const plateH = 82;
    ctx.save();
    ctx.fillStyle = pal.plateBg;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect((W - plateW) / 2, plateY + 18, plateW, plateH, 16);
    else ctx.rect((W - plateW) / 2, plateY + 18, plateW, plateH);
    ctx.fill();
    if (pal.plateBorder && pal.plateBorder !== 'transparent') {
      ctx.strokeStyle = pal.plateBorder;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    const fitOwner = wrapSingleLine(ctx, name, plateW - 56, 800, 42, 24);
    ctx.fillStyle = pal.plateText;
    ctx.font = fontStr(800, fitOwner.size);
    ctx.fillText(fitOwner.lines[0] || name, W / 2, plateY + 72);

    const footerText = model.subtitle
      ? model.subtitle
      : model.hideBrand
        ? ''
        : 'Print-ready edition · Trendy Coloring Studio · trendyshop.app';
    if (footerText) {
      ctx.font = fontStr(600, 19);
      ctx.fillStyle = pal.footer;
      ctx.fillText(footerText, W / 2, H - 72);
    }
    return;
  }

  const m = 48;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 5;
  strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 28);
  ctx.lineWidth = 2;
  strokeRoundRect(ctx, m + 14, m + 14, W - (m + 14) * 2, H - (m + 14) * 2, 20);
  [
    [m + 34, m + 34], [W - m - 34, m + 34],
    [m + 34, H - m - 34], [W - m - 34, H - m - 34],
  ].forEach(([sx, sy]) => drawHollowStar(ctx, sx, sy, 18));
  ctx.restore();

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const kicker = language === 'my'
    ? 'မင်္ဂလာပါ'
    : 'TRENDY ILLUSTRATED EDITION';
  ctx.font = fontStr(700, 22);
  ctx.fillText(kicker, W / 2, 122);

  const mainTitle = language === 'my' ? `${name} ၏` : `${name}'s`;
  const fitName = wrapSingleLine(ctx, mainTitle, 780, 800, 58, 32);
  if (!fitName.fits) issues.push('cover_name_overflow');
  ctx.font = fontStr(800, fitName.size);
  const nameLineH = fitName.size * 1.32;
  fitName.lines.forEach((line, i) => ctx.fillText(line, W / 2, 192 + i * nameLineH));

  const subTitleY = 192 + fitName.lines.length * nameLineH + 10;
  const subTitle = language === 'my'
    ? 'ဆေးရောင်ခြယ်စာအုပ်'
    : language === 'en'
      ? 'Coloring Book'
      : 'Coloring Book · ဆေးရောင်ခြယ်စာအုပ်';
  const fitSub = wrapSingleLine(ctx, subTitle, 780, 800, 44, 26);
  ctx.font = fontStr(800, fitSub.size);
  fitSub.lines.forEach((line, i) => ctx.fillText(line, W / 2, subTitleY + i * (fitSub.size * 1.32)));

  const badgeY = subTitleY + fitSub.lines.length * (fitSub.size * 1.32) + 14;
  const themeLabel = language === 'my'
    ? theme.label.my
    : language === 'en'
      ? theme.label.en
      : `${theme.label.my} · ${theme.label.en}`;
  const ageSuffix = age
    ? (language === 'my' ? ` · အသက် ${toMyanmarDigits(age)} နှစ်` : ` · Age ${age}`)
    : '';
  const pillText = `${themeLabel}${ageSuffix}`;
  ctx.font = fontStr(700, 24);
  const pillW = Math.min(760, ctx.measureText(pillText).width + 58);
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  strokeRoundRect(ctx, W / 2 - pillW / 2, badgeY, pillW, 50, 25);
  ctx.restore();
  ctx.fillText(pillText, W / 2, badgeY + 34);

  const artTop = Math.max(badgeY + 78, 415);
  const artBottom = H - 130;
  const artSize = Math.min(W - 180, artBottom - artTop);
  const img = artMap?.get(page.artId) || null;
  drawArtBox(ctx, img, { x: (W - artSize) / 2, y: artTop, w: artSize, h: artSize }, 22);

  const footerText = model.subtitle
    ? model.subtitle
    : model.hideBrand
      ? ''
      : 'Trendy Coloring Studio · trendyshop.app';
  if (footerText) {
    ctx.font = fontStr(600, 20);
    ctx.fillStyle = '#444444';
    ctx.fillText(footerText, W / 2, H - 80);
  }
}

function drawActivityPage(ctx, W, H, model, page, artMap, issues) {
  const { name, language, showTracing } = model;
  const { item, pageNum, totalPages } = page;

  // Clean zero-trim bookstore header (no outer page border that looks like a cut box or shifts crookedly on printers)
  ctx.save();
  ctx.fillStyle = '#334155';
  ctx.font = fontStr(700, 21);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const shortOwner = name.length > 22 ? `${name.slice(0, 21)}…` : name;
  ctx.fillText(shortOwner, 68, 86);
  ctx.textAlign = 'right';
  const pageTag = language === 'my'
    ? `စာမျက်နှာ ${toMyanmarDigits(pageNum)}/${toMyanmarDigits(totalPages)}`
    : `Page ${pageNum} of ${totalPages}`;
  ctx.fillText(pageTag, W - 68, 86);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(68, 102);
  ctx.lineTo(W - 68, 102);
  ctx.stroke();
  ctx.restore();

  // Maximize crisp bookstore illustration directly on pure white paper (zero box/frame)
  const artTop = 122;
  const maxArtH = showTracing ? Math.round(H * 0.62) : Math.round(H * 0.74);
  const maxArtW = W - 96;
  const storySpace = item.story ? (language === 'both' ? 240 : 152) : 0;
  const artSize = Math.min(maxArtW, maxArtH, H - 336 - storySpace - (showTracing ? 110 : 0));
  const img = artMap?.get(page.artId) || null;
  drawArtBox(ctx, img, { x: (W - artSize) / 2, y: artTop, w: artSize, h: artSize }, 0, false);

  // Caption cleanly positioned under the framed artwork
  const labelY = artTop + artSize + 56;
  const caption = language === 'my'
    ? item.my
    : language === 'en'
      ? item.en
      : `${item.my}  ·  ${item.en}`;
  const fitCap = wrapSingleLine(ctx, caption, 820, 800, 42, 24);
  if (!fitCap.fits) issues.push(`page_${pageNum}_caption_overflow`);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = fontStr(800, fitCap.size);
  fitCap.lines.forEach((line, i) => ctx.fillText(line, W / 2, labelY + i * (fitCap.size * 1.3)));

  let nextY = labelY + fitCap.lines.length * (fitCap.size * 1.3) + 22;
  if (item.story) {
    const lines = language === 'both' ? [item.story.my, item.story.en] : [item.story[language]];
    ctx.fillStyle = '#252525';
    for (const text of lines) {
      const block = wrapSingleLine(ctx, text, W - 176, 500, 32, 27);
      ctx.font = fontStr(500, block.size);
      for (const line of block.lines) {
        ctx.fillText(line, W / 2, nextY, W - 176);
        nextY += 48;
      }
    }
    if (nextY > H - 80) issues.push('story_overflow');
  }

  // Optional tracing line for younger kids (Ages 4–7)
  if (showTracing) {
    const ry = nextY;
    if (ry + 76 <= H - 102) {
      ctx.save();
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(96, ry); ctx.lineTo(W - 96, ry);
      ctx.moveTo(96, ry + 34); ctx.lineTo(W - 96, ry + 34);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(96, ry + 68); ctx.lineTo(W - 96, ry + 68);
      ctx.stroke();

      const traceWord = language === 'my' ? item.my : (item.traceEn || item.en.toUpperCase());
      const traceFit = wrapSingleLine(ctx, traceWord, (W - 220) * 0.45, 700, 40, 22);
      ctx.font = fontStr(700, traceFit.size);
      ctx.fillStyle = '#8f8f8f';
      ctx.textAlign = 'center';
      ctx.fillText(traceFit.lines[0], W * 0.31, ry + 56);
      ctx.fillText(traceFit.lines[0], W * 0.69, ry + 56);
      ctx.restore();
    }
  }

  if (!model.hideBrand) {
    ctx.fillStyle = '#555555';
    ctx.font = fontStr(500, 18);
    ctx.textAlign = 'center';
    ctx.fillText('Trendy Coloring Studio · trendyshop.app', W / 2, H - 74);
  }
}

function drawBelongsTo(ctx, W, H, model) {
  const m = 52;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 5;
  strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 28);
  ctx.lineWidth = 2;
  strokeRoundRect(ctx, m + 16, m + 16, W - (m + 16) * 2, H - (m + 16) * 2, 20);
  [[m + 36, m + 36], [W - m - 36, m + 36], [m + 36, H - m - 36], [W - m - 36, H - m - 36]].forEach(([sx, sy]) => {
    drawHollowStar(ctx, sx, sy, 16);
  });
  ctx.restore();

  const my = model.language === 'my';
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = fontStr(800, 42);
  ctx.fillText(my ? 'ဤစာအုပ် ပိုင်ရှင်' : 'THIS BOOK BELONGS TO', W / 2, 200);
  ctx.font = fontStr(600, 24);
  ctx.fillStyle = '#444444';
  ctx.fillText(model.subtitle || (my ? 'ပျော်ရွှင်စွာ ဆေးရောင်ခြယ်ကြပါစို့' : 'Happy Coloring & Creative Play'), W / 2, 250);

  const fields = [
    { label: my ? 'နာမည် · NAME' : 'NAME', y: 400 },
    { label: my ? 'အသက် / အတန်း · AGE / CLASS' : 'AGE / CLASS', y: 550 },
    { label: my ? 'အကြိုက်ဆုံးအရောင် · FAVORITE COLOR' : 'FAVORITE COLOR', y: 700 },
    { label: my ? 'စတင်သည့်နေ့ · STARTED ON' : 'STARTED ON', y: 850 },
  ];
  const lineW = 620;
  fields.forEach((f) => {
    ctx.fillStyle = '#444444';
    ctx.font = fontStr(700, 20);
    ctx.fillText(f.label, W / 2, f.y - 22);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - lineW / 2, f.y);
    ctx.lineTo(W / 2 + lineW / 2, f.y);
    ctx.stroke();
  });

  if (model.name) {
    ctx.fillStyle = '#222222';
    ctx.font = fontStr(700, 34);
    ctx.fillText(model.name, W / 2, 390);
  }
  if (model.age) {
    ctx.fillStyle = '#222222';
    ctx.font = fontStr(700, 30);
    ctx.fillText(my ? `${toMyanmarDigits(model.age)} နှစ်` : String(model.age), W / 2, 540);
  }

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.5;
  strokeRoundRect(ctx, W / 2 - 220, H - 310, 440, 165, 18);
  ctx.fillStyle = '#555555';
  ctx.font = fontStr(700, 18);
  ctx.fillText(my ? 'သင့်အကြိုက်ဆုံး ပုံလေး ဆွဲပါ' : 'DRAW YOUR FAVORITE DOODLE HERE', W / 2, H - 270);

  if (!model.hideBrand) {
    ctx.font = fontStr(500, 18);
    ctx.fillText('Trendy Coloring Studio · trendyshop.app', W / 2, H - 82);
  }
}

function drawSwatchTest(ctx, W, H, model) {
  const m = 48;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3.5;
  strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 26);
  ctx.restore();

  const my = model.language === 'my';
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = fontStr(800, 38);
  ctx.fillText(my ? 'အရောင်စမ်းသပ် စာမျက်နှာ' : 'COLOR TEST & SWATCH PAGE', W / 2, 118);
  ctx.font = fontStr(500, 21);
  ctx.fillStyle = '#444444';
  ctx.fillText(my ? 'ဆေးမခြယ်မီ Marker နှင့် ရောင်စုံခဲတံများကို စမ်းသပ်ပါ' : 'Test markers, pencils & crayons here before coloring', W / 2, 154);

  const cols = 4;
  const rows = 5;
  const left = 92;
  const right = W - 92;
  const top = 192;
  const bottom = H - 310;
  const gapX = 24;
  const gapY = 28;
  const cellW = (right - left - gapX * (cols - 1)) / cols;
  const cellH = (bottom - top - gapY * (rows - 1)) / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = left + c * (cellW + gapX);
      const y = top + r * (cellH + gapY);
      ctx.save();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.4;
      strokeRoundRect(ctx, x, y, cellW, cellH - 22, 12);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + cellH - 6);
      ctx.lineTo(x + cellW - 4, y + cellH - 6);
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.font = fontStr(700, 15);
      ctx.textAlign = 'left';
      ctx.fillText(String(r * cols + c + 1).padStart(2, '0'), x + 10, y + 22);
      ctx.restore();
    }
  }

  // Blending strips
  ctx.fillStyle = '#111111';
  ctx.font = fontStr(700, 22);
  ctx.textAlign = 'center';
  ctx.fillText(my ? 'အရောင်ရောစပ် လေ့ကျင့်ကွက်' : 'BLENDING & SHADING STRIPS', W / 2, H - 252);
  for (let b = 0; b < 3; b += 1) {
    const by = H - 228 + b * 48;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(left, by, right - left, 34);
    for (let s = 1; s < 5; s += 1) {
      const sx = left + ((right - left) / 5) * s;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, by);
      ctx.lineTo(sx, by + 34);
      ctx.stroke();
    }
  }

  if (!model.hideBrand) {
    ctx.fillStyle = '#555555';
    ctx.font = fontStr(500, 18);
    ctx.fillText('Tip: Use a blank sheet behind pages for alcohol markers · trendyshop.app', W / 2, H - 62);
  }
}

function drawBackCover(ctx, W, H, model, page, artMap) {
  const coverImg = model.colorCover !== false ? (artMap?.get(`cover:${page.theme.id}`) || null) : null;
  const useColor = model.colorCover !== false && Boolean(coverImg);
  const my = model.language === 'my';
  const themeLabel = my ? page.theme.label.my : page.theme.label.en;
  const countLine = my
    ? `စာမျက်နှာ ${toMyanmarDigits(page.theme.pages.length)} ပုံ · Print-Ready`
    : `${page.theme.pages.length} original coloring pages · Print-ready edition`;

  if (useColor) {
    const pal = COVER_THEMES.find((c) => c.id === model.coverTheme) || COVER_THEMES[0];
    const m = 42;
    ctx.save();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4;
    strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 28);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = pal.accent;
    ctx.font = fontStr(700, 22);
    ctx.fillText('TRENDY  /  COLOURING CLUB', W / 2, 165);
    ctx.fillStyle = pal.title;
    ctx.font = fontStr(800, 44);
    ctx.fillText(my ? 'ဖန်တီးမှု အဆုံးသတ်' : 'KEEP CREATING!', W / 2, 240);
    ctx.fillStyle = pal.sub;
    ctx.font = fontStr(600, 26);
    ctx.fillText(themeLabel, W / 2, 294);

    drawCoverImageBox(ctx, coverImg, { x: W / 2 - 240, y: 360, w: 480, h: 360 }, 22, pal.accent, 3.5);

    ctx.fillStyle = pal.title;
    ctx.font = fontStr(600, 24);
    ctx.fillText(countLine, W / 2, 810);

    if (model.subtitle) {
      ctx.font = fontStr(700, 24);
      ctx.fillStyle = pal.accent;
      ctx.fillText(model.subtitle, W / 2, 880);
    }
    if (!model.hideBrand) {
      ctx.font = fontStr(600, 20);
      ctx.fillStyle = pal.footer;
      ctx.fillText('Trendy Coloring Studio · trendyshop.app', W / 2, H - 96);
    }
    return;
  }

  const m = 48;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 5;
  strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 28);
  ctx.lineWidth = 2;
  strokeRoundRect(ctx, m + 14, m + 14, W - (m + 14) * 2, H - (m + 14) * 2, 20);
  ctx.restore();

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = fontStr(800, 40);
  ctx.fillText(my ? 'ဖန်တီးမှု အဆုံးသတ်' : 'KEEP CREATING!', W / 2, 240);
  ctx.font = fontStr(600, 25);
  ctx.fillStyle = '#333333';
  ctx.fillText(themeLabel, W / 2, 294);

  const img = artMap?.get(page.artId) || null;
  if (img) {
    drawArtBox(ctx, img, { x: W / 2 - 220, y: 360, w: 440, h: 440 }, 24);
  }

  ctx.font = fontStr(600, 23);
  ctx.fillStyle = '#222222';
  ctx.fillText(countLine, W / 2, 875);

  if (model.subtitle) {
    ctx.font = fontStr(700, 24);
    ctx.fillStyle = '#000000';
    ctx.fillText(model.subtitle, W / 2, 935);
  }

  if (!model.hideBrand) {
    ctx.font = fontStr(600, 20);
    ctx.fillStyle = '#555555';
    ctx.fillText('Trendy Coloring Studio · trendyshop.app', W / 2, H - 105);
  }
}

function drawNextStory(ctx, model, x, y) {
  const index = gifts.findIndex((gift) => model.themeId === 'story-' + gift.id);
  const next = gifts[(index + 1) % gifts.length];
  const qr = qrcode(0, 'M');
  qr.addData(publicLink(next, model.language, 'story', 'print'));
  qr.make();
  const count = qr.getModuleCount();
  const size = Math.floor(120 / count);
  const offset = Math.floor(count * size / 2);
  ctx.save();
  ctx.fillStyle = '#000';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(x - offset + col * size, y - offset + row * size, size + 0.25, size + 0.25);
    }
  }
  ctx.font = fontStr(600, 16);
  ctx.fillText(model.language === 'my' ? 'နောက်ပုံပြင်' : 'Next story', x, y + offset + 30);
  ctx.restore();
}

function drawCertificate(ctx, W, H, model, issues) {
  const m = 52;
  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 5;
  strokeRoundRect(ctx, m, m, W - m * 2, H - m * 2, 28);
  ctx.lineWidth = 2;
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

  drawIllustration(ctx, 'trophy', { x: 240, y: 205, w: W - 480, h: 420 }, 1.15);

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

  const sigY = H - 200;
  drawNextStory(ctx, model, W / 2, sigY);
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

  if (!model.hideBrand) {
    ctx.fillStyle = '#555555';
    ctx.font = fontStr(500, 18);
    ctx.fillText('Trendy Coloring Studio · trendyshop.app', W / 2, H - 82);
  }
}

/** Render one page to target canvas. Returns { issues }. */
export function renderColoringPage(canvas, page, model, artMap = null) {
  const paper = PAPER_SIZES[model.paperSize] || PAPER_SIZES.a4;
  const VW = 1000;
  const VH = Math.round((1000 * paper.ptH) / paper.ptW);

  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Optional binding gutter: shifts content slightly away from the spiral/glue spine.
  const applyGutter = Boolean(model.gutter) && page.kind !== 'cover' && page.kind !== 'back_cover';
  const shiftNorm = applyGutter ? (page.index % 2 === 1 ? 26 : -26) : 0;
  const scaleX = canvas.width / VW;
  const scaleY = canvas.height / VH;
  if (applyGutter) {
    const innerScale = 0.94;
    const tx = (VW * (1 - innerScale)) / 2 + shiftNorm;
    const ty = (VH * (1 - innerScale)) / 2;
    ctx.scale(scaleX, scaleY);
    ctx.translate(tx, ty);
    ctx.scale(innerScale, innerScale);
  } else {
    ctx.scale(scaleX, scaleY);
  }

  const issues = [];
  if (page.kind === 'cover') drawCover(ctx, VW, VH, model, page, artMap, issues);
  else if (page.kind === 'belongs_to') drawBelongsTo(ctx, VW, VH, model);
  else if (page.kind === 'swatch_test') drawSwatchTest(ctx, VW, VH, model);
  else if (page.kind === 'back_cover') drawBackCover(ctx, VW, VH, model, page, artMap);
  else if (page.kind === 'certificate') drawCertificate(ctx, VW, VH, model, issues);
  else drawActivityPage(ctx, VW, VH, model, page, artMap, issues);

  ctx.restore();
  return { issues };
}
