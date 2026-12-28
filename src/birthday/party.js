// The 22 party worlds behind every birthday card, drawn in Trendy's bold ink-outline style.
// Deterministic: the same time and seed always give the same picture, so the preview,
// the PNG and each MP4 frame match.
import { resolveStyle } from './themes.js';

export const INK = '#16203f';
const { sin, cos, PI, abs, floor, max } = Math;
const TAU = PI * 2;

let pipImage = null;
export const setPipImage = (img) => { pipImage = img; };

/* ── Colours ── */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
};
// The same hue, but clear and bright: dark swatches would turn the whole card muddy.
const vivid = (h, light, least = 0.62) => {
  const [r, g, b] = rgb(h).map((v) => v / 255);
  const hi = Math.max(r, g, b);
  const d = hi - Math.min(r, g, b);
  const sum = hi * 2 - d;
  const sat = d ? d / (1 - abs(sum - 1)) : 0;
  const hue = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const c = (1 - abs(2 * light - 1)) * (d < 0.03 ? sat : max(sat, least));
  const part = (n) => { const k = (n + hue * 2) % 12; return light - (c / 2) * max(-1, Math.min(k - 3, 9 - k, 1)); };
  return `#${[0, 8, 4].map((n) => Math.round(part(n) * 255).toString(16).padStart(2, '0')).join('')}`;
};
const CANDY = ['#ff5c6c', '#ffc93c', '#27cbe0', '#2fb573', '#ff8fc0', '#8b6cf0'];

// sky: top → bottom. ground/ground2: the floor. ribbon: behind the name. letters: the big title.
const ART = {
  space: { sky: ['#2a1b7a', '#7a3fd0', '#ff8fb5'], ground: '#ffd27a', ground2: '#f0aa4d', ribbon: '#ff5c6c', letters: ['#ffd23f', '#ffffff'] },
  lanterns: { sky: ['#43206f', '#c2436f', '#ffb35c'], ground: '#5a2a6e', ground2: '#3f1d57', ribbon: '#e8453c', letters: ['#ffe08a', '#ffffff'] },
  balloons: { sky: ['#39b6f0', '#93dcff', '#fff3c9'], ground: '#58c06b', ground2: '#3ba65a', ribbon: '#ff5c6c', letters: ['#ffffff', '#ffd23f'] },
  blossom: { sky: ['#ffb3cd', '#ffd3df', '#fff2e6'], ground: '#a6d98b', ground2: '#7fc27a', ribbon: '#e2557f', letters: ['#ffffff', '#ff7fa8'] },
  cake: { sky: ['#ff9fb2', '#ffc6b0', '#ffeabf'], ground: '#8ad7cf', ground2: '#5fc0ba', ribbon: '#17805f', letters: ['#ffffff', '#ffd23f'] },
  neon: { sky: ['#1a0b45', '#45108a', '#b3189b'], ground: '#220a55', ground2: '#17063d', ribbon: '#ff2f92', letters: ['#5cf2ff', '#ffffff'] },
  ocean: { sky: ['#43d3e6', '#1f9fd6', '#1b63b8'], ground: '#ffe0a0', ground2: '#f2c577', ribbon: '#ff7a59', letters: ['#ffffff', '#ffe066'] },
  fireworks: { sky: ['#151a5c', '#4a2a9c', '#e0559a'], ground: '#23205e', ground2: '#171548', ribbon: '#ff5c6c', letters: ['#ffd23f', '#ffffff'] },
  'pastel-clouds': { sky: ['#a9b8ff', '#e0c3ff', '#ffe0ef'], ground: '#ffffff', ground2: '#eaf0ff', ribbon: '#8b6cf0', letters: ['#ffffff', '#ffe066'] },
  'golden-aurora': { sky: ['#0d2b5c', '#146a80', '#5fd3a8'], ground: '#f2fbff', ground2: '#cfe6f2', ribbon: '#17805f', letters: ['#ffffff', '#ffe08a'] },
  'disco-sparkle': { sky: ['#4a1a9e', '#a32bc4', '#ff7ab8'], ground: '#3a1484', ground2: '#2a0d66', ribbon: '#ff8a2b', letters: ['#ffe066', '#ffffff'] },
  'tropical-sunset': { sky: ['#ff6f61', '#ff9f5a', '#ffe08a'], ground: '#ffe2a8', ground2: '#f3c987', ribbon: '#12a89d', letters: ['#ffffff', '#ffe066'] },
  'butterfly-garden': { sky: ['#8fe0c5', '#c9f2d0', '#fffbd9'], ground: '#5fbf74', ground2: '#3fa564', ribbon: '#8b6cf0', letters: ['#ffffff', '#ffc93c'] },
  'kawaii-hearts': { sky: ['#ff7fae', '#ffabc7', '#ffe0e8'], ground: '#ff94b8', ground2: '#f56a99', ribbon: '#d8345f', letters: ['#ffffff', '#ffe08a'] },
  'cyber-prism': { sky: ['#121a5e', '#3a3fd0', '#45c8f2'], ground: '#1a1d6b', ground2: '#111450', ribbon: '#7b4dff', letters: ['#8ff5ff', '#ffffff'] },
  'confetti-luxe': { sky: ['#1b1a24', '#322a2a', '#6b4c1f'], ground: '#211d22', ground2: '#151319', ribbon: '#b3872b', letters: ['#ffdf8c', '#ffffff'] },
  'retro-arcade': { sky: ['#5a8dff', '#8fb8ff', '#ffd0ea'], ground: '#5fc25a', ground2: '#a4642f', ribbon: '#ff5c6c', letters: ['#ffe14d', '#ffffff'] },
  'stadium-lights': { sky: ['#123a7a', '#2f7fd0', '#a8e0ff'], ground: '#3fae5a', ground2: '#35984e', ribbon: '#f0a11b', letters: ['#ffffff', '#ffd23f'] },
  'midnight-city': { sky: ['#1c1f6b', '#6a3fb0', '#ff9a7a'], ground: '#1d1c52', ground2: '#141340', ribbon: '#ff5c6c', letters: ['#ffe08a', '#ffffff'] },
  'speed-lines': { sky: ['#ff4b3a', '#ff8a2b', '#ffd23f'], ground: '#4a4f66', ground2: '#3a3e52', ribbon: '#1f3fb8', letters: ['#ffffff', '#ffe066'] },
  'emerald-crown': { sky: ['#0b5a45', '#17805f', '#5fc79a'], ground: '#b3872b', ground2: '#8f6a1e', ribbon: '#a3203f', letters: ['#ffdf8c', '#ffffff'] },
  'matrix-cyber': { sky: ['#ffe14d', '#ffc21f', '#ff9a1f'], ground: '#2b2f8f', ground2: '#20246f', ribbon: '#2b4bff', letters: ['#ffffff', '#5cf2ff'] },
};

/** The colours of one card: its own world, or the same world in the chosen colour mood. */
export function artFor(style) {
  const base = ART[style?.scene?.id] || ART.space;
  if (!style?.palette?.colors) return { ...base, pop: CANDY };
  const [deep, light] = style.palette.swatch;
  const main = vivid(deep, 0.42);
  return {
    sky: [vivid(deep, 0.3), vivid(deep, 0.5), mix(light, '#ffffff', 0.3)],
    ground: vivid(deep, 0.34),
    ground2: vivid(deep, 0.25),
    ribbon: main,
    letters: [mix(light, '#ffffff', 0.25), '#ffffff'],
    pop: [light, vivid(light, 0.58), '#ffffff', '#ffc93c', vivid(deep, 0.62)],
  };
}

