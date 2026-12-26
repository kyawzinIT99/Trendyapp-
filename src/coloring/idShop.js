// Several customers on one print page, each with their own size and number of photos. Everything stays on the device.
import { ID_PAPERS, ID_SIZES } from './idPhoto.js';

const GAP = 2, EDGE = 3;
/** Places every photo in straight rows, tallest first, so one long cut frees a whole row. items = [{ size, qty }]; null when they do not all fit. */
export function shopSheet(items, paper) {
  const { w: a, h: b } = ID_PAPERS[paper];
  const all = items.flatMap((it, who) => Array.from({ length: it.qty }, () => ({ who, w: ID_SIZES[it.size].w, h: ID_SIZES[it.size].h })));
  all.sort((p, q) => q.h - p.h || q.w - p.w || p.who - q.who);
  for (const [w, h] of [[a, b], [b, a]]) {
    let x = EDGE, y = EDGE, tall = 0, wide = 0, ok = true;
    const boxes = [];
    for (const p of all) {
      if (tall && x + p.w > w - EDGE + 0.001) { x = EDGE; y += tall + GAP; tall = 0; }
      if (y + p.h > h - EDGE + 0.001 || x + p.w > w - EDGE + 0.001) { ok = false; break; }
      boxes.push({ x, y, w: p.w, h: p.h, who: p.who }); tall = Math.max(tall, p.h); x += p.w + GAP; wide = Math.max(wide, x - GAP);
    }
    if (!ok) continue;
    const dx = (w - EDGE - wide) / 2, dy = (h - EDGE - y - tall) / 2;
    return { w, h, boxes: boxes.map((p) => ({ ...p, x: p.x + (boxes.length ? dx : 0), y: p.y + (boxes.length ? dy : 0) })) };
  }
  return null;
}
export function drawShopSheet(canvas, items, paper, dpi = 300) {
  const page = shopSheet(items, paper); if (!page) return null;
  const k = dpi / 25.4, line = Math.max(1, 0.12 * k), ctx = canvas.getContext('2d', { willReadFrequently: true });
  canvas.width = Math.round(page.w * k); canvas.height = Math.round(page.h * k);
  ctx.imageSmoothingQuality = 'high'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const b of page.boxes) {
    // Whole pixels keep the faces sharp.
    const x = Math.round(b.x * k), y = Math.round(b.y * k), w = Math.round(b.w * k), h = Math.round(b.h * k);
    ctx.fillStyle = '#a9b3b8'; ctx.fillRect(x - line, y - line, w + line * 2, h + line * 2);
    ctx.drawImage(items[b.who].photo, x, y, w, h);
  }
  return page;
}
