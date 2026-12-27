// The night, the lake or the tree, the family, and every light a child adds.
import { FONT_LATIN, FONT_MYANMAR } from '../coloring/pageRenderer.js';
import { eventById, inLang } from './events.js';
import { GRID } from './link.js';
import { say } from './words.js';

export const W = 1080, H = 1350;
export const COLOURS = ['#ffc94d', '#ff5f4a', '#35dcf0', '#54eca0', '#ff6fb8', '#fff1cf'];
const INK = '#16203f', FAMILY = `"${FONT_LATIN}", "${FONT_MYANMAR}", "Noto Sans Thai", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif`;
const TAU = Math.PI * 2;
const noise = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const out = t => 1 - (1 - t) ** 3;
const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const rgba = (hex, a) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;

// Where a tap may go: the open sky, or the branches of the tree.
const TREE = { top: 318, low: 900, half: y => 26 + (y - 318) * 0.62 };
const AREA = { sky: [140, 410, 940, 735], tree: [0, 372, 1080, 760] };
export function spotAt(scene, x, y) {
  const [x0, y0, x1, y1] = AREA[scene];
  const py = clamp(y, y0, y1), half = TREE.half(py) - 26;
  const px = scene === 'tree' ? clamp(x, 540 - half, 540 + half) : clamp(x, x0, x1);
  return { x: Math.round((px - x0) / (x1 - x0) * GRID), y: Math.round((py - y0) / (y1 - y0) * GRID) };
}
const place = (scene, l) => { const [x0, y0, x1, y1] = AREA[scene]; return [x0 + l.x / GRID * (x1 - x0), y0 + l.y / GRID * (y1 - y0)]; };

const glows = new Map();
function glow(colour) {
  if (!glows.has(colour)) {
    const c = sheet(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.07, 'rgba(255,255,255,.9)'); r.addColorStop(0.17, rgba(colour, 1)); r.addColorStop(0.36, rgba(colour, 0.34)); r.addColorStop(1, rgba(colour, 0));
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); glows.set(colour, c);
  }
  return glows.get(colour);
}
const dot = (ctx, colour, x, y, size) => ctx.drawImage(glow(colour), x - size / 2, y - size / 2, size, size);

// Points of each firework, from 0 to 1 around its middle.
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));
const heart = a => [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16];
// The same number of sparks on every stretch of the outline.
const even = (n, f) => { const fine = ring(600, f), far = [0]; for (let i = 1; i <= 600; i += 1) { const a = fine[i - 1], b = fine[i % 600]; far.push(far[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); } let k = 0; return Array.from({ length: n }, (_, i) => { while (far[k + 1] < i / n * far[600]) k += 1; return fine[k % 600]; }); };
const starAt = a => { const k = (a / TAU * 10) % 2, t = k < 1 ? k : 2 - k; const p = TAU / 10, u = Math.floor(a / TAU * 5) * 2 * p, tip = [Math.sin(k < 1 ? u : u + 2 * p), -Math.cos(k < 1 ? u : u + 2 * p)], dip = [Math.sin(u + p) * 0.42, -Math.cos(u + p) * 0.42]; return [tip[0] + (dip[0] - tip[0]) * t, tip[1] + (dip[1] - tip[1]) * t]; };
const SPARKS = [
  [...ring(34, a => [Math.sin(a), Math.cos(a), 1]), ...ring(24, a => [Math.sin(a + 0.1) * 0.7, Math.cos(a + 0.1) * 0.7, 0.8]), ...ring(14, a => [Math.sin(a) * 0.38, Math.cos(a) * 0.38, 0.7, 1])],
  [...even(84, a => { const r = 0.34 + 0.66 * Math.abs(Math.cos(a * 3)); return [Math.sin(a) * r, Math.cos(a) * r]; }).map(p => [...p, 0.85]), ...ring(12, a => [Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.9, 1])],
  [...even(60, heart).map(p => [...p, 0.9]), ...even(28, heart).map(p => [...p.map(v => v * 0.58), 0.65, 1])],
  [...ring(70, a => [...starAt(a), 0.9]), ...ring(30, a => [...starAt(a).map(v => v * 0.52), 0.65, 1])],
];

function firework(ctx, l, i, p, soft = 0) {
  const [x, y] = place('sky', l), colour = COLOURS[l.colour], size = 112 + noise(i + l.x * 7) * 26, turn = l.shape === 0 ? noise(i) : (noise(i + 9) - 0.5) * 0.34;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (p < 0.36) {
    const t = out(p / 0.36), from = 905;
    for (let k = 0; k < 14; k += 1) { const back = clamp(t - k * 0.028, 0, 1); ctx.globalAlpha = (1 - k / 14) * 0.8; dot(ctx, colour, x + Math.sin(back * 7 + i) * 5, from + (y - from) * back, 30 - k * 1.4); }
    ctx.restore(); return;
  }
  const t = clamp((p - 0.36) / 0.64, 0, 1), grow = out(t), flash = Math.max(0, 1 - t * 3);
  // The film passes soft, so its quick bursts never flash hard.
  if (flash && soft) { ctx.globalAlpha = flash * 0.6 * soft; dot(ctx, colour, x, y, 560); ctx.globalAlpha = flash * 0.5 * soft; dot(ctx, '#fff1cf', x, y, 260); }
  else if (flash) { ctx.globalAlpha = flash; dot(ctx, '#fff1cf', x, y, 620); }
  ctx.globalAlpha = 0.42 + flash * 0.4; dot(ctx, colour, x, y, size * 3.5);
  ctx.translate(x, y); ctx.rotate(turn); ctx.lineCap = 'round';
  const line = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size);
  line.addColorStop(0, rgba(colour, 0)); line.addColorStop(1, rgba(colour, 0.95));
  ctx.strokeStyle = line; ctx.lineWidth = 3.4; ctx.globalAlpha = 1; ctx.beginPath();
  for (const [a, b] of SPARKS[l.shape]) { const r = grow * size; ctx.moveTo(a * r * (l.shape ? 0.72 : 0.42), b * r * (l.shape ? 0.72 : 0.42)); ctx.lineTo(a * r, b * r); }
  ctx.stroke();
  for (const [a, b, s, pale] of SPARKS[l.shape]) { ctx.globalAlpha = pale ? 0.8 : 1; dot(ctx, pale ? '#fff1cf' : colour, a * grow * size, b * grow * size, 34 * s * (1 + flash * 0.6)); }
  ctx.restore();
}