/* ── Drawing tools ── */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const shape = (g, path, fill, lw = 6, line = INK) => {
  g.beginPath();
  path();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw) { g.lineWidth = lw; g.strokeStyle = line; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
};
const at = (g, x, y, s, rot, draw) => {
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.scale(s, s);
  draw();
  g.restore();
};
const oval = (g, x, y, rx, ry, fill, lw, rot = 0) => shape(g, () => g.ellipse(x, y, rx, ry, rot, 0, TAU), fill, lw);
const box = (g, x, y, w, h, r, fill, lw) => shape(g, () => g.roundRect(x, y, w, h, r), fill, lw);
const poly = (g, pts, fill, lw) => shape(g, () => { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }, fill, lw);
const starPts = (r, n = 5, k = 0.5) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i * PI) / n - PI / 2;
  const q = i % 2 ? r * k : r;
  return [cos(a) * q, sin(a) * q];
});

export const star = (g, x, y, r, fill, rot = 0, lw = 5) => at(g, x, y, 1, rot, () => poly(g, starPts(r), fill, lw));
const heart = (g, x, y, r, fill, rot = 0, lw = 6) => at(g, x, y, r / 50, rot, () => {
  shape(g, () => { g.moveTo(0, 42); g.bezierCurveTo(-70, -8, -42, -58, 0, -24); g.bezierCurveTo(42, -58, 70, -8, 0, 42); g.closePath(); }, fill, (lw * 50) / r);
  shape(g, () => g.arc(-22, -16, 11, PI * 0.95, PI * 1.5), null, 5, 'rgba(255,255,255,.85)');
});
const flower = (g, x, y, r, fill, rot = 0, mid = '#ffc93c', n = 5) => at(g, x, y, r / 50, rot, () => {
  const petals = () => { for (let i = 0; i < n; i += 1) { const a = (i * TAU) / n; g.moveTo(cos(a) * 28 + 24, sin(a) * 28); g.arc(cos(a) * 28, sin(a) * 28, 24, 0, TAU); } };
  shape(g, petals, null, 11);
  shape(g, petals, fill, 0);
  oval(g, 0, 0, 14, 14, mid, 5);
});
const cloud = (g, x, y, s, fill = '#ffffff', lw = 6) => at(g, x, y, s, 0, () => {
  shape(g, () => { g.moveTo(-78, 26); g.bezierCurveTo(-112, 22, -104, -26, -66, -22); g.bezierCurveTo(-58, -62, -6, -64, 4, -36); g.bezierCurveTo(30, -58, 72, -34, 64, -8); g.bezierCurveTo(100, -8, 98, 28, 72, 26); g.closePath(); }, fill, lw / s);
});
const balloon = (g, x, y, s, fill, sway = 0) => at(g, x, y, s, sway * 0.12, () => {
  shape(g, () => { g.moveTo(0, 66); g.bezierCurveTo(-14, 110, 16, 140, sway * 10, 190); }, null, 4);
  poly(g, [[-9, 74], [9, 74], [0, 58]], fill, 5);
  shape(g, () => { g.moveTo(0, 62); g.bezierCurveTo(-62, 34, -58, -58, 0, -58); g.bezierCurveTo(58, -58, 62, 34, 0, 62); g.closePath(); }, fill, 6);
  shape(g, () => g.arc(-12, -14, 28, PI * 1.02, PI * 1.42), null, 8, 'rgba(255,255,255,.8)');
});
const gift = (g, x, y, s, fill, tie) => at(g, x, y, s, 0, () => {
  box(g, -52, -44, 104, 88, 8, fill, 6);
  g.fillStyle = tie; g.fillRect(-11, -42, 22, 84);
  box(g, -62, -62, 124, 30, 8, mix(fill, '#ffffff', 0.25), 6);
  g.fillStyle = tie; g.fillRect(-11, -59, 22, 24);
  [-1, 1].forEach((k) => shape(g, () => { g.moveTo(0, -64); g.bezierCurveTo(k * 46, -112, k * 70, -66, 0, -64); }, tie, 6));
});
export const cake = (g, x, y, s, c, t = 0) => at(g, x, y, s, 0, () => {
  oval(g, 0, 112, 158, 22, '#ffffff', 6);
  box(g, -122, 14, 244, 96, 20, c.pop[4] || '#ff8fc0', 6);
  shape(g, () => { g.moveTo(-122, 34); g.lineTo(-122, 50); for (let i = 0; i < 6; i += 1) g.arc(-102 + i * 41, 50, 20.4, PI, 0, true); g.lineTo(122, 34); g.bezierCurveTo(122, 10, 100, 12, 92, 12); g.lineTo(-92, 12); g.bezierCurveTo(-116, 12, -122, 18, -122, 34); }, '#fff6e2', 6);
  box(g, -78, -62, 156, 76, 18, c.pop[1] || '#ffc93c', 6);
  shape(g, () => { g.moveTo(-78, -46); g.lineTo(-78, -32); for (let i = 0; i < 4; i += 1) g.arc(-58.5 + i * 39, -32, 19.5, PI, 0, true); g.lineTo(78, -46); g.bezierCurveTo(78, -62, 66, -62, 58, -62); g.lineTo(-58, -62); g.bezierCurveTo(-70, -62, -78, -60, -78, -46); }, '#ffffff', 6);
  [-42, 0, 42].forEach((dx, i) => {
    box(g, dx - 8, -112, 16, 52, 5, c.pop[(i + 2) % c.pop.length], 5);
    const f = 1 + sin(t * 9 + i * 2) * 0.12;
    at(g, dx, -120, f, sin(t * 5 + i) * 0.1, () => shape(g, () => { g.moveTo(0, 6); g.bezierCurveTo(-20, -8, -4, -26, 0, -40); g.bezierCurveTo(6, -24, 20, -8, 0, 6); }, '#ffb52e', 5));
  });
  [-88, -30, 30, 88].forEach((dx, i) => oval(g, dx, 88, 8, 8, c.pop[i % c.pop.length], 4));
});
const rocket = (g, x, y, s, fill, t = 0) => at(g, x, y, s, 0.32, () => {
  shape(g, () => { const f = 124 + sin(t * 14) * 12; g.moveTo(-20, 74); g.quadraticCurveTo(-24, 104, 0, f); g.quadraticCurveTo(24, 104, 20, 74); }, '#ffb52e', 6);
  poly(g, [[-40, 26], [-74, 84], [-32, 72]], fill, 6);
  poly(g, [[40, 26], [74, 84], [32, 72]], fill, 6);
  shape(g, () => { g.moveTo(0, -122); g.bezierCurveTo(62, -72, 50, 30, 32, 76); g.lineTo(-32, 76); g.bezierCurveTo(-50, 30, -62, -72, 0, -122); }, '#ffffff', 6);
  shape(g, () => { g.moveTo(0, -122); g.bezierCurveTo(24, -102, 36, -80, 41, -58); g.lineTo(-41, -58); g.bezierCurveTo(-36, -80, -24, -102, 0, -122); }, fill, 6);
  oval(g, 0, -14, 23, 23, '#27cbe0', 6);
});
const lantern = (g, x, y, s, fill, sway = 0) => at(g, x, y, s, sway * 0.1, () => {
  const h = g.createRadialGradient(0, 0, 20, 0, 0, 130);
  h.addColorStop(0, 'rgba(255,214,110,.55)'); h.addColorStop(1, 'rgba(255,214,110,0)');
  g.fillStyle = h; g.fillRect(-130, -130, 260, 260);
  shape(g, () => { g.moveTo(-44, -58); g.bezierCurveTo(-64, 0, -50, 40, -36, 58); g.lineTo(36, 58); g.bezierCurveTo(50, 40, 64, 0, 44, -58); g.bezierCurveTo(20, -72, -20, -72, -44, -58); }, fill, 6);
  shape(g, () => { g.moveTo(-14, -62); g.quadraticCurveTo(-24, 0, -12, 56); g.moveTo(14, -62); g.quadraticCurveTo(24, 0, 12, 56); }, null, 4, 'rgba(120,40,10,.45)');
  oval(g, 0, 58, 36, 9, '#ffe9a6', 5);
});
export const partyHat = (g, x, y, s, rot, a, b) => at(g, x, y, s, rot, () => {
  const cone = () => { g.moveTo(-50, 0); g.lineTo(0, -128); g.lineTo(50, 0); g.quadraticCurveTo(0, 22, -50, 0); g.closePath(); };
  shape(g, cone, a, 0);
  g.save(); g.beginPath(); cone(); g.clip();
  [-20, -62, -104].forEach((q) => shape(g, () => { g.moveTo(-70, q + 22); g.lineTo(70, q - 22); }, null, 15, b));
  g.restore();
  shape(g, cone, null, 7);
  oval(g, 0, -132, 19, 19, '#ffffff', 6);
});
const trophy = (g, x, y, s) => at(g, x, y, s, 0, () => {
  [-1, 1].forEach((k) => shape(g, () => g.ellipse(k * 62, -46, 30, 34, 0, 0, TAU), null, 22));
  [-1, 1].forEach((k) => shape(g, () => g.ellipse(k * 62, -46, 30, 34, 0, 0, TAU), null, 10, '#f0a11b'));
  box(g, -16, 26, 32, 50, 4, '#f0a11b', 6);
  shape(g, () => { g.moveTo(-68, -96); g.lineTo(68, -96); g.bezierCurveTo(66, -10, 40, 34, 0, 34); g.bezierCurveTo(-40, 34, -66, -10, -68, -96); }, '#ffcf3f', 6);
  box(g, -56, 74, 112, 32, 8, '#8a4b2a', 6);
  star(g, 0, -38, 26, '#ffffff');
});
const crown = (g, x, y, s) => at(g, x, y, s, 0, () => {
  poly(g, [[-104, 52], [-118, -52], [-58, -8], [0, -84], [58, -8], [118, -52], [104, 52]], '#ffcf3f', 7);
  box(g, -108, 44, 216, 34, 10, '#f0a11b', 7);
  [[-118, -58, '#ff5c6c'], [0, -92, '#27cbe0'], [118, -58, '#ff5c6c']].forEach(([a, b, f]) => oval(g, a, b, 15, 15, f, 6));
  [-60, 0, 60].forEach((a, i) => oval(g, a, 61, 10, 10, ['#27cbe0', '#ff5c6c', '#27cbe0'][i], 4));
});
const car = (g, x, y, s, fill, t = 0) => at(g, x, y + sin(t * 20) * 1.5, s, 0, () => {
  shape(g, () => { g.moveTo(-160, 34); g.bezierCurveTo(-172, -14, -120, -26, -76, -30); g.bezierCurveTo(-44, -84, 48, -84, 76, -30); g.bezierCurveTo(130, -24, 170, -8, 162, 34); g.closePath(); }, fill, 7);
  shape(g, () => { g.moveTo(-50, -32); g.bezierCurveTo(-30, -66, -8, -66, 0, -66); g.lineTo(0, -32); g.closePath(); g.moveTo(14, -32); g.lineTo(14, -66); g.bezierCurveTo(38, -64, 48, -50, 58, -32); g.closePath(); }, '#d8f5ff', 5);
  poly(g, [[-168, -30], [-138, -30], [-128, -4], [-160, -4]], '#ffffff', 5);
  [-92, 96].forEach((a) => { oval(g, a, 36, 34, 34, '#2a2d40', 6); at(g, a, 36, 1, t * 8, () => { oval(g, 0, 0, 15, 15, '#ffffff', 4); g.fillStyle = INK; g.fillRect(-2, -13, 4, 26); }); });
});
const gem = (g, x, y, s, fill, rot = 0) => at(g, x, y, s, rot, () => {
  poly(g, [[-34, -46], [34, -46], [62, -8], [0, 66], [-62, -8]], fill, 6);
  shape(g, () => { g.moveTo(-62, -8); g.lineTo(62, -8); g.moveTo(-34, -46); g.lineTo(-20, -8); g.lineTo(0, 66); g.lineTo(20, -8); g.lineTo(34, -46); }, null, 4);
  poly(g, [[-30, -42], [-8, -42], [-22, -12], [-52, -12]], 'rgba(255,255,255,.55)', 0);
});
const bolt = (g, x, y, s, fill, rot = 0) => at(g, x, y, s, rot, () => poly(g, [[14, -90], [-46, 12], [-6, 12], [-20, 90], [48, -24], [6, -24]], fill, 7));
const fish = (g, x, y, s, fill, flip = 1, t = 0) => { g.save(); g.translate(x, y); g.scale(s * flip, s); g.rotate(sin(t * 2) * 0.06);
  poly(g, [[-48, 0], [-92, -32 + sin(t * 6) * 6], [-92, 32 + sin(t * 6) * 6]], mix(fill, '#ffffff', 0.3), 6);
  oval(g, 0, 0, 62, 42, fill, 6);
  shape(g, () => { g.moveTo(-6, -38); g.quadraticCurveTo(12, 0, -6, 38); }, null, 8, 'rgba(255,255,255,.8)');
  oval(g, 32, -10, 8, 9, INK, 0); oval(g, 35, -13, 3, 3, '#fff', 0);
  shape(g, () => g.arc(40, 8, 10, 0.3, PI * 0.8), null, 4); g.restore(); };
