// Original procedural "Space Birthday" background. Deterministic for a given time t,
// so the live preview and the cached 30-second render match frame for frame.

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

const rand = mulberry32(20261211);
const STAR_LAYERS = [
  { count: 140, size: [0.6, 1.4], speed: 4, alpha: 0.55 },
  { count: 70, size: [1.2, 2.2], speed: 9, alpha: 0.8 },
  { count: 22, size: [2.0, 3.2], speed: 16, alpha: 1 },
].map((layer) => ({
  ...layer,
  stars: Array.from({ length: layer.count }, () => ({
    x: rand(),
    y: rand(),
    r: layer.size[0] + rand() * (layer.size[1] - layer.size[0]),
    tw: 0.6 + rand() * 2.2,
    ph: rand() * Math.PI * 2,
  })),
}));

const CONFETTI_COLORS = ['#ffd166', '#ef476f', '#06d6a0', '#8ecae6', '#f4a261', '#c77dff'];
const CONFETTI = Array.from({ length: 34 }, () => ({
  x: rand(),
  y: rand(),
  s: 5 + rand() * 7,
  spin: (rand() - 0.5) * 2.4,
  fall: 14 + rand() * 22,
  sway: 10 + rand() * 18,
  ph: rand() * Math.PI * 2,
  c: CONFETTI_COLORS[Math.floor(rand() * CONFETTI_COLORS.length)],
}));

const SHOOTING = [2.5, 10.5, 17.8, 26.2].map((start, i) => ({
  start,
  x: 0.15 + ((i * 0.27) % 0.6),
  y: 0.06 + (i % 2) * 0.08,
}));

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

function drawPlanet(ctx, W, H, t) {
  const cx = W * 0.82;
  const cy = H * 0.8 + Math.sin(t * 0.35) * 10;
  const r = W * 0.17;
  const tilt = -0.32 + Math.sin(t * 0.18) * 0.05;

  // back half of the ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.strokeStyle = 'rgba(255, 214, 165, 0.55)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.45, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#ffb4a2');
  g.addColorStop(0.55, '#e5989b');
  g.addColorStop(1, '#6d597a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // bands
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + i * r * 0.36 + Math.sin(t * 0.4 + i) * 2, r * 1.2, r * 0.07, tilt, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // front half of the ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.85)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.45, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawMoon(ctx, W, H, t) {
  const cx = W * 0.12;
  const cy = H * 0.085 + Math.sin(t * 0.3 + 1) * 5;
  const r = W * 0.06;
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

function drawRocket(ctx, W, H, t) {
  // drifts across the lower band so it never covers the centre text block
  const p = t / 30;
  const x = W * (-0.12 + p * 1.0);
  const y = H * 0.93 - Math.sin(p * Math.PI) * H * 0.07 + Math.sin(t * 2.1) * 4;
  const angle = -0.35 + Math.cos(p * Math.PI) * 0.25;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  const s = 1.15;
  ctx.scale(s, s);

  // flame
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

  // fins
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(-14, 10); ctx.lineTo(-28, 34); ctx.lineTo(-12, 28); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, 10); ctx.lineTo(28, 34); ctx.lineTo(12, 28); ctx.closePath(); ctx.fill();

  // body
  const bg = ctx.createLinearGradient(-16, 0, 16, 0);
  bg.addColorStop(0, '#dee2e6');
  bg.addColorStop(0.5, '#ffffff');
  bg.addColorStop(1, '#adb5bd');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.bezierCurveTo(20, -24, 18, 14, 13, 30);
  ctx.lineTo(-13, 30);
  ctx.bezierCurveTo(-18, 14, -20, -24, 0, -44);
  ctx.closePath();
  ctx.fill();

  // window
  ctx.fillStyle = '#118ab2';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -8, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawSpace(ctx, t, W, H) {
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0b1033');
  sky.addColorStop(0.55, '#24124d');
  sky.addColorStop(1, '#4b1b5f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // drifting nebulae
  const nebulae = [
    { x: 0.25 + Math.sin(t * 0.05) * 0.05, y: 0.32, r: 0.55, c: 'rgba(199,125,255,0.20)' },
    { x: 0.8 + Math.cos(t * 0.04) * 0.04, y: 0.5, r: 0.5, c: 'rgba(6,214,160,0.10)' },
    { x: 0.45, y: 0.78 + Math.sin(t * 0.06) * 0.03, r: 0.6, c: 'rgba(239,71,111,0.14)' },
  ];
  nebulae.forEach((n) => {
    const g = ctx.createRadialGradient(n.x * W, n.y * H, 0, n.x * W, n.y * H, n.r * W);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });

  // parallax star field
  STAR_LAYERS.forEach((layer) => {
    layer.stars.forEach((s) => {
      const y = ((s.y * H + t * layer.speed) % H + H) % H;
      const tw = 0.55 + 0.45 * Math.sin(t * s.tw + s.ph);
      ctx.fillStyle = `rgba(255,255,255,${(layer.alpha * tw).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x * W, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // shooting stars
  SHOOTING.forEach((sh) => {
    const p = (t - sh.start) / 0.9;
    if (p < 0 || p > 1) return;
    const sx = sh.x * W + p * W * 0.35;
    const sy = sh.y * H + p * H * 0.12;
    const g = ctx.createLinearGradient(sx, sy, sx - 120, sy - 42);
    g.addColorStop(0, `rgba(255,255,255,${(1 - p).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 120, sy - 42);
    ctx.stroke();
  });

  drawMoon(ctx, W, H, t);
  drawPlanet(ctx, W, H, t);

  // star-shaped confetti
  CONFETTI.forEach((c) => {
    const y = ((c.y * H + t * c.fall) % (H + 40) + H + 40) % (H + 40) - 20;
    const x = c.x * W + Math.sin(t * 0.8 + c.ph) * c.sway;
    ctx.fillStyle = c.c;
    ctx.globalAlpha = 0.75;
    drawStar5(ctx, x, y, c.s, c.ph + t * c.spin);
    ctx.globalAlpha = 1;
  });

  drawRocket(ctx, W, H, t);
}
