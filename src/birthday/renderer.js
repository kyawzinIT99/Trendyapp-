// Canvas renderer shared by the live preview, the PNG download and every MP4 frame.
// One code path means the three outputs always show identical text and layout.
import { INK, artFor, drawCentrePiece, drawScene, mix, partyHat, setPipImage, star } from './party.js';
import { STAGE, TIMELINE, layerOpacity, layerOffsetY, hasMyanmar } from './template.js';
import { resolveStyle } from './themes.js';
import outfitUrl from './fonts/Outfit-Variable.ttf?url';
import pipUrl from './pip-party.webp?url';
import myanmarUrl from './fonts/NotoSansMyanmar-Variable.ttf?url';

export const FONT_LATIN = 'TBS Latin';
export const FONT_MYANMAR = 'TBS Myanmar';
const FAMILY = `"${FONT_LATIN}", "${FONT_MYANMAR}", sans-serif`;

let fontsPromise = null;
export function loadFonts() {
  if (fontsPromise) return fontsPromise;
  fontsPromise = (async () => {
    const faces = [
      // Latin face is limited to Latin ranges so Myanmar glyphs always fall back to Noto Sans Myanmar.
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
    // Pip joins two of the parties. A card still works if his picture cannot load.
    await new Promise((done) => {
      const img = new Image();
      img.onload = () => { setPipImage(img); done(); };
      img.onerror = done;
      img.src = pipUrl;
    });
    // Make sure both faces are resolvable by the canvas font matcher.
    await Promise.all([
      document.fonts.load(`700 40px "${FONT_LATIN}"`, 'Aa'),
      document.fonts.load(`700 40px "${FONT_MYANMAR}"`, 'မြန်မာ'),
    ]);
  })();
  fontsPromise.catch(() => { fontsPromise = null; });
  return fontsPromise;
}

const fontString = (weight, size) => `${weight} ${size}px ${FAMILY}`;

const wordSegmenter = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter('my', { granularity: 'word' })
  : null;
const graphemeSegmenter = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

function segmentsOf(paragraph) {
  if (wordSegmenter) return Array.from(wordSegmenter.segment(paragraph), (s) => s.segment);
  return paragraph.split(/(\s+)/);
}

function graphemesOf(text) {
  if (graphemeSegmenter) return Array.from(graphemeSegmenter.segment(text), (s) => s.segment);
  return Array.from(text);
}

// Greedy wrap: when spaces are present, keep space-separated phrases intact first so Burmese phrases
// don't break mid-word or orphan trailing particles (e.g. စေ။). Fall back to ICU word segments
// and grapheme clusters only when a piece exceeds maxWidth.
export function wrapText(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    const pushPiece = (piece) => {
      const candidate = line + piece;
      if (!line || ctx.measureText(candidate.trimEnd()).width <= maxWidth) {
        line = candidate;
        return;
      }
      lines.push(line.trimEnd());
      line = piece.trimStart();
    };
    const pushWordOrGraphemes = (piece) => {
      for (const seg of segmentsOf(piece)) {
        if (ctx.measureText(seg.trim()).width > maxWidth) {
          for (const g of graphemesOf(seg)) pushPiece(g);
        } else {
          pushPiece(seg);
        }
      }
    };
    if (/\s/.test(paragraph)) {
      for (const chunk of paragraph.split(/(\s+)/)) {
        if (!chunk) continue;
        if (ctx.measureText(chunk.trim()).width > maxWidth) {
          pushWordOrGraphemes(chunk);
        } else {
          pushPiece(chunk);
        }
      }
    } else {
      pushWordOrGraphemes(paragraph);
    }
    lines.push(line.trimEnd());
  }
  return lines.filter((l, i, arr) => l.length > 0 || arr.length === 1);
}

function metricsFor(ctx, size) {
  const m = ctx.measureText('Hgမြို့ကျွန်');
  const ascent = m.fontBoundingBoxAscent ?? size * 0.95;
  const descent = m.fontBoundingBoxDescent ?? size * 0.35;
  return { ascent, descent };
}