const butterfly = (g, x, y, s, fill, t, rot = 0) => at(g, x, y, s, rot, () => {
  const w = 0.62 + abs(sin(t * 5 + x)) * 0.38;
  [-1, 1].forEach((k) => { g.save(); g.scale(k * w, 1); oval(g, 34, -22, 34, 28, fill, 6, -0.5); oval(g, 26, 22, 24, 21, mix(fill, '#ffffff', 0.4), 6, 0.5); oval(g, 38, -24, 11, 9, '#ffffff', 0); g.restore(); });
  oval(g, 0, 0, 7, 34, INK, 0);
});
const palm = (g, x, y, s, flip = 1, t = 0) => { g.save(); g.translate(x, y); g.scale(s * flip, s);
  shape(g, () => { g.moveTo(-16, 0); g.quadraticCurveTo(-6, -170, 62, -300); g.lineTo(84, -290); g.quadraticCurveTo(26, -160, 22, 0); g.closePath(); }, '#a4642f', 7);
  for (let i = 0; i < 6; i += 1) at(g, 74, -298, 1, -2.9 + i * 0.68 + sin(t * 1.2 + i) * 0.04, () => shape(g, () => { g.moveTo(0, 0); g.quadraticCurveTo(80, -52, 168, 22); g.quadraticCurveTo(80, 6, 0, 0); }, i % 2 ? '#2fb573' : '#17805f', 6));
  oval(g, 66, -276, 15, 15, '#8a4b2a', 5); oval(g, 92, -272, 15, 15, '#8a4b2a', 5); g.restore(); };
const tree = (g, x, y, s, fill) => at(g, x, y, s, 0, () => { box(g, -9, -30, 18, 40, 3, '#a4642f', 5); oval(g, 0, -62, 42, 46, fill, 6); oval(g, -14, -76, 9, 9, 'rgba(255,255,255,.4)', 0); });
const pine = (g, x, y, s, fill) => at(g, x, y, s, 0, () => { box(g, -8, -14, 16, 26, 2, '#8a5a34', 5); [0, 1, 2].forEach((i) => poly(g, [[-46 + i * 9, -14 - i * 38], [46 - i * 9, -14 - i * 38], [0, -86 - i * 38]], fill, 6)); });
const coin = (g, x, y, s, t) => at(g, x, y, s, 0, () => { const w = max(0.25, abs(cos(t * 2.4 + x))); g.scale(w, 1); oval(g, 0, 0, 34, 34, '#ffcf3f', 6); box(g, -7, -18, 14, 36, 4, '#f0a11b', 4); });
const spark = (g, x, y, r, fill) => at(g, x, y, 1, 0, () => poly(g, starPts(r, 4, 0.28), fill, 0));

