// Canvas renderer shared by the live preview, the PNG download and every MP4 frame.
// One code path means the three outputs always show identical text and layout.
import { drawSpace } from './background.js';
import { STAGE, TIMELINE, layerOpacity, layerOffsetY, hasMyanmar } from './template.js';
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
export function computeLayout(ctx, model) {
  const W = STAGE.width;
  const M = 60;
  const inner = W - M * 2;
  const kickerText = model.kicker.join('\n');
  const gold = '#ffd166';
  const white = '#ffffff';
  const soft = '#e9e3ff';

  const reveal = [
    fitBlock(ctx, kickerText, { box: { x: M, y: 300, width: inner, height: 170 }, maxSize: 48, minSize: 26, maxLines: 2, color: gold }),
    fitBlock(ctx, model.name, { box: { x: M, y: 480, width: inner, height: 320 }, weight: 800, maxSize: 124, minSize: 44, maxLines: 3, color: white }),
  ];
  if (model.ageLine) {
    reveal.push(fitBlock(ctx, model.ageLine, { box: { x: M + 60, y: 820, width: inner - 120, height: 90 }, weight: 600, maxSize: 40, minSize: 24, maxLines: 1, color: '#1b1340', shadow: false, pill: true }));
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

  const hold = [
    fitBlock(ctx, kickerText, { box: { x: M, y: 150, width: inner, height: 150 }, maxSize: 44, minSize: 24, maxLines: 2, color: gold }),
    fitBlock(ctx, model.name, { box: { x: M, y: 310, width: inner, height: 240 }, weight: 800, maxSize: 104, minSize: 40, maxLines: 3, color: white }),
  ];
  if (model.ageLine) {
    hold.push(fitBlock(ctx, model.ageLine, { box: { x: M, y: 560, width: inner, height: 70 }, weight: 600, maxSize: 36, minSize: 22, maxLines: 1, color: gold }));
  }
  const holdPanel = { x: 44, y: 660, width: W - 88, height: 380, radius: 32 };
  hold.push(fitBlock(ctx, greetingText, { box: { x: holdPanel.x + 36, y: holdPanel.y + 30, width: holdPanel.width - 72, height: holdPanel.height - 60 }, weight: 600, maxSize: 46, minSize: 22, maxLines: 9, color: soft }));
  hold.push(fitBlock(ctx, model.footer, { box: { x: M, y: 1170, width: inner, height: 50 }, weight: 600, maxSize: 26, minSize: 18, maxLines: 1, color: 'rgba(255,255,255,0.72)', shadow: false }));

  const layers = {
    reveal: { blocks: reveal, panels: [] },
    greeting: { blocks: greeting, panels: [panel] },
    hold: { blocks: hold, panels: [holdPanel] },
  };
  // age pill background in the reveal layer
  if (model.ageLine) {
    const pillBlock = reveal[2];
    ctx.font = pillBlock.font;
    const w = Math.min(inner, ctx.measureText(pillBlock.lines[0].text).width + 72);
    layers.reveal.pills = [{ x: W / 2 - w / 2, y: 828, width: w, height: 74, radius: 37, color: '#ffd166' }];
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

function drawLayer(ctx, layer) {
  layer.panels.forEach((p) => {
    ctx.fillStyle = 'rgba(12, 10, 40, 0.58)';
    roundRect(ctx, p);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
  });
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
export function drawFrame(ctx, t, layout) {
  const { width: W, height: H } = STAGE;
  ctx.save();
  ctx.globalAlpha = 1;
  drawSpace(ctx, t, W, H);
  TIMELINE.layers.forEach((spec) => {
    const alpha = layerOpacity(spec, t);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, layerOffsetY(spec, t));
    drawLayer(ctx, layout.layers[spec.id]);
    ctx.restore();
  });
  ctx.restore();
}

export const PNG_TIME = 27;