/**
 * Fit text inside a box by shrinking the font. Returns positioned lines and an ink-bounds check.
 * box: { x, y, width, height, align: 'center' }
 */
function fitBlock(ctx, text, opts) {
  const { box, weight = 700, maxSize, minSize, maxLines, color, kind = 'plain', lineHeightFactor } = opts;
  const mm = hasMyanmar(text);
  const lineFactor = mm ? 1.72 : lineHeightFactor || 1.22;
  let chosen = null;
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = fontString(weight, size);
    const lines = wrapText(ctx, text, box.width);
    const lineHeight = Math.round(size * lineFactor);
    const total = lines.length * lineHeight;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    chosen = { size, lines, lineHeight, total, widest };
    if (lines.length <= maxLines && total <= box.height && widest <= box.width) break;
  }
  const { size, lines, lineHeight, total } = chosen;
  ctx.font = fontString(weight, size);
  ctx.textAlign = 'center'; // ink bounds below are measured relative to the centred draw position
  ctx.textBaseline = 'alphabetic';
  const { ascent, descent } = metricsFor(ctx, size);
  const top = box.y + (box.height - total) / 2;
  const placed = lines.map((line, i) => {
    const baseline = top + i * lineHeight + (lineHeight - (ascent + descent)) / 2 + ascent;
    const m = ctx.measureText(line);
    const x = box.x + box.width / 2;
    return {
      text: line,
      x,
      baseline,
      ink: {
        left: x - m.actualBoundingBoxLeft,
        right: x + m.actualBoundingBoxRight,
        top: baseline - m.actualBoundingBoxAscent,
        bottom: baseline + m.actualBoundingBoxDescent,
      },
    };
  });
  const fits = lines.length <= maxLines && total <= box.height + 1 && chosen.widest <= box.width + 1;
  return { font: fontString(weight, size), size, color, kind, lines: placed, box, fits };
}

const SAFE = { left: 24, right: STAGE.width - 24, top: 24, bottom: STAGE.height - 24 };

function checkBlock(block) {
  const issues = [];
  if (!block.fits) issues.push('did_not_fit_box');
  for (const line of block.lines) {
    const { ink } = line;
    if (ink.left < SAFE.left || ink.right > SAFE.right || ink.top < SAFE.top || ink.bottom > SAFE.bottom) {
      issues.push('outside_safe_area');
    }
    // Ink may exceed the line box slightly (stacked Myanmar marks) but must stay inside the block box + margin.
    if (ink.top < block.box.y - 24 || ink.bottom > block.box.y + block.box.height + 24) {
      issues.push('ink_outside_block');
    }
  }
  return issues;
}

