// 8 procedural 30fps animated scenes ("Space", "Lanterns", "Balloons", "Blossom",
// "Cake Glow", "Neon Party", "Ocean Pearl", "Fireworks"). Deterministic per (sceneId, seed, t)
// so live preview, PNG export, and 900-frame MP4 match identically at $0 render cost.
import { resolveStyle } from './themes.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgba(hex, alpha) {
  if (!hex || hex[0] !== '#' || (hex.length !== 7 && hex.length !== 4)) return `rgba(255,255,255,${alpha})`;
  const full = hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

const PACK_CACHE = new Map();

function getPack(sceneId, seed) {
  const key = `${sceneId}:${seed}`;
  const hit = PACK_CACHE.get(key);
  if (hit) return hit;

  const rand = mulberry32(seed);
  const makeStars = (n) => Array.from({ length: n }, () => ({
    x: rand(),
    y: rand(),
    r: 0.7 + rand() * 2.0,
    speed: 3 + rand() * 11,
    tw: 0.8 + rand() * 2.2,
    ph: rand() * Math.PI * 2,
    alpha: 0.35 + rand() * 0.55,
  }));

  const pack = {
    stars: makeStars(160),
    confetti: Array.from({ length: 30 }, (_, i) => ({
      x: rand(),
      y: rand(),
      s: 4.5 + rand() * 6.5,
      spin: (rand() - 0.5) * 2.4,
      fall: 14 + rand() * 20,
      sway: 9 + rand() * 16,
      ph: rand() * Math.PI * 2,
      ci: i,
    })),
    lanterns: Array.from({ length: 16 }, (_, i) => ({
      x: 0.06 + rand() * 0.88,
      y0: rand(),
      w: 22 + rand() * 22,
      h: 30 + rand() * 28,
      rise: 16 + rand() * 20,
      sway: 10 + rand() * 18,
      ph: rand() * Math.PI * 2,
      layer: i % 3,
      ci: i,
    })),
    balloons: Array.from({ length: 14 }, (_, i) => ({
      x: 0.06 + rand() * 0.88,
      y0: rand(),
      r: 22 + rand() * 18,
      rise: 24 + rand() * 22,
      sway: 12 + rand() * 16,
      ph: rand() * Math.PI * 2,
      tilt: (rand() - 0.5) * 0.14,
      ci: i,
    })),
    petals: Array.from({ length: 28 }, (_, i) => ({
      x: rand(),
      y0: rand(),
      r: 7 + rand() * 9,
      fall: 16 + rand() * 18,
      sway: 18 + rand() * 24,
      spin: (rand() - 0.5) * 1.4,
      ph: rand() * Math.PI * 2,
      ci: i,
    })),
    bokeh: Array.from({ length: 14 }, (_, i) => ({
      x: rand(),
      y: rand(),
      r: 24 + rand() * 44,
      dx: (rand() - 0.5) * 10,
      dy: (rand() - 0.5) * 10,
      ph: rand() * Math.PI * 2,
      ci: i,
    })),
    bubbles: Array.from({ length: 34 }, (_, i) => ({
      x: 0.04 + rand() * 0.92,
      y0: rand(),
      r: 5 + rand() * 15,
      rise: 18 + rand() * 26,
      sway: 6 + rand() * 14,
      ph: rand() * Math.PI * 2,
      ci: i,
    })),
    bursts: Array.from({ length: 14 }, (_, i) => ({
      t0: 0.6 + i * 2.1 + rand() * 0.6,
      x: i % 2 === 0 ? (0.14 + rand() * 0.24) : (0.62 + rand() * 0.24),
      y: i % 3 === 0 ? (0.08 + rand() * 0.09) : (0.79 + rand() * 0.12),
      rad: 85 + rand() * 55,
      rays: 18 + Math.floor(rand() * 10),
      ci: i,
    })),
    hearts: Array.from({ length: 16 }, (_, i) => ({
      x: 0.08 + rand() * 0.84,
      y0: rand(),
      s: 8 + rand() * 10,
      rise: 15 + rand() * 18,
      sway: 10 + rand() * 14,
      ph: rand() * Math.PI * 2,
      ci: i,
    })),
  };

  if (PACK_CACHE.size >= 24) {
    const oldest = PACK_CACHE.keys().next().value;
    if (oldest) PACK_CACHE.delete(oldest);
  }
  PACK_CACHE.set(key, pack);
  return pack;
}

function drawSky(ctx, W, H, colors) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, colors.sky[0]);
  sky.addColorStop(0.54, colors.sky[1]);
  sky.addColorStop(1, colors.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
}