function ornament(ctx, l, i, p) {
  const [x, y] = place('tree', l), colour = COLOURS[l.colour], t = clamp(p / 0.7, 0, 1), pop = t === 1 ? 1 : 1 + Math.sin(t * 8.5) * (1 - t) * 0.42 - (1 - t) ** 3, r = 32;
  ctx.save(); ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.95 * t; dot(ctx, colour, 0, 0, 250 + (1 - t) * 260);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, t * 4); ctx.scale(Math.max(0.01, pop), Math.max(0.01, pop)); ctx.rotate((noise(i + 3) - 0.5) * 0.3);
  ctx.beginPath();
  if (l.shape === 0) ctx.arc(0, 0, r, 0, TAU);
  else ring(90, a => a).forEach((a, k) => { const [u, v] = l.shape === 1 ? [Math.sin(a) * (0.82 + 0.3 * Math.cos(a * 5)), -Math.cos(a) * (0.82 + 0.3 * Math.cos(a * 5))] : l.shape === 2 ? heart(a) : starAt(a); ctx[k ? 'lineTo' : 'moveTo'](u * r * 1.16, v * r * 1.16); });
  ctx.closePath();
  const shine = ctx.createRadialGradient(-r * 0.35, -r * 0.4, 2, 0, 0, r * 1.3);
  shine.addColorStop(0, '#fffdf4'); shine.addColorStop(0.4, colour); shine.addColorStop(1, colour);
  ctx.fillStyle = shine; ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill();
  if (l.shape === 1) { ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fillStyle = l.colour === 0 ? '#fff' : '#ffc94d'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke(); }
  ctx.restore();
}

function stars(ctx, low) {
  for (let i = 0; i < 170; i += 1) { ctx.globalAlpha = 0.25 + noise(i) * 0.7; dot(ctx, i % 5 ? '#fff1cf' : '#35dcf0', noise(i + 400) * W, noise(i + 800) ** 1.2 * low, 7 + noise(i + 60) ** 5 * 26); }
  ctx.globalAlpha = 1;
}
function hill(ctx, points, fill) { ctx.beginPath(); ctx.moveTo(-10, H); ctx.lineTo(-10, points[0]); const step = (W + 20) / (points.length - 1); for (let i = 1; i < points.length; i += 1) ctx.bezierCurveTo(-10 + step * (i - 0.5), points[i - 1], -10 + step * (i - 0.5), points[i], -10 + step * i, points[i]); ctx.lineTo(W + 10, H); ctx.fillStyle = fill; ctx.fill(); }