/** Compute every layer's positioned text once; frames reuse it. Fonts must be loaded first. */
export function computeLayout(ctx, model, style = resolveStyle(), hasPhoto = false) {
  const W = STAGE.width;
  const cx = W / 2;
  const frameId = style.frame?.id || 'classic';
  const wishColor = DARK_FRAMES.has(frameId) ? '#ffffff' : INK;
  // "HAPPY BIRTHDAY" is set on two lines, so the letters can be big.
  const title = model.kicker.length === 1 && !hasMyanmar(model.kicker[0])
    ? model.kicker[0].replace(' ', '\n')
    : model.kicker.join('\n');
  const twoLine = !hasMyanmar(title);

  const titleBlock = (y, height, maxSize, words = title) => fitBlock(ctx, words, {
    box: { x: 66, y, width: W - 132, height }, weight: 900, maxSize, minSize: 26, maxLines: 2, kind: 'title', lineHeightFactor: 0.98,
  });
  const nameBlock = (y, height, maxSize) => fitBlock(ctx, model.name, {
    box: { x: 104, y, width: W - 208, height }, weight: 900, maxSize, minSize: 30, maxLines: 2, kind: 'name', lineHeightFactor: 1.06,
  });
  const ribbonFor = (block) => {
    const left = Math.min(...block.lines.map((l) => l.ink.left));
    const right = Math.max(...block.lines.map((l) => l.ink.right));
    const width = Math.min(588, Math.max(300, right - left + 92));
    const height = Math.max(96, block.lines.length * block.size * (hasMyanmar(model.name) ? 1.72 : 1.06) + 34);
    return { x: cx - width / 2, y: block.box.y + (block.box.height - height) / 2, width, height };
  };
  const agePill = (y) => (model.ageLine
    ? fitBlock(ctx, model.ageLine, { box: { x: 130, y, width: W - 260, height: 54 }, weight: 800, maxSize: 30, minSize: 18, maxLines: 1, kind: 'pill', color: INK })
    : null);
  const wish = (panel, maxSize) => fitBlock(ctx, model.greeting, {
    box: { x: panel.x + 44, y: panel.y + 40, width: panel.width - 88, height: panel.height - 72 }, weight: 700, maxSize, minSize: 22, maxLines: 10, kind: 'wish', color: wishColor,
  });

  // With a photo, the birthday person is the star: the picture takes the big place in the
  // middle and the name ribbon sits across its lower edge.
  const P = hasPhoto;
  const oneLine = P && twoLine ? title.replace('\n', ' ') : title;
  const revealName = P ? nameBlock(884, 150, 100) : nameBlock(420, 170, 104);
  const revealPill = agePill(1064);
  const greetingName = P ? nameBlock(356, 130, 78) : nameBlock(64, 150, 78);
  const greetingPanel = { x: 48, y: P ? 552 : 452, width: W - 96, height: P ? 468 : 560, radius: 40 };
  const greetingPill = agePill(greetingPanel.y - 28);
  const holdName = P ? nameBlock(610, 140, 92) : nameBlock(300, 150, 104);
  const holdPanel = { x: 48, y: 806, width: W - 96, height: 272, radius: 36 };
  const holdPill = agePill(holdPanel.y - 28);

  const hero = (y, r) => ({ x: cx, y, r, photo: hasPhoto, number: model.ageNumber || '' });
  const layers = {
    reveal: {
      blocks: [P ? titleBlock(60, 220, twoLine ? 122 : 70) : titleBlock(110, 270, twoLine ? 142 : 76), revealName, revealPill].filter(Boolean),
      ribbon: ribbonFor(revealName), panels: [], hero: P ? hero(612, 246) : hero(830, 190),
    },
    greeting: {
      blocks: [greetingName, wish(greetingPanel, 60), greetingPill].filter(Boolean),
      ribbon: ribbonFor(greetingName), panels: [greetingPanel], hero: P ? hero(202, 146) : hero(326, 92),
    },
    hold: {
      blocks: [
        P ? titleBlock(38, 112, twoLine ? 84 : 48, oneLine) : titleBlock(66, 224, twoLine ? 122 : 66), holdName, wish(holdPanel, 44), holdPill,
        model.footer ? fitBlock(ctx, model.footer, { box: { x: 160, y: 1094, width: W - 320, height: 34 }, weight: 700, maxSize: 20, minSize: 16, maxLines: 1, kind: 'footer', color: '#ffffff' }) : null,
      ].filter(Boolean),
      ribbon: ribbonFor(holdName), panels: [holdPanel], hero: P ? hero(396, 224) : hero(618, 136),
    },
  };

  const issues = [];
  Object.entries(layers).forEach(([id, layer]) => {
    layer.blocks.forEach((block, i) => {
      checkBlock(block).forEach((issue) => issues.push(`${id}[${i}]:${issue}`));
    });
  });
  return { layers, issues };
}

const PAPER = '#fffaf0';
const DARK_FRAMES = new Set(['minimal', 'cyber-hud']);

