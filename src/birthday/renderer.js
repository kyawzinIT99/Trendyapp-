// Canvas renderer shared by the live preview, the PNG download and every MP4 frame.
// One code path means the three outputs always show identical text and layout.
import { drawScene } from './background.js';
import { STAGE, TIMELINE, layerOpacity, layerOffsetY, hasMyanmar } from './template.js';
import { resolveStyle } from './themes.js';
import outfitUrl from './fonts/Outfit-Variable.ttf?url';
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
  const { box, weight = 700, maxSize, minSize, maxLines, color, shadow = true, letterSpacing = 0 } = opts;
  const mm = hasMyanmar(text);
  const lineFactor = mm ? 1.72 : 1.22;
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
  return { font: fontString(weight, size), size, color, shadow, letterSpacing, lines: placed, box, fits };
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
  const M = 60;
  const inner = W - M * 2;
  const kickerText = model.kicker.join('\n');
  const { colors } = style;
  const gold = colors.accent;
  const white = colors.text;
  const soft = colors.soft;

  const reveal = hasPhoto
    ? [
        fitBlock(ctx, kickerText, { box: { x: M, y: 375, width: inner, height: 150 }, maxSize: 44, minSize: 24, maxLines: 2, color: gold }),
        fitBlock(ctx, model.name, { box: { x: M, y: 530, width: inner, height: 270 }, weight: 800, maxSize: 112, minSize: 40, maxLines: 3, color: white }),
      ]
    : [
        fitBlock(ctx, kickerText, { box: { x: M, y: 300, width: inner, height: 170 }, maxSize: 48, minSize: 26, maxLines: 2, color: gold }),
        fitBlock(ctx, model.name, { box: { x: M, y: 480, width: inner, height: 320 }, weight: 800, maxSize: 124, minSize: 44, maxLines: 3, color: white }),
      ];
  if (model.ageLine) {
    const ay = hasPhoto ? 825 : 820;
    reveal.push(fitBlock(ctx, model.ageLine, { box: { x: M + 60, y: ay, width: inner - 120, height: 90 }, weight: 600, maxSize: 40, minSize: 24, maxLines: 1, color: colors.pillText, shadow: false, pill: true }));
  }

  const greetingText = model.greeting;
  const greeting = [
    fitBlock(ctx, model.name, { box: { x: M, y: 150, width: inner, height: 150 }, weight: 800, maxSize: 72, minSize: 34, maxLines: 2, color: white }),
  ];
  if (model.ageLine) {
    greeting.push(fitBlock(ctx, model.ageLine, { box: { x: M, y: 305, width: inner, height: 70 }, weight: 600, maxSize: 34, minSize: 22, maxLines: 1, color: gold }));
  }
  const panel = { x: 44, y: 410, width: W - 88, height: 560, radius: 36 };
  greeting.push(fitBlock(ctx, greetingText, { box: { x: panel.x + 40, y: panel.y + 40, width: panel.width - 80, height: panel.height - 80 }, weight: 600, maxSize: 58, minSize: 26, maxLines: 10, color: white }));

  const hold = hasPhoto
    ? [
        fitBlock(ctx, kickerText, { box: { x: M, y: 248, width: inner, height: 115 }, maxSize: 38, minSize: 22, maxLines: 2, color: gold }),
        fitBlock(ctx, model.name, { box: { x: M, y: 370, width: inner, height: 185 }, weight: 800, maxSize: 88, minSize: 36, maxLines: 3, color: white }),
      ]
    : [
        fitBlock(ctx, kickerText, { box: { x: M, y: 150, width: inner, height: 150 }, maxSize: 44, minSize: 24, maxLines: 2, color: gold }),
        fitBlock(ctx, model.name, { box: { x: M, y: 310, width: inner, height: 240 }, weight: 800, maxSize: 104, minSize: 40, maxLines: 3, color: white }),
      ];
  if (model.ageLine) {
    const hay = hasPhoto ? 565 : 560;
    hold.push(fitBlock(ctx, model.ageLine, { box: { x: M, y: hay, width: inner, height: 65 }, weight: 600, maxSize: 36, minSize: 22, maxLines: 1, color: gold }));
  }
  const holdPanel = hasPhoto
    ? { x: 44, y: 650, width: W - 88, height: 390, radius: 32 }
    : { x: 44, y: 660, width: W - 88, height: 380, radius: 32 };
  hold.push(fitBlock(ctx, greetingText, { box: { x: holdPanel.x + 36, y: holdPanel.y + 30, width: holdPanel.width - 72, height: holdPanel.height - 60 }, weight: 600, maxSize: 46, minSize: 22, maxLines: 9, color: soft }));
  if (model.footer) hold.push(fitBlock(ctx, model.footer, { box: { x: M, y: 1170, width: inner, height: 50 }, weight: 600, maxSize: 26, minSize: 18, maxLines: 1, color: 'rgba(255,255,255,0.72)', shadow: false }));

  const layers = {
    reveal: { blocks: reveal, panels: [], photo: hasPhoto ? { cx: W / 2, cy: 250, r: 102 } : null },
    greeting: { blocks: greeting, panels: [panel], photo: null },
    hold: { blocks: hold, panels: [holdPanel], photo: hasPhoto ? { cx: W / 2, cy: 170, r: 68 } : null },
  };
  if (model.ageLine) {
    const pillBlock = reveal[2];
    ctx.font = pillBlock.font;
    const w = Math.min(inner, ctx.measureText(pillBlock.lines[0].text).width + 72);
    layers.reveal.pills = [{ x: W / 2 - w / 2, y: hasPhoto ? 833 : 828, width: w, height: 74, radius: 37, color: colors.pillBg }];
  }

  const issues = [];
  Object.entries(layers).forEach(([id, layer]) => {
    layer.blocks.forEach((block, i) => {
      checkBlock(block).forEach((issue) => issues.push(`${id}[${i}]:${issue}`));
    });
  });
  return { layers, issues };
}