const WATER = 900;
function skyBack(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, WATER);
  sky.addColorStop(0, '#03141c'); sky.addColorStop(0.55, '#052631'); sky.addColorStop(0.85, '#0f5a55'); sky.addColorStop(1, '#d79a55');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter'; stars(ctx, 760); ctx.globalCompositeOperation = 'source-over';
  hill(ctx, [800, 742, 818, 760, 836, 770, 806], '#0b4a48');
  hill(ctx, [858, 832, 868, 846, 872, 836, 862], '#062c30');
  // A small town along the shore.
  for (let i = 0; i < 26; i += 1) {
    const x = 14 + i * 42 + noise(i) * 14, w = 24 + noise(i + 5) * 20, h = 22 + noise(i + 11) * 40, y = WATER - h;
    ctx.fillStyle = '#041f25'; ctx.beginPath(); ctx.moveTo(x, WATER); ctx.lineTo(x, y); ctx.lineTo(x + w / 2, y - 15); ctx.lineTo(x + w, y); ctx.lineTo(x + w, WATER); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.95; if (noise(i + 21) > 0.2) dot(ctx, '#ffc94d', x + w / 2, y + 12, 30); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
}
function treeSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 930);
  sky.addColorStop(0, '#04121f'); sky.addColorStop(0.6, '#0a3148'); sky.addColorStop(1, '#1c6474');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter'; stars(ctx, 820);
  // Northern lights.
  [['#54eca0', 470, 0.0, 420], ['#35dcf0', 400, 2.1, 340], ['#ffc94d', 560, 4.2, 220]].forEach(([colour, base, phase, tall], k) => {
    const ray = sheet(1, 200), g = ray.getContext('2d'), f = g.createLinearGradient(0, 0, 0, 200);
    f.addColorStop(0, rgba(colour, 0)); f.addColorStop(0.72, rgba(colour, 0.34)); f.addColorStop(0.93, rgba(colour, 0.62)); f.addColorStop(1, rgba(colour, 0)); g.fillStyle = f; g.fillRect(0, 0, 1, 200);
    for (let x = 0; x < W; x += 3) { const low = base + Math.sin(x / 170 + phase) * 74 + Math.sin(x / 61 + phase * 2) * 24, h = tall * (0.72 + 0.28 * Math.sin(x / 37 + phase) * Math.sin(x / 13 + k)); ctx.globalAlpha = 0.5 + 0.3 * Math.sin(x / 90 + phase * 3); ctx.drawImage(ray, x, low - h, 3.4, h); }
  });
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function treeLand(ctx) {
  hill(ctx, [850, 800, 862, 812, 868, 806, 846], '#2c6f84');
  // Little fir trees far away.
  for (let i = 0; i < 24; i += 1) { const x = i * 47 + noise(i) * 20, h = 50 + noise(i + 4) * 60, y = 905; ctx.fillStyle = '#0b3a45'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 24, y - h); ctx.lineTo(x + 48, y); ctx.fill(); }
  const snow = ctx.createLinearGradient(0, 870, 0, H); snow.addColorStop(0, '#f3fbff'); snow.addColorStop(0.45, '#cfe6ef'); snow.addColorStop(1, '#a5cbdb');
  hill(ctx, [905, 884, 872, 868, 872, 886, 900], snow);
  // The great tree.
  ctx.fillStyle = 'rgba(16,60,84,.3)'; ctx.beginPath(); ctx.ellipse(540, 924, 400, 40, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6d4632'; ctx.fillRect(506, 860, 68, 74);
  for (let tier = 5; tier >= 0; tier -= 1) {
    const y0 = TREE.top - 8 + tier * 82, y1 = y0 + 176, half = TREE.half(y1) + 10, n = 5 + tier, w = half * 2 / n;
    const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#0a4038'); g.addColorStop(1, '#17805f');
    const edge = () => { for (let k = 0; k < n; k += 1) { const x = 540 + half - k * w; ctx.quadraticCurveTo(x - w / 2, y1 + 40, x - w, y1 - Math.sin((k + 1) / n * Math.PI) * -12); } };
    ctx.beginPath(); ctx.moveTo(540, y0); ctx.quadraticCurveTo(540 + half * 0.35, y1 - 50, 540 + half, y1); edge(); ctx.quadraticCurveTo(540 - half * 0.35, y1 - 50, 540, y0); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#062a2b'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(540 + half, y1); edge(); ctx.strokeStyle = '#e8f7fb'; ctx.lineWidth = 9; ctx.stroke();
  }
}