function roundRect(ctx, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(r.x, r.y, r.width, r.height, r.radius);
  else ctx.rect(r.x, r.y, r.width, r.height);
}
const inset = (p, d) => ({ x: p.x + d, y: p.y + d, width: p.width - d * 2, height: p.height - d * 2, radius: Math.max(6, p.radius - d * 0.7) });
const corners = (p, d) => [[p.x + d, p.y + d, 1, 1], [p.x + p.width - d, p.y + d, -1, 1], [p.x + d, p.y + p.height - d, 1, -1], [p.x + p.width - d, p.y + p.height - d, -1, -1]];

/** The card paper behind the wish. Each frame is a different kind of paper. */
function drawPanel(ctx, p, frameId, art) {
  const accent = art.ribbon;
  const paint = (r, fill, line = INK, lw = 7) => {
    roundRect(ctx, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (lw) { ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(); }
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (frameId === 'minimal') {
    paint(p, `${mix(art.ribbon, '#16203f', 0.42)}e0`, INK, 6);
    ctx.restore();
    return;
  }
  if (frameId === 'cyber-hud') {
    paint(p, 'rgba(14, 16, 58, 0.88)');
    ctx.shadowColor = '#5cf2ff';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = '#5cf2ff';
    ctx.lineWidth = 6;
    corners(p, 20).forEach(([x, y, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(x + sx * 52, y);
      ctx.lineTo(x + sx * 12, y);
      ctx.lineTo(x, y + sy * 12);
      ctx.lineTo(x, y + sy * 52);
      ctx.stroke();
    });
    ctx.restore();
    return;
  }

  // The solid shadow gives the paper its sticker depth.
  const drop = { ...p, y: p.y + 10 };
  if (frameId === 'scallop') {
    const edge = (q) => {
      const n = Math.round(q.width / 48);
      const m = Math.round(q.height / 48);
      const a = q.width / n;
      const b = q.height / m;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y);
      for (let i = 0; i < n; i += 1) ctx.arc(q.x + a * (i + 0.5), q.y, a / 2, Math.PI, 0);
      for (let i = 0; i < m; i += 1) ctx.arc(q.x + q.width, q.y + b * (i + 0.5), b / 2, -Math.PI / 2, Math.PI / 2);
      for (let i = n - 1; i >= 0; i -= 1) ctx.arc(q.x + a * (i + 0.5), q.y + q.height, a / 2, 0, Math.PI);
      for (let i = m - 1; i >= 0; i -= 1) ctx.arc(q.x, q.y + b * (i + 0.5), b / 2, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath();
    };
    const q = inset(p, 18);
    edge({ ...q, y: q.y + 10 }); ctx.fillStyle = INK; ctx.fill();
    edge(q); ctx.fillStyle = PAPER; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
    ctx.setLineDash([2, 15]);
    roundRect(ctx, inset(q, 14)); ctx.strokeStyle = accent; ctx.lineWidth = 6; ctx.stroke();
  } else if (frameId === 'cinema') {
    const ticket = (dy) => {
      const mid = p.y + p.height / 2 + dy;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y + dy, p.width, p.height, 18);
      return mid;
    };
    ticket(10); ctx.fillStyle = INK; ctx.fill();
    ticket(0); ctx.fillStyle = PAPER; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
    [p.y + 3.5, p.y + p.height - 31.5].forEach((y) => {
      ctx.fillStyle = INK; ctx.fillRect(p.x + 4, y, p.width - 8, 28);
      ctx.fillStyle = PAPER;
      for (let x = p.x + 24; x < p.x + p.width - 30; x += 38) { ctx.beginPath(); ctx.roundRect(x, y + 7, 20, 14, 4); ctx.fill(); }
    });
  } else if (frameId === 'crown-gold') {
    const gold = ctx.createLinearGradient(p.x, p.y, p.x + p.width, p.y + p.height);
    ['#fff0b3', '#e0a52e', '#ffe9a0', '#b3801f', '#ffe08a'].forEach((f, i) => gold.addColorStop(i / 4, f));
    paint(drop, INK, INK);
    paint(p, gold);
    paint(inset(p, 20), PAPER, INK, 5);
    corners(p, 20).forEach(([x, y]) => star(ctx, x, y, 19, '#fff6dc', 0, 4.5));
  } else {
    paint(drop, INK, INK);
    paint(p, PAPER);
    if (frameId === 'ornate') {
      roundRect(ctx, inset(p, 15)); ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.stroke();
      roundRect(ctx, inset(p, 24)); ctx.lineWidth = 2; ctx.stroke();
      corners(p, 34).forEach(([x, y, sx, sy]) => {
        ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + sx * 44, y); ctx.quadraticCurveTo(x, y, x, y + sy * 44); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + sx * 17, y + sy * 17, 6, 0, Math.PI * 2); ctx.fillStyle = accent; ctx.fill();
      });
    } else if (frameId === 'ribbon') {
      // Paper tape holds the wish at two corners.
      [[p.x + 34, p.y + 10, -0.62], [p.x + p.width - 34, p.y + 10, 0.62]].forEach(([x, y, a], i) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = i ? art.pop[1] : art.pop[0]; ctx.strokeStyle = INK; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.rect(-60, -17, 120, 34); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let k = -42; k < 60; k += 24) ctx.fillRect(k, -14, 9, 28);
        ctx.restore();
      });
    } else {
      roundRect(ctx, inset(p, 15)); ctx.strokeStyle = accent; ctx.lineWidth = 3.5; ctx.stroke();
    }
  }
  ctx.restore();
}