/* ── Shared scenery ── */
const sky = (g, W, H, c) => { const s = g.createLinearGradient(0, 0, 0, H); [0, 0.52, 1].forEach((p, i) => s.addColorStop(p, c.sky[i])); g.fillStyle = s; g.fillRect(0, 0, W, H); };
function rays(g, t, W, H, a = 0.16, y = 0.47, n = 14) {
  g.save(); g.translate(W / 2, H * y); g.rotate(t * 0.05); g.fillStyle = `rgba(255,255,255,${a})`;
  for (let i = 0; i < n; i += 1) { const q = (i * TAU) / n; g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(q) * 1100, sin(q) * 1100); g.lineTo(cos(q + PI / n) * 1100, sin(q + PI / n) * 1100); g.fill(); }
  g.restore();
}
const hill = (g, W, H, y, bump, fill, phase = 0) => shape(g, () => { g.moveTo(-20, H + 20); g.lineTo(-20, y); g.bezierCurveTo(W * 0.25, y - bump + phase, W * 0.42, y + bump * 0.5, W * 0.62, y - bump * 0.25); g.bezierCurveTo(W * 0.8, y - bump, W * 0.92, y - bump * 0.4, W + 20, y); g.lineTo(W + 20, H + 20); g.closePath(); }, fill, 6);
function confetti(g, t, W, H, r, colors, n = 44, speed = 46) {
  for (let i = 0; i < n; i += 1) {
    const x0 = r() * W, y0 = r() * H, v = speed * (0.6 + r() * 0.8), k = r(), s = 8 + r() * 9, f = colors[floor(r() * colors.length)];
    const y = ((y0 + t * v) % (H + 60)) - 30;
    at(g, x0 + sin(t * 1.4 + k * 9) * 20, y, 1, t * (1 + k * 2) + k * 6, () => {
      g.fillStyle = f; g.strokeStyle = 'rgba(22,32,63,.55)'; g.lineWidth = 2.5;
      g.beginPath(); if (k < 0.34) g.arc(0, 0, s * 0.55, 0, TAU); else if (k < 0.7) g.roundRect(-s / 2, -s * 0.8, s, s * 1.6, 3); else starPts(s * 0.95).forEach(([a, b], j) => (j ? g.lineTo(a, b) : g.moveTo(a, b)));
      g.closePath(); g.fill(); g.stroke();
    });
  }
}
function twinkles(g, t, W, H, r, n = 40, f = '#ffffff') {
  for (let i = 0; i < n; i += 1) { const x = r() * W, y = r() * H, k = r(); g.globalAlpha = 0.45 + 0.55 * abs(sin(t * 1.5 + k * 9)); spark(g, x, y, 5 + k * 11, f); }
  g.globalAlpha = 1;
}
function bunting(g, W, y, c, t, dip = 46) {
  const at2 = (k) => y + sin(k * PI) * dip;
  shape(g, () => { g.moveTo(-10, y); for (let i = 1; i <= 20; i += 1) g.lineTo((W * i) / 20 + (i === 20 ? 10 : 0), at2(i / 20)); }, null, 5);
  for (let i = 0; i < 9; i += 1) { const k = (i + 0.5) / 9; at(g, W * k, at2(k), 1, cos(k * PI) * 0.16 + sin(t * 2 + i) * 0.06, () => poly(g, [[-29, 0], [29, 0], [0, 52]], c.pop[i % c.pop.length], 5)); }
}
const clouds = (g, t, W, list) => list.forEach(([x, y, s, f]) => cloud(g, x * W + sin(t * 0.35 + x * 9) * 14, y, s, f));
function firework(g, x, y, R, f, t, delay) {
  const p = ((t + delay) % 3.4) / 3.4, k = 1 - (1 - Math.min(1, p * 1.5)) ** 3, a = p < 0.55 ? 1 : max(0, 1 - (p - 0.55) / 0.45);
  g.save(); g.translate(x, y); g.globalAlpha = a; g.lineCap = 'round';
  for (let i = 0; i < 14; i += 1) { const q = (i * TAU) / 14, R1 = R * k * (i % 2 ? 0.72 : 1); g.strokeStyle = i % 2 ? '#ffffff' : f; g.lineWidth = 7; g.beginPath(); g.moveTo(cos(q) * R1 * 0.45, sin(q) * R1 * 0.45); g.lineTo(cos(q) * R1, sin(q) * R1); g.stroke(); g.fillStyle = f; g.beginPath(); g.arc(cos(q) * R1 * 1.14, sin(q) * R1 * 1.14, 6, 0, TAU); g.fill(); }
  g.restore();
}
function pip(g, x, y, w, t) {
  if (!pipImage) return;
  const h = (w * pipImage.height) / pipImage.width, hop = abs(sin(t * 3.1)), q = 1 + (1 - hop) * 0.035;
  g.save(); g.translate(x, y - hop * 16); g.rotate(sin(t * 3.1) * 0.035); g.scale(q, 2 - q); g.drawImage(pipImage, -w / 2, -h, w, h); g.restore();
}
const beams = (g, W, H, t, list) => list.forEach(([x, f, o]) => { const a = 0.32 * sin(t * 0.9 + o); g.save(); g.translate(x * W, -20); g.rotate(a); const b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, f); b.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = b; g.globalAlpha = 0.34; g.beginPath(); g.moveTo(-14, 0); g.lineTo(14, 0); g.lineTo(150, H); g.lineTo(-150, H); g.fill(); g.restore(); });
const gridFloor = (g, W, H, y, f, t) => { g.save(); g.beginPath(); g.rect(0, y, W, H - y); g.clip(); g.strokeStyle = f; g.lineWidth = 3; g.beginPath(); for (let i = -9; i <= 9; i += 1) { g.moveTo(W / 2 + i * 34, y); g.lineTo(W / 2 + i * 190, H); } for (let i = 0; i < 7; i += 1) { const k = ((i + (t * 0.6) % 1) / 7) ** 2; g.moveTo(0, y + k * (H - y)); g.lineTo(W, y + k * (H - y)); } g.stroke(); g.restore(); };