const treeBack = ctx => { treeSky(ctx); treeLand(ctx); };

function fairyLights(ctx, on, time) {
  if (!on) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let row = 0; row < 5; row += 1) { const y = 440 + row * 92, half = TREE.half(y) - 34, n = 6 + row * 3; for (let i = 0; i <= n; i += 1) { const u = i / n; ctx.globalAlpha = on * (0.6 + 0.4 * Math.sin(time * 2.2 + i * 1.9 + row)); dot(ctx, '#ffc94d', 540 - half + half * 2 * u, y + Math.sin(u * Math.PI) * 34, 34); } }
  ctx.restore();
}
function topStar(ctx, on, time) {
  ctx.save(); ctx.translate(540, 296);
  if (on) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = on; dot(ctx, '#ffc94d', 0, 0, 430 + Math.sin(time * 2) * 26); ctx.globalAlpha = on * 0.5; ctx.fillStyle = '#ffe9b0'; for (let i = 0; i < 4; i += 1) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.ellipse(0, 0, i % 2 ? 190 : 120, 2.4, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  ctx.beginPath(); ring(100, a => a).forEach((a, k) => { const [u, v] = starAt(a); ctx[k ? 'lineTo' : 'moveTo'](u * 54, v * 54); }); ctx.closePath();
  ctx.fillStyle = on > 0.3 ? '#ffd766' : '#77754f'; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill(); ctx.restore();
}

function write(ctx, value, y, size, { max = 940, weight = 800, colour = '#fff6df', x = 540 } = {}) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  let s = size; do { ctx.font = `${weight} ${s}px ${FAMILY}`; s -= 2; } while (s > 18 && ctx.measureText(value).width > max);
  ctx.fillStyle = colour; ctx.fillText(value, x, y);
}
function shiningTitle(ctx, card, on) {
  const event = card.design || eventById(card.event), greeting = inLang(event.greeting, card.lang);
  const lines = event.year ? [[greeting, 150, 118], [String(card.year), 278, 132]] : [[greeting, 168, 118]];
  for (const [value, y, size] of lines) {
    ctx.save(); ctx.globalAlpha = 0.16 + on * 0.84;
    if (on) { ctx.shadowColor = '#ffb52e'; ctx.shadowBlur = 46 * on; write(ctx, value, y, size, { colour: '#ffc94d' }); ctx.shadowBlur = 14 * on; ctx.shadowColor = '#fff0c4'; }
    write(ctx, value, y, size, { colour: on ? '#fff8e6' : '#9fc4bd' }); ctx.restore();
  }
}

let family = null;
export function loadFamily() {
  family ||= new Promise((yes, no) => { const img = new Image(); img.onload = () => yes(img); img.onerror = () => { family = null; no(new Error('Family picture missing')); }; img.src = '/trendy-family.webp'; });
  return family;
}

const PLACE = import.meta.env?.VITE_MOBILE_APP === '1' ? 'Trendy Pip' : 'Trendy Pip · trendyshop.app/card';