/** Folded ribbon behind the name. */
function drawRibbon(ctx, r, fill) {
  const dark = mix(fill, '#16203f', 0.38);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  const path = (pts, f) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = f; ctx.fill(); ctx.stroke(); };
  const { x, y, width: w, height: h } = r;
  [[x, 1], [x + w, -1]].forEach(([e, k]) => {
    path([[e + k * 34, y + 20], [e - k * 54, y + 20], [e - k * 30, y + 20 + h / 2], [e - k * 54, y + 20 + h], [e + k * 34, y + 20 + h]], mix(fill, '#16203f', 0.16));
    path([[e, y + h], [e + k * 34, y + h], [e + k * 34, y + h + 20]], dark);
  });
  path([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill);
  ctx.fillStyle = 'rgba(255,255,255,.26)';
  ctx.fillRect(x + 5, y + 9, w - 10, 8);
  ctx.restore();
}

/** Big foil number for the age, sized to fit its circle. */
function drawNumber(ctx, text, x, y, r, fill, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.6) * 6);
  ctx.rotate(Math.sin(t * 1.1) * 0.035);
  let size = r * 2.35;
  ctx.font = fontString(900, size);
  const wide = ctx.measureText(text).width;
  size *= Math.min(1, (r * (text.length > 1 ? 3.3 : 2.4)) / wide);
  ctx.font = fontString(900, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const m = ctx.measureText(text);
  const by = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  const ink = size * 0.135;
  ctx.strokeStyle = INK;
  ctx.lineWidth = ink;
  ctx.strokeText(text, 0, by + size * 0.045);
  ctx.strokeText(text, 0, by);
  ctx.strokeStyle = fill;
  ctx.lineWidth = ink * 0.56;
  ctx.strokeText(text, 0, by);
  const shade = ctx.createLinearGradient(0, by - size * 0.75, 0, by + size * 0.05);
  shade.addColorStop(0, mix(fill, '#ffffff', 0.5));
  shade.addColorStop(0.5, fill);
  shade.addColorStop(1, mix(fill, '#c4452a', 0.3));
  ctx.fillStyle = shade;
  ctx.fillText(text, 0, by);
  // One moving glint, the way light runs over foil.
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, size * 0.022);
  ctx.setLineDash([size * 0.2, size * 0.09, size * 0.05, size * 6]);
  ctx.lineDashOffset = -size * 0.4;
  ctx.strokeText(text, -size * 0.012, by - size * 0.012);
  ctx.restore();
  ctx.restore();
}