/* ── The 22 worlds. Pictures live at the top corners, the sides and the ground. ── */
const WORLDS = {
  space(g, t, W, H, c, r) {
    twinkles(g, t, W, H * 0.85, r, 46); rays(g, t, W, H, 0.09);
    at(g, 92, 560, 1, -0.3, () => { shape(g, () => g.ellipse(0, 0, 118, 30, 0, 0, TAU), null, 26); shape(g, () => g.ellipse(0, 0, 118, 30, 0, 0, TAU), null, 14, '#ffd23f'); oval(g, 0, 0, 64, 64, '#ff7a59', 6); shape(g, () => g.ellipse(0, 0, 118, 30, 0, 0.1, PI - 0.1), null, 26); shape(g, () => g.ellipse(0, 0, 118, 30, 0, 0.06, PI - 0.06), null, 14, '#ffd23f'); });
    oval(g, W - 62, 690, 48, 48, '#27cbe0', 6); oval(g, W - 78, 676, 11, 8, '#8ff0fa', 0); oval(g, W - 48, 704, 14, 10, '#1aa5c0', 0);
    hill(g, W, H, H - 150, 46, c.ground); [[120, 60, 34], [330, 40, 22], [560, 70, 40]].forEach(([x, b, q]) => oval(g, x, H - b, q, q * 0.36, c.ground2, 5));
    rocket(g, W - 104, H - 104, 0.68, c.ribbon, t); star(g, 84, H - 96, 34, '#ffd23f', sin(t) * 0.2);
  },
  lanterns(g, t, W, H, c, r) {
    twinkles(g, t, W, H * 0.5, r, 22, '#ffe9a6');
    hill(g, W, H, H - 210, 80, mix(c.ground, c.sky[1], 0.35), 20); hill(g, W, H, H - 120, 50, c.ground);
    [[84, 470, 0.95], [W - 76, 590, 1.05], [70, 760, 0.7], [W - 60, 800, 0.62], [60, 150, 0.5], [W - 58, 120, 0.56], [130, 1130, 0.8], [W - 130, 1150, 0.95]].forEach(([x, y, s], i) => lantern(g, x, y - ((t * 5) % 40) + sin(t + i) * 10, s, ['#ff8a2b', '#ffb52e', '#ff5c4a'][i % 3], sin(t + i)));
  },
  balloons(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.24); clouds(g, t, W, [[0.12, 330, 0.9], [0.9, 250, 0.8], [0.06, 900, 0.8], [0.95, 860, 0.9]]);
    hill(g, W, H, H - 170, 60, c.ground2, 10); hill(g, W, H, H - 110, 40, c.ground); tree(g, 40, H - 128, 1, '#2fb573'); tree(g, 112, H - 112, 0.76, '#58d08a');
    bunting(g, W, 8, c, t, 30);
    [[80, 560, 1.08, 0], [128, 690, 0.8, 1], [44, 740, 0.72, 2], [W - 72, 590, 1.08, 3], [W - 130, 700, 0.76, 4], [W - 46, 760, 0.7, 5]].forEach(([x, y, s, i]) => balloon(g, x, y + sin(t * 1.3 + i) * 12, s, c.pop[i % c.pop.length], sin(t + i)));
    gift(g, 214, H - 72, 0.72, c.pop[2], '#ffffff'); pip(g, W - 118, H - 26, 196, t); confetti(g, t, W, H, r, c.pop, 22, 34);
  },
  blossom(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.3);
    hill(g, W, H, H - 160, 60, c.ground2, 14); hill(g, W, H, H - 100, 34, c.ground);
    [[-1, 0], [1, W]].forEach(([k, x0]) => { shape(g, () => { g.moveTo(x0, 44); g.quadraticCurveTo(x0 - k * 90, 60, x0 - k * 168, 26); g.moveTo(x0, 190); g.quadraticCurveTo(x0 - k * 50, 230, x0 - k * 66, 330); }, null, 18); shape(g, () => { g.moveTo(x0, 44); g.quadraticCurveTo(x0 - k * 90, 60, x0 - k * 168, 26); g.moveTo(x0, 190); g.quadraticCurveTo(x0 - k * 50, 230, x0 - k * 66, 330); }, null, 8, '#8a5a44'); [[168, 28, 34], [104, 54, 42], [40, 30, 36], [66, 330, 38], [44, 244, 32]].forEach(([dx, y, q], i) => flower(g, x0 - k * dx, y, q, i % 2 ? '#ffffff' : '#ff8fb5', i + sin(t + i) * 0.08)); });
    [[46, 640, 44], [W - 48, 610, 50], [40, 1180, 58], [128, 1226, 44], [W - 44, 1170, 62], [W - 142, 1222, 46]].forEach(([x, y, q], i) => flower(g, x, y, q, ['#ff8fb5', '#ffffff', '#ff6f9c'][i % 3], sin(t * 0.8 + i) * 0.14));
    for (let i = 0; i < 26; i += 1) { const x = r() * W, y = (r() * H + t * 38) % H, k = r(); at(g, x + sin(t + k * 9) * 26, y, 1, t + k * 6, () => oval(g, 0, 0, 12, 7, k < 0.5 ? '#ff9cbd' : '#ffffff', 2.5)); }
  },
  cake(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.3); bunting(g, W, 6, c, t, 34); confetti(g, t, W, H, r, c.pop, 40);
    hill(g, W, H, H - 128, 20, c.ground); for (let i = 0; i < 9; i += 1) oval(g, 40 + i * 82, H - 58 + (i % 2) * 26, 17, 17, i % 2 ? '#ffffff' : c.ground2, 0);
    balloon(g, 66, 600 + sin(t) * 12, 1, c.pop[0], sin(t)); balloon(g, W - 64, 640 + sin(t + 2) * 12, 1.06, c.pop[2], sin(t + 1));
    cake(g, 176, H - 124, 0.86, c, t); pip(g, W - 126, H - 30, 208, t);
  },
  neon(g, t, W, H, c, r) {
    beams(g, W, H, t, [[0.15, '#5cf2ff', 0], [0.5, '#ff2f92', 2], [0.85, '#ffe14d', 4]]); twinkles(g, t, W, H * 0.8, r, 30);
    [[72, 560, 62, '#5cf2ff'], [W - 66, 640, 74, '#ffe14d'], [60, 230, 34, '#ff7ad1'], [W - 58, 210, 40, '#7dff9e']].forEach(([x, y, q, f], i) => { g.save(); g.shadowColor = f; g.shadowBlur = 26; shape(g, () => g.arc(x, y, q * (1 + sin(t * 3 + i) * 0.05), 0, TAU), null, 11, f); shape(g, () => g.arc(x, y, q * 0.6, 0, TAU), null, 5, '#ffffff'); g.restore(); });
    g.fillStyle = c.ground2; g.fillRect(0, H - 40, W, 40);
    for (let i = 0; i < 18; i += 1) { const h = 46 + abs(sin(t * 4 + i * 1.7)) * 128; box(g, 6 + i * 39.6, H - 30 - h, 30, h + 40, 8, c.pop[i % c.pop.length], 5); }
  },
  ocean(g, t, W, H, c, r) {
    beams(g, W, H, t * 0.5, [[0.2, '#ffffff', 0], [0.6, '#ffffff', 2], [0.95, '#ffffff', 4]]);
    for (let i = 0; i < 26; i += 1) { const x = r() * W, k = r(), y = H - ((r() * H + t * (40 + k * 50)) % H); g.fillStyle = 'rgba(255,255,255,.28)'; shape(g, () => g.arc(x + sin(t * 2 + k * 8) * 8, y, 6 + k * 16, 0, TAU), 'rgba(255,255,255,.25)', 3, '#ffffff'); }
    hill(g, W, H, H - 110, 36, c.ground);
    [[40, 1], [92, 0.7], [W - 44, 1.05], [W - 100, 0.72]].forEach(([x, s], i) => shape(g, () => { for (let j = 0; j <= 8; j += 1) { const y = H - 80 - j * 30 * s, dx = sin(t * 1.5 + j * 0.7 + i) * (5 + j * 1.6); if (j) g.lineTo(x + dx + (j % 2 ? 13 : -13), y); else g.moveTo(x, y); } }, null, 20 * s, i % 2 ? '#2fb573' : '#17a07a'));
    fish(g, 78 + sin(t * 0.7) * 16, 560, 0.86, '#ff8a2b', 1, t); fish(g, W - 74 + sin(t * 0.6 + 2) * 14, 690, 0.8, '#ffd23f', -1, t + 1); fish(g, W - 92, 230, 0.5, '#ff8fc0', -1, t + 2);
    star(g, 200, H - 58, 42, '#ff7a59', 0.2 + sin(t) * 0.04); at(g, W - 210, H - 62, 0.72, 0, () => { shape(g, () => { g.moveTo(0, 46); g.bezierCurveTo(-94, 30, -76, -62, 0, -62); g.bezierCurveTo(76, -62, 94, 30, 0, 46); }, '#ff9cbd', 7); shape(g, () => { [-44, -16, 16, 44].forEach((x) => { g.moveTo(0, 42); g.lineTo(x, -42); }); }, null, 5); });
  },
  fireworks(g, t, W, H, c, r) {
    twinkles(g, t, W, H * 0.7, r, 30);
    [[98, 540, 130, 0], [W - 92, 620, 140, 1.1], [120, 150, 100, 2], [W - 110, 180, 110, 2.7], [W / 2, 700, 170, 0.6]].forEach(([x, y, R, d], i) => firework(g, x, y, R, c.pop[i % c.pop.length], t, d + 0.5));
    hill(g, W, H, H - 130, 50, c.ground2, 10);
    for (let i = 0; i < 11; i += 1) { const x = 30 + i * 66, h = 70 + ((i * 37) % 60); box(g, x - 28, H - 40 - h, 56, h + 60, 4, i % 2 ? c.ground : mix(c.ground, '#ffffff', 0.12), 5); g.fillStyle = '#ffd98a'; for (let j = 0; j < 4; j += 1) if ((i * 3 + j) % 4) g.fillRect(x - 15 + (j % 2) * 18, H - 22 - h + floor(j / 2) * 28, 11, 14); }
  },
  'pastel-clouds'(g, t, W, H, c, r) {
    twinkles(g, t, W, H, r, 30);
    ['#ff8fa8', '#ffc27a', '#fff09a', '#9be8b5', '#8fc8ff', '#c3a6ff'].forEach((f, i) => shape(g, () => g.arc(W / 2, 830, 470 - i * 30, PI, TAU), null, 31, f));
    clouds(g, t, W, [[0.1, 190, 0.8], [0.93, 240, 0.9], [0.05, 850, 1.3], [0.97, 850, 1.35]]);
    [[60, 1150, 1.7], [330, 1190, 1.8], [640, 1140, 1.8], [190, 1250, 2], [520, 1255, 2.1]].forEach(([x, y, s], i) => cloud(g, x + sin(t * 0.5 + i) * 8, y, s, i > 2 ? c.ground : c.ground2));
    star(g, 88, 1090, 30, '#ffd23f', sin(t) * 0.2); star(g, W - 90, 1080, 26, '#ff8fc0', -sin(t) * 0.2);
  },
  'golden-aurora'(g, t, W, H, c, r) {
    twinkles(g, t, W, H * 0.6, r, 44);
    [['#7dffb0', 330], ['#5cf2ff', 470], ['#c79bff', 610]].forEach(([f, y], i) => { const b = g.createLinearGradient(0, y - 130, 0, y + 90); b.addColorStop(0, `${f}00`); b.addColorStop(0.75, `${f}99`); b.addColorStop(1, `${f}00`); g.fillStyle = b; g.beginPath(); for (let x = 0; x <= W; x += 24) { const q = y + sin(x * 0.009 + t * 0.6 + i * 2) * 46; if (x) g.lineTo(x, q - 130); else g.moveTo(x, q - 130); } for (let x = W; x >= 0; x -= 24) g.lineTo(x, y + 90 + sin(x * 0.009 + t * 0.6 + i * 2) * 46); g.fill(); });
    poly(g, [[-60, H], [130, 900], [330, H]], '#6f8fc4', 6); poly(g, [[86, 988], [130, 900], [180, 992], [150, 976], [128, 1004], [108, 978]], '#ffffff', 5); poly(g, [[380, H], [600, 860], [820, H]], '#5a78b0', 6); poly(g, [[548, 958], [600, 860], [660, 966], [626, 946], [600, 984], [574, 946]], '#ffffff', 5);
    hill(g, W, H, H - 120, 40, c.ground); [[50, 1, '#17805f'], [126, 0.72, '#2fa57a'], [W - 52, 1.05, '#17805f'], [W - 132, 0.76, '#2fa57a']].forEach(([x, s, f]) => pine(g, x, H - 84, s, f));
  },
  'disco-sparkle'(g, t, W, H, c, r) {
    beams(g, W, H, t, [[0.5, '#ffe14d', 0], [0.5, '#5cf2ff', 1.6], [0.5, '#ff7ad1', 3.2], [0.5, '#7dff9e', 4.8]]); twinkles(g, t, W, H * 0.85, r, 44);
    const y = H - 170; g.save(); g.beginPath(); g.rect(0, y, W, 200); g.clip(); for (let j = 0; j < 4; j += 1) for (let i = -6; i < 6; i += 1) { const a = y + ((j / 4) ** 1.4) * 180, b = y + (((j + 1) / 4) ** 1.4) * 180, k1 = 70 + j * 16, k2 = 70 + (j + 1) * 16; poly(g, [[W / 2 + i * k1, a], [W / 2 + (i + 1) * k1, a], [W / 2 + (i + 1) * k2, b], [W / 2 + i * k2, b]], c.pop[(i + 6 + j * 2 + floor(t * 2)) % c.pop.length], 4); } g.restore();
    [[74, 560, 58], [W - 70, 640, 66]].forEach(([x, by, q], n) => { shape(g, () => { g.moveTo(x, -10); g.lineTo(x, by - q); }, null, 5); oval(g, x, by, q, q, '#d9e4ff', 6); g.save(); g.beginPath(); g.arc(x, by, q - 3, 0, TAU); g.clip(); for (let i = -3; i < 4; i += 1) for (let j = -3; j < 4; j += 1) { g.fillStyle = c.pop[abs(i * 3 + j * 5 + floor(t * 3) + n) % c.pop.length]; g.globalAlpha = abs(sin(i * 2 + j * 3 + t * 2)) * 0.8; g.fillRect(x + i * 19 - 8, by + j * 19 - 8, 16, 16); } g.restore(); shape(g, () => g.arc(x, by, q, 0, TAU), null, 6); spark(g, x - q * 0.4, by - q * 0.45, 24, '#ffffff'); });
  },
  'tropical-sunset'(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.2, 0.72); oval(g, W / 2, 940, 200, 200, '#fff0a8', 6); clouds(g, t, W, [[0.12, 240, 0.7], [0.9, 210, 0.8]]);
    g.fillStyle = '#1fa7c4'; g.fillRect(0, 1010, W, 270); shape(g, () => { g.moveTo(-10, 1010); g.lineTo(W + 10, 1010); }, null, 6); for (let i = 0; i < 9; i += 1) { const x = r() * W, y = 1030 + r() * 70; shape(g, () => { g.moveTo(x + sin(t + i) * 14, y); g.lineTo(x + 50 + sin(t + i) * 14, y); }, null, 7, 'rgba(255,255,255,.75)'); }
    hill(g, W, H, H - 130, 30, c.ground); palm(g, -34, H - 50, 2.0, 0.62, t); palm(g, W + 34, H - 40, 2.16, -0.62, t + 1);
    at(g, W - 178, H - 74, 1, 0.24, () => { oval(g, 0, 0, 22, 82, c.ribbon, 6); g.fillStyle = '#ffffff'; g.fillRect(-3, -72, 6, 144); }); star(g, 186, H - 52, 32, '#ff7a59', 0.3);
  },
  'butterfly-garden'(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.28); oval(g, W - 60, 70, 74, 74, '#ffd23f', 6); clouds(g, t, W, [[0.1, 160, 0.8], [0.04, 820, 0.7], [0.97, 800, 0.8]]);
    hill(g, W, H, H - 170, 60, c.ground2, 16); hill(g, W, H, H - 100, 34, c.ground);
    [[56, 150, 58], [150, 90, 42], [W - 54, 160, 62], [W - 156, 92, 46], [W / 2, 62, 36]].forEach(([x, h, q], i) => { shape(g, () => { g.moveTo(x, H); g.lineTo(x, H - h); }, null, 13); shape(g, () => { g.moveTo(x, H); g.lineTo(x, H - h); }, null, 6, '#2fb573'); flower(g, x, H - h - 20, q, c.pop[i % c.pop.length], sin(t + i) * 0.1, '#fff6e2', 7); });
    [[74, 560, 1.05], [W - 72, 640, 1.15], [60, 330, 0.66], [W - 66, 380, 0.6], [110, 1010, 0.7]].forEach(([x, y, s], i) => butterfly(g, x + sin(t + i * 2) * 14, y + cos(t * 1.3 + i) * 14, s, c.pop[(i + 1) % c.pop.length], t, sin(t + i) * 0.3));
  },
  'kawaii-hearts'(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.24);
    for (let i = 0; i < 24; i += 1) { const x = r() * W, k = r(), y = H - ((r() * H + t * 36) % H); g.globalAlpha = 0.85; heart(g, x, y, 12 + k * 14, k < 0.5 ? '#ffffff' : c.pop[floor(k * 5)], sin(t + k * 9) * 0.3, 3); } g.globalAlpha = 1;
    hill(g, W, H, H - 150, 54, c.ground2, 14); hill(g, W, H, H - 96, 30, c.ground);
    [[76, 570, 66, 0], [W - 72, 650, 74, 1], [W - 44, 200, 40, 2], [48, 230, 44, 3]].forEach(([x, y, q, i]) => { const yy = y + sin(t * 1.2 + i) * 12; shape(g, () => { g.moveTo(x, yy + q * 0.8); g.bezierCurveTo(x - 14, yy + q * 1.5, x + 14, yy + q * 1.9, x, yy + q * 2.5); }, null, 4); heart(g, x, yy, q, ['#ff4d73', '#ffd23f', '#ffffff', '#ff8a2b'][i], sin(t + i) * 0.1); });
    gift(g, 104, H - 76, 0.9, '#ffffff', '#ff4d73'); gift(g, W - 112, H - 78, 0.96, '#ffd23f', '#d8345f');
  },
  'cyber-prism'(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.12); twinkles(g, t, W, H * 0.8, r, 40, '#bff8ff'); g.fillStyle = c.ground; g.fillRect(0, H - 180, W, 180); shape(g, () => { g.moveTo(-9, H - 180); g.lineTo(W + 9, H - 180); }, null, 6); gridFloor(g, W, H, H - 178, '#5cf2ff', t);
    [[74, 570, 0.98, '#ff7ad1'], [W - 72, 650, 1.1, '#5cf2ff'], [60, 220, 0.5, '#ffe14d'], [W - 60, 230, 0.56, '#7dff9e'], [112, H - 92, 0.9, '#8b6cf0'], [W - 112, H - 92, 0.94, '#ff7ad1']].forEach(([x, y, s, f], i) => gem(g, x, y + sin(t * 1.4 + i) * 10, s, f, sin(t + i) * 0.14));
  },
  'confetti-luxe'(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.06); const gold = ['#ffdf8c', '#e0ac3c', '#fff6dc', '#b3872b']; confetti(g, t, W, H, r, gold, 70, 40);
    [[40, 1], [W - 40, -1], [110, -1], [W - 110, 1]].forEach(([x, k], i) => { const p = () => { g.moveTo(x, -10); for (let y = 0; y < 300 + i * 50; y += 12) g.lineTo(x + sin(y * 0.05 + t * 1.5) * 18 * k, y); }; shape(g, p, null, 17); shape(g, p, null, 9, gold[i % 2]); });
    [[76, 580, 1.05, '#ffdf8c'], [W - 72, 640, 1.12, '#fff6dc'], [128, 730, 0.7, '#e0ac3c'], [W - 132, 770, 0.7, '#e0ac3c']].forEach(([x, y, s, f], i) => balloon(g, x, y + sin(t * 1.2 + i) * 12, s, f, sin(t + i)));
    hill(g, W, H, H - 90, 16, c.ground); gift(g, 104, H - 94, 1, '#ffdf8c', '#1b1a24'); gift(g, 214, H - 76, 0.7, '#2f2b36', '#ffdf8c'); gift(g, W - 112, H - 96, 1.06, '#fff6dc', '#b3872b');
  },
  'retro-arcade'(g, t, W, H, c, r) {
    const px = (x, y, map, q, f) => map.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { g.fillStyle = ch === 'k' ? INK : ch === 'w' ? '#ffffff' : f; g.fillRect(x + i * q, y + j * q, q + 0.6, q + 0.6); } }));
    const CL = ['....kkkk......', '..kkwwwwkkk...', '.kwwwwwwwwwk..', 'kwwwwwwwwwwwkk', 'kwwwwwwwwwwwwk', '.kkkkkkkkkkkk.']; [[10, 190, 11], [W - 170, 230, 11], [-40, 830, 12], [W - 130, 860, 12]].forEach(([x, y, q], i) => px(x + floor(sin(t * 0.5 + i) * 3) * 6, y, CL, q, '#fff'));
    const HT = ['.kk..kk.', 'kaakkaak', 'kawaaaak', 'kaaaaaak', '.kaaaak.', '..kaak..', '...kk...']; [['#ff5c6c', 24], ['#ff5c6c', 118]].forEach(([f, x]) => px(x, 40, HT, 9, f));
    [[70, 560], [70, 650], [W - 70, 600], [W - 70, 690]].forEach(([x, y]) => coin(g, x, y + sin(t * 2 + y) * 6, 1.05, t));
    const y = H - 150; g.fillStyle = c.ground2; g.fillRect(0, y, W, 160); for (let j = 0; j < 4; j += 1) for (let i = -1; i < 11; i += 1) box(g, i * 72 + (j % 2) * 36, y + 40 + j * 36, 70, 34, 2, j % 2 ? c.ground2 : mix(c.ground2, '#ffffff', 0.12), 4); box(g, -10, y, W + 20, 42, 0, c.ground, 6);
    [[92, 0], [W - 104, 1]].forEach(([x, i]) => { box(g, x - 38, y - 14, 76, 60, 4, '#2fb573', 6); box(g, x - 50, y - 44, 100, 38, 4, '#58d08a', 6); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x - 34, y - 38, 12, 26); star(g, x + (i ? -98 : 98), y - 26 - abs(sin(t * 2.4 + i)) * 26, 28, '#ffd23f'); });
  },
  'stadium-lights'(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.14); [[70, -1], [W - 70, 1]].forEach(([x, k]) => { shape(g, () => { g.moveTo(x, 120); g.lineTo(x + k * 18, 900); }, null, 15); at(g, x, 110, 1, -k * 0.12, () => { const h = g.createRadialGradient(0, 0, 10, 0, 0, 210); h.addColorStop(0, 'rgba(255,255,225,.75)'); h.addColorStop(1, 'rgba(255,255,225,0)'); g.fillStyle = h; g.fillRect(-210, -210, 420, 420); box(g, -58, -40, 116, 80, 10, '#5a6480', 6); for (let i = 0; i < 6; i += 1) oval(g, -36 + (i % 3) * 36, -18 + floor(i / 3) * 36, 13, 13, '#fff9c9', 4); }); });
    g.fillStyle = mix(c.sky[1], INK, 0.35); g.beginPath(); g.moveTo(0, 930); g.quadraticCurveTo(W / 2, 1010, W, 930); g.lineTo(W, 1130); g.lineTo(0, 1130); g.fill(); for (let i = 0; i < 130; i += 1) { const x = r() * W, k = r(); oval(g, x, 990 + k * 110 + sin(t * 5 + i) * 3, 9, 9, c.pop[floor(r() * c.pop.length)], 0); }
    for (let i = 0; i < 6; i += 1) { g.fillStyle = i % 2 ? c.ground2 : c.ground; g.fillRect((i * W) / 6, H - 180, W / 6 + 1, 180); } shape(g, () => { g.moveTo(-9, H - 180); g.lineTo(W + 9, H - 180); }, null, 6); shape(g, () => g.ellipse(W / 2, H - 20, 150, 60, 0, PI, TAU), null, 6, '#ffffff');
    trophy(g, 104, H - 156, 0.92); const by = H - 82 - abs(sin(t * 2.6)) * 90; oval(g, W - 106, by, 48, 48, '#ffffff', 6); at(g, W - 106, by, 1, t * 1.4, () => { poly(g, starPts(20, 5, 0.81), INK, 0); for (let i = 0; i < 5; i += 1) { const a = (i * TAU) / 5 - PI / 2; shape(g, () => { g.moveTo(cos(a) * 20, sin(a) * 20); g.lineTo(cos(a) * 44, sin(a) * 44); }, null, 5); } }); confetti(g, t, W, H * 0.7, r, c.pop, 26);
  },
  'midnight-city'(g, t, W, H, c, r) {
    twinkles(g, t, W, H * 0.6, r, 34); oval(g, W - 92, 640, 72, 72, '#fff0b8', 6); oval(g, W - 112, 624, 13, 10, '#f0d98a', 0); oval(g, W - 74, 664, 17, 12, '#f0d98a', 0);
    const row = (base, hs, w, f, lit) => hs.forEach((h, i) => { box(g, i * w - 14, base - h, w - 4, h + 300, 5, f, 5); g.fillStyle = lit; for (let a = 0; a < floor(h / 38) + 2; a += 1) for (let b = 0; b < 3; b += 1) if ((i * 7 + a * 5 + b * 3 + floor(t * 0.5)) % 4) g.fillRect(i * w - 14 + 13 + b * ((w - 24) / 3), base - h + 18 + a * 36, 14, 19); });
    row(1080, [180, 300, 110, 60, 40, 70, 130, 260, 170], 88, mix(c.ground, c.sky[1], 0.5), 'rgba(255,217,138,.55)'); row(H - 60, [150, 70, 190, 96, 130, 60, 160, 110], 100, c.ground, '#ffd98a');
    balloon(g, 80, 580 + sin(t) * 12, 1, c.pop[0], sin(t)); balloon(g, 140, 700 + sin(t + 1) * 12, 0.72, c.pop[1], sin(t + 1)); firework(g, 110, 170, 90, '#ffd23f', t, 0.6); firework(g, W - 100, 210, 96, '#5cf2ff', t, 2);
  },
  'speed-lines'(g, t, W, H, c, r) {
    rays(g, t * 4, W, H, 0.2, 0.47, 20); for (let i = 0; i < 24; i += 1) { const y = r() * H * 0.85, k = r(), x = W - ((r() * W + t * (500 + k * 500)) % (W + 300)); shape(g, () => { g.moveTo(x, y); g.lineTo(x + 90 + k * 120, y); }, null, 5 + k * 5, 'rgba(255,255,255,.6)'); }
    [[0, 0], [W - 128, 0]].forEach(([x0]) => { for (let i = 0; i < 4; i += 1) for (let j = 0; j < 6; j += 1) { g.fillStyle = (i + j) % 2 ? '#ffffff' : INK; g.fillRect(x0 + i * 32, 470 + j * 32 + sin(t * 4 + i) * 6, 33, 33); } });
    g.fillStyle = c.ground; g.fillRect(0, H - 190, W, 190); shape(g, () => { g.moveTo(-9, H - 190); g.lineTo(W + 9, H - 190); }, null, 6); for (let i = 0; i < 14; i += 1) { g.fillStyle = i % 2 ? '#ffffff' : '#ff4b3a'; g.fillRect(((i * 60 - t * 380) % 840 + 840) % 840 - 60, H - 187, 61, 20); } for (let i = 0; i < 7; i += 1) box(g, ((i * 140 - t * 420) % 980 + 980) % 980 - 140, H - 58, 84, 15, 6, '#ffffff', 0);
    car(g, W / 2 + sin(t * 1.2) * 26, H - 118, 1.02, c.ribbon, t);
  },
  'emerald-crown'(g, t, W, H, c, r) {
    rays(g, t, W, H, 0.16); twinkles(g, t, W, H * 0.8, r, 30, '#ffe9a6');
    [[0, 1], [W, -1]].forEach(([x, k]) => { g.save(); g.translate(x, 0); g.scale(k, 1); shape(g, () => { g.moveTo(-10, -10); g.lineTo(150, -10); g.bezierCurveTo(140, 330, 96, 560, 34, 700); g.lineTo(76, H); g.lineTo(-10, H); g.closePath(); }, c.ribbon, 7); shape(g, () => { g.moveTo(96, 0); g.bezierCurveTo(88, 300, 60, 540, 14, 690); g.moveTo(44, 0); g.bezierCurveTo(40, 280, 26, 520, 4, 660); g.moveTo(16, 730); g.lineTo(40, H); }, null, 5, 'rgba(22,32,63,.45)'); box(g, -12, 682, 70, 30, 12, '#ffcf3f', 6); g.restore(); });
    g.fillStyle = c.ground; g.fillRect(0, H - 118, W, 118); shape(g, () => { g.moveTo(-9, H - 118); g.lineTo(W + 9, H - 118); }, null, 6); poly(g, [[W / 2 - 130, H - 118], [W / 2 + 130, H - 118], [W / 2 + 230, H + 10], [W / 2 - 230, H + 10]], '#a3203f', 6); [[112, 0.9], [W - 112, 0.9]].forEach(([x, s]) => crown(g, x, H - 144 + sin(t * 1.4) * 5, s * 0.8));
  },
  'matrix-cyber'(g, t, W, H, c, r) {
    rays(g, t * 2, W, H, 0.34, 0.47, 16); g.fillStyle = 'rgba(255,90,31,.35)'; for (let j = 0; j < 26; j += 1) for (let i = 0; i < 16; i += 1) { const d = abs(j - 13) / 13; g.beginPath(); g.arc(i * 48 + (j % 2) * 24, j * 50, 3 + d * 11, 0, TAU); g.fill(); }
    [[76, 570, 1.02, '#2b4bff', -0.16], [W - 72, 640, 1.12, '#ff2f92', 0.16], [60, 220, 0.56, '#ffffff', 0.2], [W - 60, 210, 0.6, '#5cf2ff', -0.2]].forEach(([x, y, s, f, a], i) => bolt(g, x, y + sin(t * 3 + i) * 8, s * (1 + sin(t * 8 + i) * 0.03), f, a));
    shape(g, () => { g.moveTo(-10, H + 10); g.lineTo(-10, H - 130); for (let i = 0; i <= 12; i += 1) g.lineTo((i * W) / 12, H - (i % 2 ? 190 : 112)); g.lineTo(W + 10, H + 10); g.closePath(); }, c.ground, 7); star(g, 116, H - 62, 40, '#ffe14d', sin(t) * 0.2); star(g, W - 116, H - 62, 44, '#ff2f92', -sin(t) * 0.2);
  },
};