function roundRect(ctx, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(r.x, r.y, r.width, r.height, r.radius);
  else ctx.rect(r.x, r.y, r.width, r.height);
}

function drawCornerDotStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.36;
    const a = (i * Math.PI) / 4;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPanel(ctx, p, style) {
  const { colors, frame } = style;
  const fid = frame?.id || 'classic';

  if (fid === 'minimal') {
    // Open spotlight: translucent fill without heavy border, accent top & bottom hairline rules
    ctx.fillStyle = colors.panelBg;
    roundRect(ctx, p);
    ctx.fill();
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + 120, p.y);
    ctx.lineTo(p.x + p.width - 120, p.y);
    ctx.moveTo(p.x + 120, p.y + p.height);
    ctx.lineTo(p.x + p.width - 120, p.y + p.height);
    ctx.stroke();
    drawCornerDotStar(ctx, p.x + p.width / 2, p.y, 11, colors.accent);
    drawCornerDotStar(ctx, p.x + p.width / 2, p.y + p.height, 11, colors.accent);
    return;
  }

  // Base translucent card fill
  ctx.fillStyle = colors.panelBg;
  roundRect(ctx, p);
  ctx.fill();
  ctx.strokeStyle = colors.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  if (fid === 'ornate') {
    const inset = 12;
    const inner = { x: p.x + inset, y: p.y + inset, width: p.width - inset * 2, height: p.height - inset * 2, radius: Math.max(8, p.radius - 10) };
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1.6;
    roundRect(ctx, inner);
    ctx.stroke();
    const cs = 22;
    [
      [p.x + 20, p.y + 20, 1, 1],
      [p.x + p.width - 20, p.y + 20, -1, 1],
      [p.x + 20, p.y + p.height - 20, 1, -1],
      [p.x + p.width - 20, p.y + p.height - 20, -1, -1],
    ].forEach(([cx, cy, sx, sy]) => {
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * cs);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * cs, cy);
      ctx.stroke();
    });
  } else if (fid === 'scallop') {
    const inset = 10;
    ctx.save();
    ctx.setLineDash([8, 9]);
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2.5;
    roundRect(ctx, { x: p.x + inset, y: p.y + inset, width: p.width - inset * 2, height: p.height - inset * 2, radius: Math.max(10, p.radius - 8) });
    ctx.stroke();
    ctx.restore();
    drawCornerDotStar(ctx, p.x + 18, p.y + 18, 12, colors.accent);
    drawCornerDotStar(ctx, p.x + p.width - 18, p.y + 18, 12, colors.accent);
    drawCornerDotStar(ctx, p.x + 18, p.y + p.height - 18, 12, colors.accent);
    drawCornerDotStar(ctx, p.x + p.width - 18, p.y + p.height - 18, 12, colors.accent);
  } else if (fid === 'ribbon') {
    const rw = 164;
    const rh = 30;
    const rx = p.x + p.width / 2 - rw / 2;
    const ry = p.y - rh / 2;
    ctx.fillStyle = colors.accent;
    roundRect(ctx, { x: rx, y: ry, width: rw, height: rh, radius: 15 });
    ctx.fill();
    ctx.fillStyle = colors.pillText;
    ctx.font = fontString(800, 14);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★  WISH  ★', p.x + p.width / 2, p.y + 1);
  } else if (fid === 'cyber-hud') {
    const pad = 10;
    const arm = 34;
    ctx.save();
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 4;
    const corners = [
      [p.x - pad, p.y - pad, 1, 1],
      [p.x + p.width + pad, p.y - pad, -1, 1],
      [p.x - pad, p.y + p.height + pad, 1, -1],
      [p.x + p.width + pad, p.y + p.height + pad, -1, -1],
    ];
    corners.forEach(([cx, cy, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + sx * arm, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * arm);
      ctx.stroke();
    });
    ctx.strokeStyle = `${colors.accent}88`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - 10, p.y + p.height * 0.5 - 24);
    ctx.lineTo(p.x - 10, p.y + p.height * 0.5 + 24);
    ctx.moveTo(p.x + p.width + 10, p.y + p.height * 0.5 - 24);
    ctx.lineTo(p.x + p.width + 10, p.y + p.height * 0.5 + 24);
    ctx.stroke();
    ctx.restore();
  } else if (fid === 'cinema') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + 28, p.y + 16);
    ctx.lineTo(p.x + p.width - 28, p.y + 16);
    ctx.moveTo(p.x + 28, p.y + p.height - 16);
    ctx.lineTo(p.x + p.width - 28, p.y + p.height - 16);
    ctx.stroke();
    ctx.fillStyle = colors.accent;
    ctx.font = fontString(700, 12);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('●  FEATURE  REEL  ●', p.x + p.width / 2, p.y - 14);
    ctx.restore();
  } else if (fid === 'crown-gold') {
    const inset = 9;
    const inner = { x: p.x + inset, y: p.y + inset, width: p.width - inset * 2, height: p.height - inset * 2, radius: Math.max(8, p.radius - 7) };
    ctx.save();
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    roundRect(ctx, inner);
    ctx.stroke();
    // Top gold diamond crest
    const cx = p.x + p.width / 2;
    const cy = p.y - 2;
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.lineTo(cx + 18, cy);
    ctx.lineTo(cx, cy + 12);
    ctx.lineTo(cx - 18, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.pillText;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPhotoBadge(ctx, slot, photoImg, style) {
  if (!slot || !photoImg) return;
  const { cx, cy, r } = slot;
  const { colors, frame } = style;
  ctx.save();
  // Soft outer glow
  const g = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * 1.38);
  g.addColorStop(0, `${colors.accent}66`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.38, 0, Math.PI * 2);
  ctx.fill();

  // Circular center-cover crop
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const iw = photoImg.naturalWidth || photoImg.width;
  const ih = photoImg.naturalHeight || photoImg.height;
  const side = Math.min(iw, ih);
  const sx = (iw - side) / 2;
  const sy = (ih - side) / 2;
  ctx.drawImage(photoImg, sx, sy, side, side, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  // Accent ring
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = frame?.id === 'ornate' ? 6 : 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.stroke();

  if (frame?.id === 'ornate' || frame?.id === 'scallop') {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 11, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLayer(ctx, layer, style, photoImg) {
  layer.panels.forEach((p) => drawPanel(ctx, p, style));
  drawPhotoBadge(ctx, layer.photo, photoImg, style);
  (layer.pills || []).forEach((p) => {
    ctx.fillStyle = p.color;
    roundRect(ctx, p);
    ctx.fill();
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  layer.blocks.forEach((block) => {
    ctx.font = block.font;
    ctx.fillStyle = block.color;
    if (block.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }
    block.lines.forEach((line) => ctx.fillText(line.text, line.x, line.baseline));
  });
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

/** Draw one complete frame at time t (seconds). */
export function drawFrame(ctx, t, layout, opts = {}) {
  const { style = resolveStyle(), seed = 20261211, photoImg = null, watermark = false } = opts;
  const { width: W, height: H } = STAGE;
  ctx.save();
  ctx.globalAlpha = 1;
  drawScene(ctx, t, W, H, style, seed);
  TIMELINE.layers.forEach((spec) => {
    const alpha = layerOpacity(spec, t);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, layerOffsetY(spec, t));
    drawLayer(ctx, layout.layers[spec.id], style, photoImg);
    ctx.restore();
  });
  if (watermark) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.font = fontString(600, 18);
    const label = 'Made with trendyshop.app';
    const tw = ctx.measureText(label).width;
    const pw = tw + 28;
    const ph = 30;
    const px = (W - pw) / 2;
    const py = H - ph - 22;
    ctx.fillStyle = 'rgba(10, 10, 32, 0.56)';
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