function drawPhoto(ctx, { x, y, r }, img, art, t) {
  ctx.save();
  ctx.translate(x, y);
  // In the video the picture bounces in; afterwards it sways very gently.
  const k = Math.min(1, Math.max(0, (t - 0.55) / 0.9));
  const pop = t < 5 ? Math.max(0.001, 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2) : 1;
  ctx.scale(pop, pop);
  // Stars and dots circle the birthday person.
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8 + t * 0.22;
    const R = r * (1.35 + Math.sin(t * 2.2 + i * 2) * 0.03);
    if (i % 2) star(ctx, Math.cos(a) * R, Math.sin(a) * R, r * 0.085, art.pop[i % art.pop.length], a, 4.5);
    else { ctx.beginPath(); ctx.arc(Math.cos(a) * R, Math.sin(a) * R, r * 0.035, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); }
  }
  // A turning flower edge around the picture.
  const petals = 14;
  const edge = (R) => {
    ctx.beginPath();
    for (let i = 0; i < petals; i += 1) {
      const a = (i * Math.PI * 2) / petals + t * 0.08;
      ctx.moveTo(Math.cos(a) * R + r * 0.21, Math.sin(a) * R);
      ctx.arc(Math.cos(a) * R, Math.sin(a) * R, r * 0.21, 0, Math.PI * 2);
    }
  };
  edge(r); ctx.strokeStyle = INK; ctx.lineWidth = 13; ctx.stroke();
  edge(r); ctx.fillStyle = art.pop[1]; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r - 10, 0, Math.PI * 2); ctx.save(); ctx.clip();
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const side = Math.min(iw, ih);
  // Faces sit in the upper part of tall photos, so the crop leans up. A slow zoom keeps it alive.
  const zoom = 1.04 + Math.sin(t * 0.45) * 0.04;
  ctx.scale(zoom, zoom);
  ctx.drawImage(img, (iw - side) / 2, (ih - side) * 0.3, side, side, -r + 10, -r + 10, r * 2 - 20, r * 2 - 20);
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r - 10, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.stroke();
  // The party hat sits on the frame, never on the photo itself.
  partyHat(ctx, -r * 0.74, -r * 0.8, r / 260, -0.74 + Math.sin(t * 2) * 0.04, art.pop[0], art.pop[3]);
  ctx.restore();
}

function drawHero(ctx, h, photoImg, style, art, t) {
  const fill = style.palette?.colors ? art.pop[0] : '#ffc93c';
  if (h.photo && photoImg) {
    drawPhoto(ctx, h, photoImg, art, t);
    if (h.number) {
      // Longer ages are drawn smaller, so the number never covers the face.
      const size = h.r * [0.44, 0.33, 0.25][Math.min(h.number.length, 3) - 1];
      const half = size * (h.number.length > 1 ? 1.75 : 1);
      drawNumber(ctx, h.number, Math.min(h.x + h.r * 0.98, STAGE.width - 22 - half), h.y + h.r * 0.68, size, fill, t);
    }
  } else if (h.number) {
    drawNumber(ctx, h.number, h.x, h.y, h.r, fill, t);
    [[-1.62, -0.5, 0.17], [1.62, -0.62, 0.2], [-1.5, 0.62, 0.13], [1.52, 0.56, 0.14]].forEach(([dx, dy, k], i) => star(ctx, h.x + dx * h.r, h.y + dy * h.r + Math.sin(t * 2 + i) * 5, h.r * k, art.pop[i % art.pop.length], Math.sin(t + i) * 0.3, 5));
  } else drawCentrePiece(ctx, style.scene?.id, h.x, h.y, h.r, art, t);
}