export function drawScene(ctx, t, W, H, style = resolveStyle(), seed = 20261211) {
  const c = artFor(style);
  ctx.save();
  sky(ctx, W, H, c);
  (WORLDS[style?.scene?.id] || WORLDS.space)(ctx, t, W, H, c, rng(seed));
  ctx.restore();
}

/** The picture in the middle of the card when there is no photo and no age. */
export function drawCentrePiece(ctx, id, x, y, r, c, t) {
  const s = r / 130;
  const bob = sin(t * 1.6) * 6;
  const own = {
    space: () => rocket(ctx, x, y + bob, s * 1.12, c.ribbon, t),
    lanterns: () => lantern(ctx, x, y + bob, s * 1.9, '#ff8a2b', sin(t)),
    blossom: () => flower(ctx, x, y, r * 1.02, '#ff8fb5', sin(t) * 0.12),
    ocean: () => fish(ctx, x, y + bob, s * 1.6, '#ff8a2b', 1, t),
    'kawaii-hearts': () => heart(ctx, x, y + bob, r * (1 + sin(t * 4) * 0.03), '#ff4d73'),
    'cyber-prism': () => gem(ctx, x, y + bob, s * 1.75, '#ff7ad1'),
    'butterfly-garden': () => butterfly(ctx, x, y + bob, s * 1.9, '#ff8fc0', t * 0.5),
    'stadium-lights': () => trophy(ctx, x, y + bob, s * 1.24),
    'emerald-crown': () => crown(ctx, x, y + bob, s * 1.22),
    'speed-lines': () => trophy(ctx, x, y + bob, s * 1.24),
    'matrix-cyber': () => bolt(ctx, x, y + bob, s * 1.45, '#2b4bff', 0.08),
    'retro-arcade': () => coin(ctx, x, y + bob, s * 3.4, -x / 2.4 + sin(t) * 0.2),
    'confetti-luxe': () => gift(ctx, x, y + 14 + bob, s * 1.5, '#ffdf8c', '#1b1a24'),
  }[id];
  if (own) own(); else cake(ctx, x, y + 8, s * 0.98, c, t);
}