function drawGlow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexToRgba(color, alpha));
  g.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawStar5(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

function drawTwinklingStars(ctx, W, H, t, pack, color = '#ffffff', speedScale = 1) {
  ctx.fillStyle = color;
  for (let i = 0; i < pack.stars.length; i += 1) {
    const s = pack.stars[i];
    const y = ((s.y * H + t * s.speed * speedScale) % H + H) % H;
    const tw = 0.55 + 0.45 * Math.sin(t * s.tw + s.ph);
    ctx.globalAlpha = s.alpha * tw;
    ctx.beginPath();
    ctx.arc(s.x * W, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ── Scene 1: Space Rocket ──────────────────────────────────────────────────
function drawPlanet(ctx, W, H, t, colors) {
  const cx = W * 0.82;
  const cy = H * 0.82 + Math.sin(t * 0.35) * 9;
  const r = W * 0.16;
  const tilt = -0.32 + Math.sin(t * 0.18) * 0.05;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.strokeStyle = hexToRgba(colors.accent, 0.5);
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.45, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, colors.particles[0] || '#ffb4a2');
  g.addColorStop(0.55, colors.particles[1] || '#e5989b');
  g.addColorStop(1, colors.sky[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.strokeStyle = hexToRgba(colors.accent, 0.82);
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.45, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawMoon(ctx, W, H, t) {
  const cx = W * 0.12;
  const cy = H * 0.08 + Math.sin(t * 0.3 + 1) * 5;
  const r = W * 0.055;
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#fff8e7');
  g.addColorStop(1, '#cdb4db');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(109, 89, 122, 0.25)';
  [[-0.3, -0.1, 0.22], [0.25, 0.25, 0.16], [0.1, -0.4, 0.1]].forEach(([dx, dy, rr]) => {
    ctx.beginPath();
    ctx.arc(cx + dx * r, cy + dy * r, rr * r, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawRocket(ctx, W, H, t, colors) {
  const p = t / 30;
  const x = W * (-0.12 + p * 1.0);
  const y = H * 0.93 - Math.sin(p * Math.PI) * H * 0.06 + Math.sin(t * 2.1) * 4;
  const angle = -0.35 + Math.cos(p * Math.PI) * 0.25;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.scale(1.1, 1.1);

  const flick = 1 + Math.sin(t * 22) * 0.12 + Math.sin(t * 37) * 0.08;
  const fg = ctx.createLinearGradient(0, 30, 0, 30 + 46 * flick);
  fg.addColorStop(0, '#fff3b0');
  fg.addColorStop(0.5, '#ff9f1c');
  fg.addColorStop(1, 'rgba(239,71,111,0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-11, 28);
  ctx.quadraticCurveTo(0, 30 + 52 * flick, 11, 28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = colors.particles[1] || '#ef476f';
  ctx.beginPath();
  ctx.moveTo(-14, 10); ctx.lineTo(-28, 34); ctx.lineTo(-12, 28); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, 10); ctx.lineTo(28, 34); ctx.lineTo(12, 28); ctx.closePath(); ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.bezierCurveTo(20, -24, 18, 14, 13, 30);
  ctx.lineTo(-13, 30);
  ctx.bezierCurveTo(-18, 14, -20, -24, 0, -44);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#118ab2';
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -8, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawSpace(ctx, t, W, H, style = resolveStyle(), seed = 20261211) {
  const { colors } = style;
  const pack = getPack('space', seed);
  drawSky(ctx, W, H, colors);
  drawGlow(ctx, W * (0.25 + Math.sin(t * 0.05) * 0.05), H * 0.32, W * 0.55, colors.particles[5] || colors.accent, 0.16);
  drawGlow(ctx, W * 0.78, H * 0.52, W * 0.45, colors.particles[2] || colors.accent, 0.11);
  drawTwinklingStars(ctx, W, H, t, pack);

  [2.5, 10.5, 17.8, 26.2].forEach((start, i) => {
    const p = (t - start) / 0.9;
    if (p < 0 || p > 1) return;
    const sx = W * (0.15 + ((i * 0.27) % 0.6)) + p * W * 0.35;
    const sy = H * (0.06 + (i % 2) * 0.07) + p * H * 0.12;
    const g = ctx.createLinearGradient(sx, sy, sx - 110, sy - 38);
    g.addColorStop(0, `rgba(255,255,255,${(1 - p).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 110, sy - 38);
    ctx.stroke();
  });

  drawMoon(ctx, W, H, t);
  drawPlanet(ctx, W, H, t, colors);

  for (let i = 0; i < pack.confetti.length; i += 1) {
    const c = pack.confetti[i];
    const y = ((c.y * H + t * c.fall) % (H + 40) + H + 40) % (H + 40) - 20;
    const x = c.x * W + Math.sin(t * 0.8 + c.ph) * c.sway;
    ctx.fillStyle = colors.particles[c.ci % colors.particles.length];
    ctx.globalAlpha = 0.72;
    drawStar5(ctx, x, y, c.s, c.ph + t * c.spin);
  }
  ctx.globalAlpha = 1;
  drawRocket(ctx, W, H, t, colors);
}

// ── Scene 2: Golden Lanterns (Myanmar Festival / Twilight) ─────────────────
function drawLanternsScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('lanterns', seed);
  drawSky(ctx, W, H, colors);
  drawGlow(ctx, W * 0.5, H * 0.95, W * 0.65, colors.accent, 0.22);
  drawTwinklingStars(ctx, W, H, t, pack, colors.soft, 0.3);

  // Rising glowing paper lanterns in depth layers
  for (let i = 0; i < pack.lanterns.length; i += 1) {
    const l = pack.lanterns[i];
    const scale = l.layer === 0 ? 0.65 : l.layer === 1 ? 0.9 : 1.15;
    const x = l.x * W + Math.sin(t * 0.45 + l.ph) * l.sway;
    const rawY = l.y0 * (H + 140) - t * l.rise * scale;
    const y = ((rawY % (H + 140)) + (H + 140)) % (H + 140) - 70;
    const w = l.w * scale;
    const h = l.h * scale;
    const col = colors.particles[l.ci % colors.particles.length];

    drawGlow(ctx, x, y, w * 1.5, col, l.layer === 0 ? 0.14 : 0.24);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 0.7 + l.ph) * 0.06);
    ctx.globalAlpha = l.layer === 0 ? 0.58 : l.layer === 1 ? 0.82 : 0.94;
    const lg = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    lg.addColorStop(0, col);
    lg.addColorStop(1, '#fff3b0');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, -h * 0.35);
    ctx.quadraticCurveTo(0, -h * 0.62, w * 0.5, -h * 0.35);
    ctx.lineTo(w * 0.34, h * 0.45);
    ctx.lineTo(-w * 0.34, h * 0.45);
    ctx.closePath();
    ctx.fill();
    // warm flame core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, h * 0.3, w * 0.14 * (0.9 + 0.15 * Math.sin(t * 14 + l.ph)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Decorative lotus silhouette at bottom horizon
  ctx.save();
  ctx.translate(W * 0.5, H * 0.96);
  ctx.fillStyle = hexToRgba(colors.accent, 0.18);
  for (let k = -2; k <= 2; k += 1) {
    ctx.save();
    ctx.rotate(k * 0.32);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(36, -64, 0, -104);
    ctx.quadraticCurveTo(-36, -64, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ── Scene 3: Party Balloons & Bunting ──────────────────────────────────────
function drawBalloonsScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('balloons', seed);
  drawSky(ctx, W, H, colors);
  drawGlow(ctx, W * 0.25, H * 0.22, W * 0.45, colors.accent, 0.14);
  drawGlow(ctx, W * 0.75, H * 0.78, W * 0.5, colors.particles[0] || colors.accent, 0.16);

  // Top festive bunting banner (y < 95)
  ctx.save();
  ctx.strokeStyle = hexToRgba(colors.accent, 0.65);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, 26);
  ctx.quadraticCurveTo(W * 0.5, 92, W + 10, 26);
  ctx.stroke();
  for (let i = 0; i < 11; i += 1) {
    const u = (i + 0.5) / 11;
    const bx = u * W;
    const by = 26 + 4 * 66 * u * (1 - u);
    const sway = Math.sin(t * 2 + i * 0.7) * 0.08;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(sway);
    ctx.fillStyle = colors.particles[i % colors.particles.length];
    ctx.beginPath();
    ctx.moveTo(-19, 0);
    ctx.lineTo(19, 0);
    ctx.lineTo(0, 38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Rising glossy balloons
  for (let i = 0; i < pack.balloons.length; i += 1) {
    const b = pack.balloons[i];
    const x = b.x * W + Math.sin(t * 0.65 + b.ph) * b.sway;
    const rawY = b.y0 * (H + 200) - t * b.rise;
    const y = ((rawY % (H + 200)) + (H + 200)) % (H + 200) - 100;
    const col = colors.particles[b.ci % colors.particles.length];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(b.tilt + Math.sin(t + b.ph) * 0.05);
    ctx.globalAlpha = 0.84;

    // string
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, b.r * 1.18);
    ctx.quadraticCurveTo(Math.sin(t * 2 + b.ph) * 8, b.r * 2.0, -4, b.r * 2.8);
    ctx.stroke();

    // balloon body
    const bg = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.35, b.r * 0.1, 0, 0, b.r * 1.2);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.28, col);
    bg.addColorStop(1, colors.sky[1]);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.r * 0.92, b.r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Confetti ribbons
  for (let i = 0; i < pack.confetti.length; i += 1) {
    const c = pack.confetti[i];
    const y = ((c.y * H + t * c.fall * 1.3) % (H + 40) + H + 40) % (H + 40) - 20;
    const x = c.x * W + Math.sin(t * 1.2 + c.ph) * c.sway;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(c.ph + t * c.spin * 1.6);
    ctx.fillStyle = colors.particles[c.ci % colors.particles.length];
    ctx.globalAlpha = 0.8;
    ctx.fillRect(-c.s * 0.8, -c.s * 0.35, c.s * 1.6, c.s * 0.7);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ── Scene 4: Blossom Garden ────────────────────────────────────────────────
function drawFlower(ctx, x, y, r, rot, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = col;
  for (let k = 0; k < 5; k += 1) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.58, r * 0.36, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBlossomScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('blossom', seed);
  drawSky(ctx, W, H, colors);

  // Soft pastel bokeh orbs
  for (let i = 0; i < pack.bokeh.length; i += 1) {
    const b = pack.bokeh[i];
    const bx = b.x * W + Math.sin(t * 0.3 + b.ph) * 24;
    const by = b.y * H + Math.cos(t * 0.25 + b.ph) * 24;
    drawGlow(ctx, bx, by, b.r * 1.6, colors.particles[b.ci % colors.particles.length], 0.14);
  }

  // Drifting blossoms & petals
  for (let i = 0; i < pack.petals.length; i += 1) {
    const p = pack.petals[i];
    const y = ((p.y0 * (H + 80) + t * p.fall) % (H + 80) + (H + 80)) % (H + 80) - 40;
    const x = p.x * W + Math.sin(t * 0.7 + p.ph) * p.sway;
    const col = colors.particles[p.ci % colors.particles.length];
    ctx.globalAlpha = 0.78;
    if (i % 3 === 0) {
      drawFlower(ctx, x, y, p.r * 1.15, p.ph + t * p.spin, col);
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.ph + t * p.spin);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 0.55, p.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;

  // Top & bottom corner garland blooms
  [
    [54, 56, 26], [108, 42, 18], [W - 54, 56, 26], [W - 108, 42, 18],
    [60, H - 56, 28], [116, H - 40, 19], [W - 60, H - 56, 28], [W - 116, H - 40, 19],
  ].forEach(([fx, fy, fr], idx) => {
    ctx.globalAlpha = 0.85;
    drawFlower(ctx, fx, fy, fr, t * (idx % 2 === 0 ? 0.15 : -0.15) + idx, colors.particles[idx % colors.particles.length]);
  });
  ctx.globalAlpha = 1;
}

// ── Scene 5: Candlelight Cake ──────────────────────────────────────────────
function drawHeart(ctx, x, y, s, col, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = col;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s, -s * 0.45, -s * 0.45, -s * 1.1, 0, -s * 0.35);
  ctx.bezierCurveTo(s * 0.45, -s * 1.1, s, -s * 0.45, 0, s * 0.35);
  ctx.fill();
  ctx.restore();
}

function drawCakeScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('cake', seed);
  drawSky(ctx, W, H, colors);
  drawGlow(ctx, W * 0.5, H * 0.88, W * 0.55, colors.accent, 0.22);
  drawTwinklingStars(ctx, W, H, t, pack, colors.soft, 0.35);

  // Floating hearts
  for (let i = 0; i < pack.hearts.length; i += 1) {
    const h = pack.hearts[i];
    const rawY = h.y0 * (H + 80) - t * h.rise;
    const y = ((rawY % (H + 80)) + (H + 80)) % (H + 80) - 40;
    const x = h.x * W + Math.sin(t * 0.8 + h.ph) * h.sway;
    drawHeart(ctx, x, y, h.s, colors.particles[h.ci % colors.particles.length], 0.72);
  }
  ctx.globalAlpha = 1;

  // Illustrated birthday cake centered cleanly in the bottom band (below y = 1040)
  const cx = W * 0.5;
  const baseY = H - 90;
  ctx.save();
  // Stand
  ctx.fillStyle = colors.accent;
  ctx.fillRect(cx - 118, baseY, 236, 10);
  ctx.fillRect(cx - 24, baseY + 10, 48, 18);
  ctx.fillRect(cx - 64, baseY + 28, 128, 8);
  // Bottom tier
  ctx.fillStyle = colors.particles[1] || '#ff8fa3';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cx - 100, baseY - 56, 200, 56, 12);
  else ctx.rect(cx - 100, baseY - 56, 200, 56);
  ctx.fill();
  // Top tier
  ctx.fillStyle = colors.particles[0] || '#ffd166';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cx - 70, baseY - 104, 140, 50, 12);
  else ctx.rect(cx - 70, baseY - 104, 140, 50);
  ctx.fill();
  // Cream icing drip
  ctx.fillStyle = '#fff9f5';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cx - 72, baseY - 108, 144, 16, 8);
  else ctx.rect(cx - 72, baseY - 108, 144, 16);
  ctx.fill();
  // Three flickering candles
  [-36, 0, 36].forEach((dx, idx) => {
    const cx0 = cx + dx;
    const cy0 = baseY - 108;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx0 - 4, cy0 - 28, 8, 28);
    const flick = 1 + Math.sin(t * 18 + idx * 2.1) * 0.16;
    drawGlow(ctx, cx0, cy0 - 38, 26 * flick, '#ffd166', 0.45);
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.ellipse(cx0, cy0 - 36, 5.5 * flick, 10 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.ellipse(cx0, cy0 - 34, 3, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

// ── Scene 6: Neon Party ────────────────────────────────────────────────────
function drawNeonScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('neon', seed);
  drawSky(ctx, W, H, colors);

  // Diagonal light beams
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    const x = W * (0.15 + i * 0.24) + Math.sin(t * 0.6 + i) * 70;
    const g = ctx.createLinearGradient(x, 0, x + 90, H);
    g.addColorStop(0, hexToRgba(colors.particles[i % colors.particles.length], 0.14));
    g.addColorStop(0.5, hexToRgba(colors.particles[i % colors.particles.length], 0.03));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 30, 0);
    ctx.lineTo(x + 30, 0);
    ctx.lineTo(x + 170, H);
    ctx.lineTo(x - 100, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Pulsing neon rings at top & bottom corners
  [
    [W * 0.14, H * 0.1, 44, 0],
    [W * 0.86, H * 0.12, 34, 1],
    [W * 0.84, H * 0.88, 56, 2],
    [W * 0.15, H * 0.87, 38, 3],
  ].forEach(([rx, ry, rr, ci]) => {
    const pulse = rr * (1 + 0.1 * Math.sin(t * 2.6 + ci));
    const col = colors.particles[ci % colors.particles.length];
    drawGlow(ctx, rx, ry, pulse * 1.6, col, 0.24);
    ctx.strokeStyle = hexToRgba(col, 0.8);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(rx, ry, pulse, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Electric diamond sparkles
  for (let i = 0; i < pack.confetti.length; i += 1) {
    const c = pack.confetti[i];
    const y = ((c.y * H + t * c.fall * 0.9) % (H + 40) + H + 40) % (H + 40) - 20;
    const x = c.x * W + Math.sin(t * 1.1 + c.ph) * c.sway;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.5 + c.ph));
    ctx.fillStyle = colors.particles[c.ci % colors.particles.length];
    ctx.globalAlpha = 0.82 * tw;
    drawStar5(ctx, x, y, c.s * 0.9, t * c.spin);
  }
  ctx.globalAlpha = 1;
}

// ── Scene 7: Ocean Pearl ───────────────────────────────────────────────────
function drawOceanScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('ocean', seed);
  drawSky(ctx, W, H, colors);

  // Shimmering sunlight rays from top surface
  for (let i = 0; i < 4; i += 1) {
    const x0 = W * (0.18 + i * 0.22) + Math.sin(t * 0.4 + i) * 35;
    const g = ctx.createLinearGradient(x0, 0, x0 + 60, H * 0.72);
    g.addColorStop(0, hexToRgba(colors.accent, 0.16));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - 25, 0);
    ctx.lineTo(x0 + 25, 0);
    ctx.lineTo(x0 + 130, H * 0.72);
    ctx.lineTo(x0 - 80, H * 0.72);
    ctx.closePath();
    ctx.fill();
  }

  // Rising luminous bubbles
  for (let i = 0; i < pack.bubbles.length; i += 1) {
    const b = pack.bubbles[i];
    const rawY = b.y0 * (H + 80) - t * b.rise;
    const y = ((rawY % (H + 80)) + (H + 80)) % (H + 80) - 40;
    const x = b.x * W + Math.sin(t * 1.1 + b.ph) * b.sway;
    const col = colors.particles[b.ci % colors.particles.length];
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - b.r * 0.35, y - b.r * 0.35, Math.max(1.5, b.r * 0.22), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Open pearl shell in lower-right corner
  const sx = W * 0.82;
  const sy = H * 0.91;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = hexToRgba(colors.accent, 0.25);
  for (let a = -3; a <= 3; a += 1) {
    ctx.beginPath();
    ctx.ellipse(a * 9, -12, 16, 44, a * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  const pg = ctx.createRadialGradient(-4, -18, 2, 0, -14, 18);
  pg.addColorStop(0, '#ffffff');
  pg.addColorStop(1, colors.accent);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, -14, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ── Scene 8: Royal Fireworks ───────────────────────────────────────────────
function drawFireworksScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('fireworks', seed);
  drawSky(ctx, W, H, colors);
  drawTwinklingStars(ctx, W, H, t, pack, '#ffffff', 0.25);

  for (let i = 0; i < pack.bursts.length; i += 1) {
    const fw = pack.bursts[i];
    const age = t - fw.t0;
    if (age < 0 || age > 2.4) continue;
    const p = age / 2.4;
    const ease = 1 - Math.pow(1 - Math.min(1, p * 1.4), 3);
    const fade = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    const cx = fw.x * W;
    const cy = fw.y * H + p * p * 36;
    const col = colors.particles[fw.ci % colors.particles.length];
    const col2 = colors.particles[(fw.ci + 2) % colors.particles.length];

    drawGlow(ctx, cx, cy, fw.rad * 0.9 * ease, col, 0.22 * fade);
    for (let r = 0; r < fw.rays; r += 1) {
      const ang = (r / fw.rays) * Math.PI * 2;
      const dist = fw.rad * ease;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist;
      const tx = cx + Math.cos(ang) * Math.max(0, dist - 26 * (1 - p));
      const ty = cy + Math.sin(ang) * Math.max(0, dist - 26 * (1 - p));

      ctx.strokeStyle = hexToRgba(r % 2 === 0 ? col : col2, 0.88 * fade);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = hexToRgba('#ffffff', 0.9 * fade);
      ctx.beginPath();
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ── Scene 9: Pastel Dream Clouds (Free bonus) ──────────────────────────────
function drawPastelCloudsScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('pastel-clouds', seed);
  drawSky(ctx, W, H, colors);
  drawTwinklingStars(ctx, W, H, t, pack, '#fff8e7', 0.2);

  // Soft pastel rainbow arc across the upper sky
  const rx = W * 0.5;
  const ry = H * 0.34;
  const baseR = W * 0.48;
  const rainbowCols = ['#ffb3d9', '#ffe8a3', '#a0f0ed', '#d8bbff'];
  ctx.save();
  ctx.globalAlpha = 0.22;
  rainbowCols.forEach((c, idx) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(rx, ry, baseR - idx * 15, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  });
  ctx.restore();

  // Drifting fluffy clouds near top & bottom edges
  const clouds = [
    { x: 0.18, y: 0.14, s: 1.0, spd: 8 },
    { x: 0.78, y: 0.20, s: 0.85, spd: -6 },
    { x: 0.25, y: 0.88, s: 1.15, spd: 7 },
    { x: 0.74, y: 0.85, s: 1.05, spd: -5 },
  ];
  for (let i = 0; i < clouds.length; i += 1) {
    const cl = clouds[i];
    const cx = ((cl.x * W + t * cl.spd) % (W + 180) + (W + 180)) % (W + 180) - 90;
    const cy = cl.y * H + Math.sin(t * 0.5 + i) * 6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(cl.s, cl.s);
    ctx.fillStyle = hexToRgba('#fff5fa', 0.28);
    [[-34, 6, 26], [0, -8, 36], [36, 6, 28], [-12, 12, 24], [18, 12, 24]].forEach(([ox, oy, rr]) => {
      ctx.beginPath();
      ctx.arc(ox, oy, rr, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  for (let i = 0; i < 18; i += 1) {
    const p = pack.confetti[i];
    const x = p.x * W + Math.sin(t * 0.9 + p.ph) * 14;
    const y = ((p.y * H + t * p.fall * 0.5) % H + H) % H;
    ctx.fillStyle = hexToRgba(colors.particles[i % colors.particles.length], 0.65);
    drawStar5(ctx, x, y, p.s * 0.95, t * 0.5 + p.ph);
  }
}

// ── Scene 10: Aurora Galaxy (VIP) ──────────────────────────────────────────
function drawGoldenAuroraScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('golden-aurora', seed);
  drawSky(ctx, W, H, colors);
  drawTwinklingStars(ctx, W, H, t, pack, '#e0f2fe', 0.35);

  const ribbons = [
    { y: 0.19, amp: 34, freq: 2.1, spd: 0.7, col: colors.particles[0] || '#6ee7b7', h: 120 },
    { y: 0.30, amp: 28, freq: 2.6, spd: -0.55, col: colors.particles[1] || '#38bdf8', h: 105 },
    { y: 0.78, amp: 26, freq: 1.9, spd: 0.5, col: colors.particles[2] || '#c084fc', h: 130 },
  ];
  ribbons.forEach((rb, idx) => {
    ctx.save();
    const grad = ctx.createLinearGradient(0, rb.y * H - rb.h * 0.5, 0, rb.y * H + rb.h * 0.8);
    grad.addColorStop(0, hexToRgba(rb.col, 0));
    grad.addColorStop(0.35, hexToRgba(rb.col, 0.28));
    grad.addColorStop(0.65, hexToRgba(colors.particles[3] || '#ffd166', 0.12));
    grad.addColorStop(1, hexToRgba(rb.col, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, rb.y * H + rb.h);
    for (let x = 0; x <= W; x += 24) {
      const wave = Math.sin((x / W) * Math.PI * rb.freq + t * rb.spd + idx) * rb.amp;
      ctx.lineTo(x, rb.y * H + wave);
    }
    ctx.lineTo(W, rb.y * H + rb.h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  for (let i = 0; i < 14; i += 1) {
    const b = pack.bokeh[i];
    const x = b.x * W + Math.sin(t * 0.4 + b.ph) * 18;
    const y = b.y * H + Math.cos(t * 0.35 + b.ph) * 14;
    drawGlow(ctx, x, y, b.r * 0.8, colors.particles[i % colors.particles.length], 0.16);
  }
  for (let i = 0; i < 16; i += 1) {
    const s = pack.stars[i];
    const x = s.x * W + Math.sin(t * 0.6 + s.ph) * 10;
    const y = ((s.y * H + t * s.speed * 0.8) % H + H) % H;
    ctx.fillStyle = hexToRgba('#ffd166', 0.5 + 0.4 * Math.sin(t * 2 + s.ph));
    drawStar5(ctx, x, y, 5 + (i % 4) * 1.5, t * 0.6 + s.ph);
  }
}

// ── Scene 11: Disco Glam (FREE) ────────────────────────────────────────────
function drawDiscoSparkleScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('disco-sparkle', seed);
  drawSky(ctx, W, H, colors);

  // Sweeping spotlight beams from top mirror ball
  const bx = W * 0.5;
  const by = H * 0.11;
  ctx.save();
  for (let i = 0; i < 6; i += 1) {
    const angle = -Math.PI * 0.5 + Math.sin(t * 0.45 + i * 1.1) * 0.75 + (i - 2.5) * 0.28;
    const len = H * 1.1;
    const spread = 0.085;
    const grad = ctx.createLinearGradient(bx, by, bx + Math.cos(angle) * len, by + Math.sin(angle) * len);
    grad.addColorStop(0, hexToRgba(colors.particles[i % colors.particles.length], 0.26));
    grad.addColorStop(1, hexToRgba(colors.particles[i % colors.particles.length], 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle - spread) * len, by + Math.sin(angle - spread) * len);
    ctx.lineTo(bx + Math.cos(angle + spread) * len, by + Math.sin(angle + spread) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Mirror ball halo + faceted tiles
  drawGlow(ctx, bx, by, 130, colors.accent, 0.32);
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, 46, 0, Math.PI * 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  ctx.clip();
  for (let ry = -46; ry < 46; ry += 12) {
    for (let rx = -46; rx < 46; rx += 12) {
      const shimmer = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + rx * 0.14 + ry * 0.18));
      ctx.fillStyle = hexToRgba(colors.particles[(Math.abs(rx + ry) / 12 | 0) % colors.particles.length], shimmer * 0.75);
      ctx.fillRect(bx + rx, by + ry, 10, 10);
    }
  }
  ctx.restore();

  drawTwinklingStars(ctx, W, H, t, pack, '#ffffff', 0.55);
  for (let i = 0; i < 16; i += 1) {
    const p = pack.confetti[i];
    const x = p.x * W + Math.sin(t * 1.1 + p.ph) * 14;
    const y = ((p.y * H + t * p.fall * 0.85) % H + H) % H;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 3 + p.ph));
    ctx.fillStyle = hexToRgba(colors.particles[i % colors.particles.length], tw * 0.85);
    drawStar5(ctx, x, y, p.s * (0.7 + tw * 0.6), t + p.ph);
  }
}

// ── Scene 12: Tropical Sunset Glow (FREE) ──────────────────────────────────
function drawTropicalSunsetScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('tropical-sunset', seed);
  drawSky(ctx, W, H, colors);

  // Warm setting sun near upper center-bottom horizon
  const sx = W * 0.5;
  const sy = H * 0.77;
  drawGlow(ctx, sx, sy, 270, '#ffe08a', 0.42);
  ctx.save();
  const sunGrad = ctx.createLinearGradient(sx, sy - 95, sx, sy + 95);
  sunGrad.addColorStop(0, '#fff7d6');
  sunGrad.addColorStop(0.55, '#ffb677');
  sunGrad.addColorStop(1, '#ff6b8b');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sx, sy, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gentle water horizon + shimmer lines
  const hy = H * 0.80;
  ctx.fillStyle = hexToRgba('#220b26', 0.55);
  ctx.fillRect(0, hy, W, H - hy);
  for (let i = 0; i < 9; i += 1) {
    const wy = hy + 16 + i * 24;
    const ww = 160 - i * 10 + Math.sin(t * 2 + i) * 26;
    ctx.fillStyle = hexToRgba('#ffe08a', 0.30 - i * 0.025);
    ctx.fillRect(sx - ww * 0.5, wy, ww, 4);
  }

  // Soft swaying corner palm leaves
  const drawLeaf = (ox, oy, dir, len, sway) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(dir * (0.45 + Math.sin(t * 0.7 + sway) * 0.06));
    ctx.strokeStyle = hexToRgba('#1b0920', 0.65);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * len * 0.55, -24, dir * len, 38);
    ctx.stroke();
    ctx.fillStyle = hexToRgba('#2b1130', 0.62);
    for (let k = 1; k <= 7; k += 1) {
      const f = k / 8;
      const lx = dir * len * f;
      const ly = -12 * Math.sin(f * Math.PI) + 38 * f * f;
      ctx.beginPath();
      ctx.ellipse(lx, ly + 14, 18, 5, dir * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawLeaf(-10, H * 0.14, 1, 165, 0);
  drawLeaf(W + 10, H * 0.16, -1, 175, 1.4);

  drawTwinklingStars(ctx, W, H, t, pack, '#fff7ed', 0.25);
  for (let i = 0; i < 14; i += 1) {
    const b = pack.bokeh[i];
    drawGlow(ctx, b.x * W + Math.sin(t * 0.5 + b.ph) * 14, b.y * H, b.r * 0.55, colors.particles[i % colors.particles.length], 0.14);
  }
}

// ── Scene 13: Butterfly Garden (VIP) ───────────────────────────────────────
function drawButterflyGardenScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('butterfly-garden', seed);
  drawSky(ctx, W, H, colors);
  drawTwinklingStars(ctx, W, H, t, pack, '#f5f3ff', 0.28);

  for (let i = 0; i < 14; i += 1) {
    const b = pack.bokeh[i];
    const x = b.x * W + Math.sin(t * 0.4 + b.ph) * 16;
    const y = b.y * H + Math.cos(t * 0.35 + b.ph) * 12;
    drawGlow(ctx, x, y, b.r * 0.72, colors.particles[i % colors.particles.length], 0.17);
  }

  for (let i = 0; i < 14; i += 1) {
    const p = pack.petals[i];
    const x = ((p.x * W + t * (10 + (i % 4) * 5) * (i % 2 ? 1 : -1)) % (W + 80) + (W + 80)) % (W + 80) - 40;
    const y = ((p.y0 * H - t * 14 + Math.sin(t * 1.4 + p.ph) * 26) % H + H) % H;
    const flap = 0.28 + 0.72 * Math.abs(Math.sin(t * 5.2 + p.ph));
    const col = colors.particles[i % colors.particles.length];
    const size = 11 + (i % 3) * 5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.2 + p.ph) * 0.35);
    ctx.fillStyle = hexToRgba(col, 0.85);
    ctx.beginPath();
    ctx.ellipse(-size * 0.45 * flap, -size * 0.22, size * 0.65 * flap, size * 0.48, -0.45, 0, Math.PI * 2);
    ctx.ellipse(size * 0.45 * flap, -size * 0.22, size * 0.65 * flap, size * 0.48, 0.45, 0, Math.PI * 2);
    ctx.ellipse(-size * 0.32 * flap, size * 0.28, size * 0.45 * flap, size * 0.32, 0.35, 0, Math.PI * 2);
    ctx.ellipse(size * 0.32 * flap, size * 0.28, size * 0.45 * flap, size * 0.32, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1.2, -size * 0.45, 2.4, size * 0.9);
    ctx.restore();
  }
}

// ── Scene 14: Sweet Hearts (VIP) ───────────────────────────────────────────
function drawKawaiiHeartsScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('kawaii-hearts', seed);
  drawSky(ctx, W, H, colors);

  for (let i = 0; i < 16; i += 1) {
    const b = pack.bokeh[i % pack.bokeh.length];
    drawGlow(ctx, b.x * W + Math.sin(t * 0.45 + b.ph) * 18, b.y * H + Math.cos(t * 0.4 + b.ph) * 14, b.r * 0.85, colors.particles[i % colors.particles.length], 0.18);
  }
  for (let i = 0; i < 20; i += 1) {
    const h = pack.hearts[i % pack.hearts.length];
    const x = ((h.x + (i > 15 ? 0.12 : 0)) * W + Math.sin(t * 0.9 + h.ph) * h.sway) % W;
    const y = ((h.y0 * H - t * h.rise * 1.15) % (H + 60) + (H + 60)) % (H + 60) - 30;
    const col = colors.particles[i % colors.particles.length];
    drawHeart(ctx, x, y, h.s * (0.95 + (i % 3) * 0.22), col, 0.72);
  }
  for (let i = 0; i < 16; i += 1) {
    const s = pack.stars[i];
    const tw = 0.45 + 0.55 * Math.sin(t * 2.5 + s.ph);
    ctx.fillStyle = hexToRgba('#ffffff', tw * 0.75);
    drawStar5(ctx, s.x * W, s.y * H, 4 + (i % 3) * 1.8, t * 0.7 + s.ph);
  }
}

// ── Scene 15: Cyber Prism (VIP) ────────────────────────────────────────────
function drawCyberPrismScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('cyber-prism', seed);
  drawSky(ctx, W, H, colors);
  drawTwinklingStars(ctx, W, H, t, pack, '#bae6fd', 0.45);

  // Perspective neon grid floor
  const horizon = H * 0.74;
  ctx.save();
  ctx.strokeStyle = hexToRgba(colors.accent, 0.26);
  ctx.lineWidth = 1.6;
  for (let i = -8; i <= 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(W * 0.5 + i * 26, horizon);
    ctx.lineTo(W * 0.5 + i * 115, H + 20);
    ctx.stroke();
  }
  for (let j = 0; j < 10; j += 1) {
    const prog = ((j / 10) + t * 0.16) % 1;
    const y = horizon + prog * prog * (H - horizon + 20);
    ctx.strokeStyle = hexToRgba(colors.particles[1] || '#e879f9', 0.12 + prog * 0.3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();

  // Floating holographic diamond prisms
  for (let i = 0; i < 8; i += 1) {
    const p = pack.confetti[i];
    const px = p.x * W + Math.sin(t * 0.65 + p.ph) * 20;
    const py = (0.08 + (i % 4) * 0.22) * H + Math.cos(t * 0.8 + p.ph) * 14;
    const sz = 20 + (i % 3) * 10;
    const col = colors.particles[i % colors.particles.length];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 0.4 * (i % 2 ? 1 : -1) + p.ph);
    ctx.strokeStyle = hexToRgba(col, 0.65);
    ctx.fillStyle = hexToRgba(col, 0.16);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -sz);
    ctx.lineTo(sz * 0.72, 0);
    ctx.lineTo(0, sz);
    ctx.lineTo(-sz * 0.72, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Scene 16: Champagne Luxe Gold (VIP) ────────────────────────────────────
function drawConfettiLuxeScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('confetti-luxe', seed);
  drawSky(ctx, W, H, colors);

  // Subtle champagne spotlight rays
  drawGlow(ctx, W * 0.5, H * 0.18, 280, '#f5d07a', 0.22);
  drawGlow(ctx, W * 0.5, H * 0.86, 260, '#d97706', 0.18);

  // Rising golden fizz bubbles
  for (let i = 0; i < 24; i += 1) {
    const b = pack.bubbles[i % pack.bubbles.length];
    const x = b.x * W + Math.sin(t * 1.1 + b.ph) * b.sway;
    const y = ((b.y0 * H - t * b.rise * 1.1) % (H + 40) + (H + 40)) % (H + 40) - 20;
    ctx.fillStyle = hexToRgba('#fde68a', 0.18 + (i % 3) * 0.08);
    ctx.beginPath();
    ctx.arc(x, y, b.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Liquid-gold foil confetti cascade
  for (let i = 0; i < 30; i += 1) {
    const c = pack.confetti[i];
    const x = c.x * W + Math.sin(t * 1.2 + c.ph) * c.sway;
    const y = ((c.y * H + t * c.fall * 1.2) % (H + 40) + (H + 40)) % (H + 40) - 20;
    const flip = Math.cos(t * 3 + c.ph);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * c.spin + c.ph);
    ctx.fillStyle = hexToRgba(colors.particles[i % colors.particles.length], 0.85);
    ctx.fillRect(-c.s * 0.65, -c.s * 0.35 * flip, c.s * 1.3, Math.max(2, Math.abs(c.s * 0.7 * flip)));
    ctx.restore();
  }
}

// ── Scene 17: Retro Gamer Arena (FREE) ─────────────────────────────────────
function drawRetroArcadeScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('retro-arcade', seed);
  drawSky(ctx, W, H, colors);
  drawTwinklingStars(ctx, W, H, t, pack, '#cffafe', 0.45);

  // Retro neon synthwave horizon grid
  const hy = H * 0.72;
  drawGlow(ctx, W * 0.5, hy, 220, colors.particles[1] || '#a855f7', 0.34);
  ctx.save();
  ctx.strokeStyle = hexToRgba(colors.accent, 0.34);
  ctx.lineWidth = 1.8;
  for (let i = -7; i <= 7; i += 1) {
    ctx.beginPath();
    ctx.moveTo(W * 0.5 + i * 24, hy);
    ctx.lineTo(W * 0.5 + i * 120, H + 20);
    ctx.stroke();
  }
  for (let j = 0; j < 9; j += 1) {
    const p = ((j / 9) + t * 0.24) % 1;
    const y = hy + p * p * (H - hy + 20);
    ctx.strokeStyle = hexToRgba(colors.particles[2] || '#f43f5e', 0.14 + p * 0.36);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();

  // Rising glowing arcade pixel squares
  for (let i = 0; i < 22; i += 1) {
    const c = pack.confetti[i];
    const x = c.x * W + Math.sin(t * 0.8 + c.ph) * 10;
    const y = ((c.y * H - t * c.fall * 1.15) % (H + 40) + (H + 40)) % (H + 40) - 20;
    const sz = 7 + (i % 4) * 5;
    ctx.fillStyle = hexToRgba(colors.particles[i % colors.particles.length], 0.72);
    ctx.fillRect(x, y, sz, sz);
  }
}

// ── Scene 18: Stadium Floodlights (FREE) ───────────────────────────────────
function drawStadiumLightsScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('stadium-lights', seed);
  drawSky(ctx, W, H, colors);

  // Dual sweeping stadium floodlight beams from upper corners
  const towers = [
    { x: W * 0.08, y: H * 0.06, base: 0.72 },
    { x: W * 0.92, y: H * 0.06, base: Math.PI - 0.72 },
  ];
  towers.forEach((tw, idx) => {
    drawGlow(ctx, tw.x, tw.y, 170, '#fef9c3', 0.48);
    ctx.save();
    for (let k = 0; k < 2; k += 1) {
      const a = tw.base + Math.sin(t * 0.5 + idx * 1.6 + k * 0.8) * 0.22;
      const len = H * 1.05;
      const grad = ctx.createLinearGradient(tw.x, tw.y, tw.x + Math.cos(a) * len, tw.y + Math.sin(a) * len);
      grad.addColorStop(0, hexToRgba(k === 0 ? '#fef9c3' : colors.accent, 0.22));
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(tw.x, tw.y);
      ctx.lineTo(tw.x + Math.cos(a - 0.13) * len, tw.y + Math.sin(a - 0.13) * len);
      ctx.lineTo(tw.x + Math.cos(a + 0.13) * len, tw.y + Math.sin(a + 0.13) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  });

  drawTwinklingStars(ctx, W, H, t, pack, '#ffffff', 0.25);
  for (let i = 0; i < 24; i += 1) {
    const c = pack.confetti[i];
    const x = c.x * W + Math.sin(t * 1.1 + c.ph) * c.sway;
    const y = ((c.y * H + t * c.fall * 1.25) % (H + 30) + (H + 30)) % (H + 30) - 15;
    ctx.fillStyle = hexToRgba(colors.particles[i % colors.particles.length], 0.78);
    ctx.beginPath();
    ctx.arc(x, y, 2.2 + (i % 3) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Scene 19: Midnight City Skyline (VIP) ──────────────────────────────────
function drawMidnightCityScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('midnight-city', seed);
  drawSky(ctx, W, H, colors);
  drawTwinklingStars(ctx, W, H, t, pack, '#dbeafe', 0.22);

  // Subtle ambient city glow at horizon
  drawGlow(ctx, W * 0.5, H * 0.86, 360, colors.accent, 0.24);

  // Sleek skyline silhouette along bottom
  const buildings = [
    [0.0, 0.10, 0.16], [0.09, 0.08, 0.22], [0.16, 0.12, 0.19], [0.27, 0.09, 0.27],
    [0.35, 0.11, 0.21], [0.45, 0.13, 0.30], [0.57, 0.09, 0.24], [0.65, 0.12, 0.20],
    [0.76, 0.10, 0.28], [0.85, 0.10, 0.22], [0.93, 0.08, 0.17],
  ];
  buildings.forEach(([bx, bw, bh], bi) => {
    const x = bx * W;
    const w = bw * W;
    const h = bh * H;
    const y = H - h;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hexToRgba(colors.accent, 0.28);
    ctx.fillRect(x, y, w, 2);
    for (let wy = y + 16; wy < H - 16; wy += 18) {
      for (let wx = x + 8; wx < x + w - 10; wx += 14) {
        const lit = Math.sin(bi * 13 + wx * 0.3 + wy * 0.2 + Math.floor(t * 0.3)) > 0.15;
        if (!lit) continue;
        ctx.fillStyle = hexToRgba(colors.particles[(bi + wx) % colors.particles.length | 0], 0.55);
        ctx.fillRect(wx, wy, 5, 7);
      }
    }
  });

  // Floating golden rooftop bokeh
  for (let i = 0; i < 12; i += 1) {
    const b = pack.bokeh[i];
    drawGlow(ctx, b.x * W + Math.sin(t * 0.35 + b.ph) * 14, b.y * H * 0.72, b.r * 0.6, colors.particles[i % colors.particles.length], 0.14);
  }
}

// ── Scene 20: Turbo Speed Lines (VIP) ──────────────────────────────────────
function drawSpeedLinesScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('speed-lines', seed);
  drawSky(ctx, W, H, colors);
  drawGlow(ctx, W * 0.85, H * 0.15, 240, '#f97316', 0.24);
  drawGlow(ctx, W * 0.15, H * 0.85, 260, '#ef4444', 0.22);

  // Diagonal dynamic racing streaks
  ctx.save();
  ctx.rotate(-0.42);
  for (let i = 0; i < 26; i += 1) {
    const len = 140 + (i % 5) * 90;
    const spd = 280 + (i % 4) * 140;
    const y = ((i * 68) % (H * 1.4)) - H * 0.15;
    const x = (((pack.confetti[i % pack.confetti.length].x * W * 1.8) + t * spd) % (W * 2.2)) - W * 0.7;
    const col = colors.particles[i % colors.particles.length];
    const grad = ctx.createLinearGradient(x, y, x + len, y);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.7, hexToRgba(col, 0.42));
    grad.addColorStop(1, hexToRgba('#ffffff', 0.78));
    ctx.strokeStyle = grad;
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.restore();
}

// ── Scene 21: Royal Emerald Crown (VIP) ────────────────────────────────────
function drawEmeraldCrownScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('emerald-crown', seed);
  drawSky(ctx, W, H, colors);
  drawGlow(ctx, W * 0.5, H * 0.12, 260, '#f5d07a', 0.24);

  // Soft radiating royal spotlight rays
  ctx.save();
  for (let i = 0; i < 12; i += 1) {
    const a = -Math.PI * 0.5 + (i - 5.5) * 0.22 + Math.sin(t * 0.25) * 0.04;
    const len = H * 1.05;
    ctx.fillStyle = hexToRgba('#f5d07a', i % 2 === 0 ? 0.055 : 0.025);
    ctx.beginPath();
    ctx.moveTo(W * 0.5, -20);
    ctx.lineTo(W * 0.5 + Math.cos(a - 0.05) * len, Math.sin(a - 0.05) * len);
    ctx.lineTo(W * 0.5 + Math.cos(a + 0.05) * len, Math.sin(a + 0.05) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Rising golden sparkle motes
  for (let i = 0; i < 24; i += 1) {
    const b = pack.bubbles[i % pack.bubbles.length];
    const x = b.x * W + Math.sin(t * 0.7 + b.ph) * 14;
    const y = ((b.y0 * H - t * b.rise * 0.9) % (H + 30) + (H + 30)) % (H + 30) - 15;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + b.ph));
    ctx.fillStyle = hexToRgba(colors.particles[i % colors.particles.length], tw * 0.85);
    drawStar5(ctx, x, y, 4 + (i % 3) * 1.8, t * 0.5 + b.ph);
  }
}

// ── Scene 22: Electric Cyber Pulse (VIP) ───────────────────────────────────
function drawMatrixCyberScene(ctx, t, W, H, style, seed) {
  const { colors } = style;
  const pack = getPack('matrix-cyber', seed);
  drawSky(ctx, W, H, colors);

  // Vertical falling neon light-bars
  for (let i = 0; i < 18; i += 1) {
    const x = (i + 0.5) * (W / 18);
    const len = 110 + (i % 4) * 55;
    const spd = 85 + (i % 5) * 35;
    const y = ((pack.stars[i].y * H * 1.3 + t * spd) % (H + len + 40)) - len;
    const col = colors.particles[i % colors.particles.length];
    const grad = ctx.createLinearGradient(x, y, x, y + len);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.85, hexToRgba(col, 0.36));
    grad.addColorStop(1, hexToRgba('#ffffff', 0.82));
    ctx.strokeStyle = grad;
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + len);
    ctx.stroke();
  }

  // Subtle pulsing neon ring near top center
  const pulse = 1 + Math.sin(t * 1.8) * 0.08;
  ctx.save();
  ctx.strokeStyle = hexToRgba(colors.accent, 0.28);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(W * 0.5, H * 0.16, 68 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const SCENE_DRAWERS = {
  space: drawSpace,
  lanterns: drawLanternsScene,
  balloons: drawBalloonsScene,
  blossom: drawBlossomScene,
  cake: drawCakeScene,
  neon: drawNeonScene,
  ocean: drawOceanScene,
  fireworks: drawFireworksScene,
  'pastel-clouds': drawPastelCloudsScene,
  'golden-aurora': drawGoldenAuroraScene,
  'disco-sparkle': drawDiscoSparkleScene,
  'tropical-sunset': drawTropicalSunsetScene,
  'butterfly-garden': drawButterflyGardenScene,
  'kawaii-hearts': drawKawaiiHeartsScene,
  'cyber-prism': drawCyberPrismScene,
  'confetti-luxe': drawConfettiLuxeScene,
  'retro-arcade': drawRetroArcadeScene,
  'stadium-lights': drawStadiumLightsScene,
  'midnight-city': drawMidnightCityScene,
  'speed-lines': drawSpeedLinesScene,
  'emerald-crown': drawEmeraldCrownScene,
  'matrix-cyber': drawMatrixCyberScene,
};

export function drawScene(ctx, t, W, H, style = resolveStyle(), seed = 20261211) {
  const fn = SCENE_DRAWERS[style?.scene?.id] || drawSpace;
  fn(ctx, t, W, H, style, seed);
}