export function createScene(canvas, img, scale) {
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d'), layer = () => { const c = sheet(canvas.width, canvas.height), g = c.getContext('2d'); g.scale(scale, scale); return g; };
  let back = null, backKind = '', lit = null, litKey = '', litCount = 0;

  // state: progress(i) is 0 before a light starts and 1 when it is fully on; shine is the greeting, words the names.
  return function draw(card, { progress = () => 1, shine = 1, words = 1, time = 0 } = {}) {
    // The owner page passes a design of its own to show an event before it is saved.
    const { scene } = card.design || eventById(card.event);
    if (backKind !== scene) { back = layer(); (scene === 'sky' ? skyBack : treeBack)(back); backKind = scene; litKey = ''; }
    const one = scene === 'sky' ? firework : ornament, on = card.lights.map((_, i) => clamp(progress(i), 0, 1));
    let ready = on.findIndex(p => p < 1); if (ready < 0) ready = on.length;
    // Finished lights are kept on their own layer, so a full sky stays smooth on small phones.
    const key = card.event + JSON.stringify(card.lights.slice(0, litCount));
    if (!lit || key !== litKey || ready < litCount) { lit = layer(); litCount = 0; }
    for (; litCount < ready; litCount += 1) one(lit, card.lights[litCount], litCount, 1);
    litKey = card.event + JSON.stringify(card.lights.slice(0, litCount));

    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(back.canvas, 0, 0, W, H);
    if (scene === 'tree') fairyLights(ctx, shine, time);
    ctx.globalCompositeOperation = scene === 'sky' ? 'lighter' : 'source-over'; ctx.globalAlpha = scene === 'sky' ? 0.93 + Math.sin(time * 3) * 0.07 : 1;
    ctx.drawImage(lit.canvas, 0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    for (let i = ready; i < on.length; i += 1) if (on[i] > 0) one(ctx, card.lights[i], i, on[i]);
    if (scene === 'tree') topStar(ctx, shine, time);

    if (scene === 'sky') {
      // The lake shows the whole sky, upside down and rippling.
      const strips = 54, tall = 250;
      ctx.fillStyle = '#04222a'; ctx.fillRect(0, WATER, W, H - WATER);
      for (let i = 0; i < strips; i += 1) {
        const u = i / strips, from = WATER - 4 - u * 640, sway = Math.sin(i * 0.9 + time * 1.7) * (2 + u * 13);
        ctx.globalAlpha = 0.84 - u * 0.3; ctx.drawImage(canvas, 0, Math.max(0, (from - 12) * scale), canvas.width, 12 * scale, sway - 14, WATER + u * tall, W + 28, tall / strips + 1);
      }
      ctx.globalAlpha = 1;
      const shade = ctx.createLinearGradient(0, WATER, 0, WATER + tall); shade.addColorStop(0, 'rgba(2,24,30,.05)'); shade.addColorStop(1, 'rgba(2,24,30,.62)'); ctx.fillStyle = shade; ctx.fillRect(0, WATER, W, tall);
      hill(ctx, [1140, 1096, 1078, 1070, 1078, 1096, 1140], '#0d5a48'); hill(ctx, [1158, 1118, 1100, 1092, 1100, 1118, 1158], '#0a4639');
    }
    ctx.fillStyle = scene === 'sky' ? 'rgba(2,20,24,.42)' : 'rgba(28,82,108,.28)'; ctx.beginPath(); ctx.ellipse(540, 1120, 350, 24, 0, 0, TAU); ctx.fill();
    ctx.drawImage(img, 180, 745, 720, 720 * img.naturalHeight / img.naturalWidth);
    if (scene === 'tree') {
      ctx.fillStyle = '#fff'; for (let i = 0; i < 120; i += 1) { const deep = noise(i + 7), y = (noise(i) * H + time * (26 + deep * 62)) % (H + 20) - 10; ctx.globalAlpha = 0.35 + deep * 0.6; ctx.beginPath(); ctx.arc((noise(i + 90) * W + Math.sin(time * 0.7 + i) * 24 + W) % W, y, 2 + deep * 5, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    }
    shiningTitle(ctx, card, shine);
    const dark = scene === 'sky' ? '#fff6df' : INK, bright = scene === 'sky' ? '#ffd76f' : '#0b5f55';
    ctx.globalAlpha = words;
    write(ctx, say(card.lang, 'w' + card.wish), 1204, 42, { colour: dark, max: 960, weight: 700 });
    const names = [card.to && say(card.lang, 'for_n', card.to), card.from && say(card.lang, 'from_n', card.from)].filter(Boolean);
    if (names.length === 2) names.forEach((n, i) => write(ctx, n, 1264, 38, { colour: bright, max: 450, x: i ? 780 : 300 })); else if (names[0]) write(ctx, names[0], 1264, 38, { colour: bright, max: 900 });
    ctx.globalAlpha = 0.86; write(ctx, PLACE, 1320, 25, { colour: dark, weight: 650 }); ctx.globalAlpha = 1;
  };
}

// The film draws the same card in motion.
export { clamp, dot, fairyLights, firework, hill, noise, ornament, out, place, rgba, shiningTitle, topStar, treeLand, treeSky, PLACE, TREE, WATER, write };