/** Sticker letters: thick ink edge, solid ink depth, bouncing one after another. */
function drawTitle(ctx, block, letters, t) {
  const mm = block.lines.some((l) => hasMyanmar(l.text));
  const edge = Math.max(12, block.size * 0.2);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  const marks = [];
  block.lines.forEach((line, row) => {
    // Burmese letters join, so that line moves as one piece.
    if (mm || hasMyanmar(line.text)) { marks.push([line.text, line.x, line.baseline + Math.sin(t * 2.2) * 3, letters[row % letters.length], 0]); return; }
    let x = line.x - ctx.measureText(line.text).width / 2;
    [...line.text].forEach((ch, i) => {
      const w = ctx.measureText(ch).width;
      if (ch.trim()) marks.push([ch, x + w / 2, line.baseline + Math.sin(t * 2.6 - i * 0.55 - row) * block.size * 0.035, letters[(i + row) % letters.length], Math.sin(i * 2.4 + row) * 0.05]);
      x += w;
    });
  });
  const each = (draw) => marks.forEach(([ch, x, y, fill, a]) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); draw(ch, fill); ctx.restore(); });
  ctx.lineWidth = edge;
  each((ch) => { ctx.strokeText(ch, 0, block.size * 0.07); ctx.strokeText(ch, 0, 0); });
  each((ch, fill) => { ctx.fillStyle = fill; ctx.fillText(ch, 0, 0); });
}

function drawLayer(ctx, layer, style, photoImg, art, t) {
  const frameId = style.frame?.id || 'classic';
  drawHero(ctx, layer.hero, photoImg, style, art, t);
  layer.panels.forEach((p) => drawPanel(ctx, p, frameId, art));
  if (layer.ribbon) drawRibbon(ctx, layer.ribbon, art.ribbon);
  layer.blocks.forEach((block) => {
    ctx.font = block.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (block.kind === 'title') { drawTitle(ctx, block, art.letters, t); return; }
    if (block.kind === 'pill') {
      const w = ctx.measureText(block.lines[0].text).width + 60;
      roundRect(ctx, { x: STAGE.width / 2 - w / 2, y: block.box.y, width: w, height: block.box.height, radius: 27 });
      ctx.fillStyle = mix(art.pop[1], '#ffffff', 0.25); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
    }
    const outline = { name: block.size * 0.15, footer: 6, wish: frameId === 'minimal' ? 7 : 0 }[block.kind] || 0;
    block.lines.forEach((line) => {
      if (outline) { ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = outline; ctx.strokeText(line.text, line.x, line.baseline); }
      ctx.fillStyle = block.kind === 'name' ? '#ffffff' : block.color;
      ctx.fillText(line.text, line.x, line.baseline);
    });
  });
}

/** Draw one complete frame at time t (seconds). */
export function drawFrame(ctx, t, layout, opts = {}) {
  const { style = resolveStyle(), seed = 20261211, photoImg = null, watermark = false } = opts;
  const { width: W, height: H } = STAGE;
  ctx.save();
  ctx.globalAlpha = 1;
  drawScene(ctx, t, W, H, style, seed);
  const art = artFor(style);
  TIMELINE.layers.forEach((spec) => {
    const alpha = layerOpacity(spec, t);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, layerOffsetY(spec, t));
    drawLayer(ctx, layout.layers[spec.id], style, photoImg, art, t);
    ctx.restore();
  });
  if (watermark) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.font = fontString(600, 18);
    const label = 'Made with trendyshop.app';
    const tw = ctx.measureText(label).width;
    const pw = tw + 28;
    const ph = 30;
    const px = (W - pw) / 2;
    const py = H - ph - 22;
    ctx.fillStyle = 'rgba(22, 32, 63, 0.82)';
    roundRect(ctx, { x: px, y: py, width: pw, height: ph, radius: 15 });
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, W / 2, py + ph / 2 + 1);
    ctx.restore();
  }
  ctx.restore();
}

export const PNG_TIME = 27;
