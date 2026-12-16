// Pure black-and-white printable coloring line art (#000000 on #FFFFFF).
// Each subject is drawn in a normalized [-100, 100] coordinate square so it scales
// cleanly to both preview resolution and 200 DPI A4/Letter PDF pages.

function drawAndFill(ctx, drawFn) {
  ctx.beginPath();
  drawFn(ctx);
  ctx.fill();
  ctx.stroke();
}

function circle(ctx, x, y, r, fill = '#ffffff') {
  ctx.fillStyle = fill;
  drawAndFill(ctx, (c) => c.arc(x, y, r, 0, Math.PI * 2));
}

function ellipse(ctx, x, y, rx, ry, rot = 0, fill = '#ffffff') {
  ctx.fillStyle = fill;
  drawAndFill(ctx, (c) => c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2));
}

function roundBox(ctx, x, y, w, h, r = 10, fill = '#ffffff') {
  ctx.fillStyle = fill;
  drawAndFill(ctx, (c) => {
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else c.rect(x, y, w, h);
  });
}

function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
}

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.45);
  ctx.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.55, y - s * 1.15, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 1.15, x + s * 1.1, y - s * 0.35, x, y + s * 0.45);
  ctx.closePath();
}

function smileEyes(ctx, lx, rx, ey, smileY, r = 4.5) {
  circle(ctx, lx, ey, r, '#000000');
  circle(ctx, rx, ey, r, '#000000');
  ctx.beginPath();
  ctx.arc((lx + rx) / 2, smileY, 10, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

const DRAWINGS = {
  elephant(ctx) {
    // Big floppy ears behind head
    ellipse(ctx, -46, -12, 34, 46, -0.18);
    ellipse(ctx, 46, -12, 34, 46, 0.18);
    // Body & legs
    roundBox(ctx, -42, 16, 84, 62, 24);
    roundBox(ctx, -36, 56, 22, 32, 8);
    roundBox(ctx, 14, 56, 22, 32, 8);
    // Head
    circle(ctx, 0, -14, 42);
    // Trunk
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.moveTo(-10, -4);
      c.bezierCurveTo(-14, 34, 18, 44, 28, 28);
      c.bezierCurveTo(32, 22, 24, 16, 18, 22);
      c.bezierCurveTo(14, 28, 6, 20, 8, -4);
      c.closePath();
    });
    // Eyes & cheeks
    circle(ctx, -17, -22, 4.5, '#000000');
    circle(ctx, 17, -22, 4.5, '#000000');
    circle(ctx, -24, -10, 6);
    circle(ctx, 24, -10, 6);
  },

  cat(ctx) {
    // Curled tail
    ctx.beginPath();
    ctx.moveTo(34, 68);
    ctx.bezierCurveTo(86, 66, 88, 10, 60, 12);
    ctx.stroke();
    // Ears
    ctx.fillStyle = '#ffffff';
    [[-34, -48, -46, -86, -8, -62], [34, -48, 46, -86, 8, -62]].forEach(([x1, y1, x2, y2, x3, y3]) => {
      drawAndFill(ctx, (c) => { c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); });
    });
    // Body & collar
    ellipse(ctx, 0, 44, 40, 44);
    circle(ctx, 0, -24, 44);
    ellipse(ctx, 0, 16, 26, 7);
    circle(ctx, 0, 26, 8);
    // Face & whiskers
    circle(ctx, -16, -28, 4.5, '#000000');
    circle(ctx, 16, -28, 4.5, '#000000');
    ellipse(ctx, 0, -18, 5, 3.5, 0, '#000000');
    [[-26, -18, -58, -24], [-26, -12, -60, -12], [26, -18, 58, -24], [26, -12, 60, -12]].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    });
    roundBox(ctx, -26, 70, 18, 16, 8);
    roundBox(ctx, 8, 70, 18, 16, 8);
  },

  panda(ctx) {
    circle(ctx, -34, -56, 16, '#000000');
    circle(ctx, 34, -56, 16, '#000000');
    ellipse(ctx, 0, 42, 46, 44);
    ellipse(ctx, 0, 46, 26, 28);
    // Arms & legs
    ellipse(ctx, -44, 28, 14, 24, 0.4, '#000000');
    ellipse(ctx, 44, 28, 14, 24, -0.4, '#000000');
    ellipse(ctx, -26, 78, 16, 12, 0, '#000000');
    ellipse(ctx, 26, 78, 16, 12, 0, '#000000');
    // Head
    circle(ctx, 0, -22, 44);
    ellipse(ctx, -18, -26, 13, 16, -0.25, '#000000');
    ellipse(ctx, 18, -26, 13, 16, 0.25, '#000000');
    circle(ctx, -16, -28, 4, '#ffffff');
    circle(ctx, 16, -28, 4, '#ffffff');
    ellipse(ctx, 0, -12, 6, 4, 0, '#000000');
    ctx.beginPath(); ctx.arc(0, -8, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  },

  butterfly(ctx) {
    // Antennae
    ctx.beginPath();
    ctx.moveTo(-6, -34); ctx.quadraticCurveTo(-24, -74, -40, -68);
    ctx.moveTo(6, -34); ctx.quadraticCurveTo(24, -74, 40, -68);
    ctx.stroke();
    circle(ctx, -40, -68, 5);
    circle(ctx, 40, -68, 5);
    // Upper & lower wings
    ellipse(ctx, -46, -24, 42, 30, -0.35);
    ellipse(ctx, 46, -24, 42, 30, 0.35);
    ellipse(ctx, -38, 32, 32, 26, 0.3);
    ellipse(ctx, 38, 32, 32, 26, -0.3);
    // Wing patterns to color
    circle(ctx, -48, -24, 15);
    circle(ctx, 48, -24, 15);
    circle(ctx, -38, 32, 11);
    circle(ctx, 38, 32, 11);
    // Body
    ellipse(ctx, 0, 12, 11, 46);
    circle(ctx, 0, -34, 14);
    smileEyes(ctx, -5, 5, -36, -32, 2.5);
  },

  fish(ctx) {
    // Bubbles
    circle(ctx, 68, -44, 10);
    circle(ctx, 82, -68, 7);
    // Top & bottom fins
    ellipse(ctx, -6, -42, 22, 16, -0.2);
    ellipse(ctx, -4, 42, 18, 13, 0.2);
    // Tail fin
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.moveTo(-48, 0);
      c.lineTo(-86, -34);
      c.quadraticCurveTo(-72, 0, -86, 34);
      c.closePath();
    });
    // Body
    ellipse(ctx, 4, 0, 58, 42);
    // Stripes / scales
    ctx.beginPath();
    ctx.arc(20, 0, 32, 1.35 * Math.PI, 0.65 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-8, 0, 26, -0.45 * Math.PI, 0.45 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-28, 0, 22, -0.4 * Math.PI, 0.4 * Math.PI);
    ctx.stroke();
    circle(ctx, 36, -10, 7);
    circle(ctx, 38, -10, 3, '#000000');
    ctx.beginPath(); ctx.arc(44, 12, 10, 0.1 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  },

  owl(ctx) {
    // Branch
    roundBox(ctx, -84, 68, 168, 14, 7);
    // Wings
    ellipse(ctx, -48, 20, 22, 38, 0.2);
    ellipse(ctx, 48, 20, 22, 38, -0.2);
    // Body
    ellipse(ctx, 0, 12, 46, 58);
    // Belly feathers
    ellipse(ctx, 0, 28, 28, 30);
    // Ear tufts
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => { c.moveTo(-36, -40); c.lineTo(-52, -74); c.lineTo(-14, -52); c.closePath(); });
    drawAndFill(ctx, (c) => { c.moveTo(36, -40); c.lineTo(52, -74); c.lineTo(14, -52); c.closePath(); });
    // Big owl eyes
    circle(ctx, -20, -24, 20);
    circle(ctx, 20, -24, 20);
    circle(ctx, -18, -24, 7, '#000000');
    circle(ctx, 18, -24, 7, '#000000');
    // Beak & feet
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => { c.moveTo(-9, -12); c.lineTo(9, -12); c.lineTo(0, 4); c.closePath(); });
    roundBox(ctx, -24, 58, 14, 14, 5);
    roundBox(ctx, 10, 58, 14, 14, 5);
  },

  turtle(ctx) {
    // Flippers & head
    ellipse(ctx, -56, 40, 16, 22, 0.3);
    ellipse(ctx, 44, 42, 16, 22, -0.3);
    circle(ctx, 64, -4, 24);
    circle(ctx, 72, -10, 4, '#000000');
    ctx.beginPath(); ctx.arc(70, 4, 8, 0.1 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    // Tail
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => { c.moveTo(-64, 18); c.lineTo(-90, 24); c.lineTo(-64, 34); c.closePath(); });
    // Dome shell
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.arc(-4, 20, 62, Math.PI, 0);
      c.closePath();
    });
    roundBox(ctx, -70, 16, 132, 16, 8);
    // Shell hexagons / spots
    circle(ctx, -4, -14, 15);
    circle(ctx, -36, -2, 12);
    circle(ctx, 28, -2, 12);
  },

  bunny(ctx) {
    // Long ears
    ellipse(ctx, -22, -56, 13, 38, -0.15);
    ellipse(ctx, 22, -56, 13, 38, 0.15);
    ellipse(ctx, -22, -54, 6, 24, -0.15);
    ellipse(ctx, 22, -54, 6, 24, 0.15);
    // Fluffy tail
    circle(ctx, 46, 56, 14);
    // Body & feet
    ellipse(ctx, 0, 44, 38, 42);
    ellipse(ctx, 0, 48, 22, 26);
    roundBox(ctx, -32, 72, 22, 16, 8);
    roundBox(ctx, 10, 72, 22, 16, 8);
    // Head
    circle(ctx, 0, -6, 38);
    smileEyes(ctx, -14, 14, -10, -2, 4.5);
    // Carrot beside bunny
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.moveTo(-76, 32); c.lineTo(-50, 32); c.lineTo(-63, 84); c.closePath();
    });
    ellipse(ctx, -63, 24, 8, 12);
  },

  rocket(ctx) {
    // Background stars
    ctx.fillStyle = '#ffffff';
    [[-64, -52, 14], [64, -46, 12], [-66, 38, 11]].forEach(([sx, sy, sr]) => {
      starPath(ctx, sx, sy, sr); ctx.fill(); ctx.stroke();
    });
    // Flame
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.moveTo(-18, 48);
      c.quadraticCurveTo(0, 96, 18, 48);
      c.closePath();
    });
    // Fins
    drawAndFill(ctx, (c) => { c.moveTo(-26, 10); c.lineTo(-56, 54); c.lineTo(-22, 46); c.closePath(); });
    drawAndFill(ctx, (c) => { c.moveTo(26, 10); c.lineTo(56, 54); c.lineTo(22, 46); c.closePath(); });
    // Rocket nose & body
    drawAndFill(ctx, (c) => {
      c.moveTo(0, -86);
      c.bezierCurveTo(36, -46, 34, 18, 24, 50);
      c.lineTo(-24, 50);
      c.bezierCurveTo(-34, 18, -36, -46, 0, -86);
      c.closePath();
    });
    // Nose band & porthole
    ctx.beginPath(); ctx.moveTo(-26, -34); ctx.quadraticCurveTo(0, -24, 26, -34); ctx.stroke();
    circle(ctx, 0, 2, 18);
    circle(ctx, 0, 2, 10);
  },

  saturn(ctx) {
    [[-68, -54, 13], [66, -50, 11], [62, 56, 13], [-60, 58, 10]].forEach(([sx, sy, sr]) => {
      ctx.fillStyle = '#ffffff';
      starPath(ctx, sx, sy, sr); ctx.fill(); ctx.stroke();
    });
    circle(ctx, 0, 0, 48);
    // Cute planet face & crater spots
    circle(ctx, -20, -20, 8);
    circle(ctx, 22, -16, 6);
    smileEyes(ctx, -14, 14, -4, 4, 4);
    // Ring across front
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.ellipse(0, 4, 88, 24, -0.3, -0.15, Math.PI + 0.15);
      c.ellipse(0, 4, 68, 14, -0.3, Math.PI + 0.15, -0.15, true);
      c.closePath();
    });
  },

  astronaut(ctx) {
    // Backpack & body
    roundBox(ctx, -44, 6, 88, 50, 14);
    roundBox(ctx, -32, 12, 64, 52, 18);
    // Arms & legs
    roundBox(ctx, -60, 14, 24, 18, 9);
    roundBox(ctx, 36, 14, 24, 18, 9);
    roundBox(ctx, -28, 60, 22, 26, 8);
    roundBox(ctx, 6, 60, 22, 26, 8);
    // Helmet & visor
    circle(ctx, 0, -28, 42);
    roundBox(ctx, -28, -48, 56, 36, 14);
    smileEyes(ctx, -12, 12, -34, -24, 4);
    // Chest badge
    roundBox(ctx, -14, 26, 28, 18, 5);
  },

  ufo(ctx) {
    [[-68, -48, 12], [68, -48, 12]].forEach(([sx, sy, sr]) => {
      ctx.fillStyle = '#ffffff'; starPath(ctx, sx, sy, sr); ctx.fill(); ctx.stroke();
    });
    // Light beam
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => { c.moveTo(-26, 18); c.lineTo(26, 18); c.lineTo(54, 82); c.lineTo(-54, 82); c.closePath(); });
    // Glass dome & cute alien
    circle(ctx, 0, -26, 36);
    circle(ctx, 0, -24, 16);
    circle(ctx, -6, -26, 3, '#000000');
    circle(ctx, 6, -26, 3, '#000000');
    // Saucer body & lights
    ellipse(ctx, 0, 4, 80, 24);
    [-46, -16, 16, 46].forEach((lx) => circle(ctx, lx, 6, 8));
  },

  bronto(ctx) {
    // Spots on grass
    roundBox(ctx, -84, 72, 168, 12, 6);
    // Long neck + tail + body
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.moveTo(-48, 40);
      c.quadraticCurveTo(-90, 48, -86, 22);
      c.quadraticCurveTo(-56, 26, -42, 12);
      c.bezierCurveTo(-18, -12, 18, -6, 30, 8);
      c.bezierCurveTo(38, -28, 34, -64, 48, -74);
      c.bezierCurveTo(72, -80, 82, -52, 60, -42);
      c.bezierCurveTo(50, -24, 52, 18, 44, 46);
      c.closePath();
    });
    // Legs
    roundBox(ctx, -36, 42, 20, 32, 8);
    roundBox(ctx, 14, 42, 20, 32, 8);
    // Spots & smile
    circle(ctx, -14, 20, 10);
    circle(ctx, 10, 24, 7);
    circle(ctx, 56, -62, 4, '#000000');
    ctx.beginPath(); ctx.arc(58, -50, 8, 0.1 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  },

  dino_egg(ctx) {
    // Egg lower shell with zig-zag crack
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.ellipse(0, 18, 54, 64, 0, -0.1, Math.PI + 0.1);
      c.lineTo(-54, 16);
      c.lineTo(-32, 0);
      c.lineTo(-10, 20);
      c.lineTo(12, -2);
      c.lineTo(34, 18);
      c.lineTo(54, 14);
      c.closePath();
    });
    circle(ctx, -24, 44, 10);
    circle(ctx, 20, 48, 12);
    // Cute baby dino head peeking out
    circle(ctx, 0, -32, 34);
    smileEyes(ctx, -12, 12, -36, -24, 4);
    // Spikes on top
    [-12, 0, 12].forEach((dx) => circle(ctx, dx, -68, 7));
  },

  sun_moon(ctx) {
    // Smiling sun top-left
    for (let i = 0; i < 10; i += 1) {
      const a = (i * Math.PI * 2) / 10;
      ctx.beginPath();
      ctx.moveTo(-34 + Math.cos(a) * 34, -28 + Math.sin(a) * 34);
      ctx.lineTo(-34 + Math.cos(a) * 48, -28 + Math.sin(a) * 48);
      ctx.stroke();
    }
    circle(ctx, -34, -28, 30);
    smileEyes(ctx, -44, -24, -32, -24, 3);
    // Crescent moon bottom-right
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.arc(38, 28, 38, 0.35 * Math.PI, 1.65 * Math.PI);
      c.quadraticCurveTo(18, 28, 38, 62);
      c.closePath();
    });
    [[-54, 48, 13], [46, -52, 13]].forEach(([sx, sy, sr]) => {
      ctx.fillStyle = '#ffffff'; starPath(ctx, sx, sy, sr); ctx.fill(); ctx.stroke();
    });
  },

  rainbow(ctx) {
    // 4 big rainbow arcs to color
    [82, 66, 50, 34].forEach((rad) => {
      ctx.beginPath();
      ctx.arc(0, 34, rad, Math.PI, 0);
      ctx.stroke();
    });
    // Fluffy clouds at both ends
    [[-56, 36], [56, 36]].forEach(([cx, cy]) => {
      circle(ctx, cx - 18, cy + 6, 18);
      circle(ctx, cx + 18, cy + 6, 18);
      circle(ctx, cx, cy - 8, 24);
      roundBox(ctx, cx - 28, cy + 2, 56, 22, 10);
    });
  },

  car(ctx) {
    // Car cabin & body
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.moveTo(-54, 4);
      c.lineTo(-34, -40);
      c.lineTo(30, -40);
      c.lineTo(52, 4);
      c.closePath();
    });
    roundBox(ctx, -82, 2, 164, 46, 18);
    // Windows
    roundBox(ctx, -40, -32, 34, 28, 6);
    roundBox(ctx, 4, -32, 34, 28, 6);
    // Headlights
    circle(ctx, -72, 22, 8);
    circle(ctx, 72, 22, 8);
    // Wheels
    circle(ctx, -46, 50, 22);
    circle(ctx, -46, 50, 10);
    circle(ctx, 46, 50, 22);
    circle(ctx, 46, 50, 10);
  },

  train(ctx) {
    // Smoke puffs
    circle(ctx, 46, -68, 12);
    circle(ctx, 26, -78, 15);
    // Funnel & cab & boiler
    roundBox(ctx, 36, -52, 20, 34, 6);
    roundBox(ctx, -74, -46, 56, 84, 10);
    roundBox(ctx, -20, -14, 92, 52, 14);
    roundBox(ctx, -62, -34, 32, 30, 6);
    // Wheels & rail
    circle(ctx, -46, 46, 20);
    circle(ctx, 10, 46, 16);
    circle(ctx, 50, 46, 16);
    ctx.beginPath(); ctx.moveTo(-86, 68); ctx.lineTo(86, 68); ctx.stroke();
  },

  boat(ctx) {
    // Sails
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -76); ctx.lineTo(0, 20); ctx.stroke();
    drawAndFill(ctx, (c) => { c.moveTo(0, -74); c.lineTo(54, 12); c.lineTo(0, 12); c.closePath(); });
    drawAndFill(ctx, (c) => { c.moveTo(-6, -56); c.lineTo(-48, 12); c.lineTo(-6, 12); c.closePath(); });
    // Hull
    drawAndFill(ctx, (c) => { c.moveTo(-76, 18); c.lineTo(76, 18); c.lineTo(52, 56); c.lineTo(-52, 56); c.closePath(); });
    [-26, 0, 26].forEach((px) => circle(ctx, px, 36, 7));
    // Waves
    ctx.beginPath();
    ctx.moveTo(-84, 68);
    for (let x = -84; x < 84; x += 28) ctx.quadraticCurveTo(x + 14, 58, x + 28, 68);
    ctx.stroke();
  },

  airplane(ctx) {
    circle(ctx, -60, -56, 16);
    circle(ctx, -40, -60, 20);
    circle(ctx, 64, 56, 18);
    // Wings
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => { c.moveTo(-14, -6); c.lineTo(-34, -68); c.lineTo(4, -68); c.lineTo(18, -6); c.closePath(); });
    drawAndFill(ctx, (c) => { c.moveTo(-14, 14); c.lineTo(-34, 72); c.lineTo(4, 72); c.lineTo(18, 14); c.closePath(); });
    // Tail fin
    drawAndFill(ctx, (c) => { c.moveTo(-58, -6); c.lineTo(-82, -42); c.lineTo(-50, -42); c.lineTo(-38, -6); c.closePath(); });
    // Fuselage
    ellipse(ctx, 4, 4, 74, 22);
    [-26, -2, 22].forEach((wx) => circle(ctx, wx, 2, 7));
    ctx.beginPath(); ctx.arc(54, 4, 16, -0.45 * Math.PI, 0.45 * Math.PI); ctx.stroke();
  },

  cupcake(ctx) {
    // Cherry on top
    circle(ctx, 0, -62, 13);
    ctx.beginPath(); ctx.moveTo(0, -75); ctx.quadraticCurveTo(10, -88, 22, -84); ctx.stroke();
    // Swirled frosting puffs
    ellipse(ctx, 0, -34, 34, 20);
    ellipse(ctx, 0, -14, 52, 22);
    ellipse(ctx, 0, 6, 66, 22);
    // Cupcake wrapper + stripes
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => { c.moveTo(-58, 14); c.lineTo(58, 14); c.lineTo(40, 76); c.lineTo(-40, 76); c.closePath(); });
    [-24, 0, 24].forEach((sx) => {
      ctx.beginPath(); ctx.moveTo(sx * 1.3, 16); ctx.lineTo(sx, 74); ctx.stroke();
    });
  },

  icecream(ctx) {
    // Cone
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => { c.moveTo(-42, 6); c.lineTo(42, 6); c.lineTo(0, 86); c.closePath(); });
    ctx.beginPath(); ctx.moveTo(-28, 30); ctx.lineTo(28, 30); ctx.moveTo(-16, 54); ctx.lineTo(16, 54); ctx.stroke();
    // Scoops & cherry
    circle(ctx, -22, -4, 28);
    circle(ctx, 22, -4, 28);
    circle(ctx, 0, -36, 30);
    circle(ctx, 0, -72, 11);
  },

  cake(ctx) {
    roundBox(ctx, -74, 62, 148, 14, 7);
    roundBox(ctx, -64, 16, 128, 46, 12);
    roundBox(ctx, -44, -26, 88, 42, 12);
    // Frosting scallop
    ctx.beginPath();
    ctx.moveTo(-44, -10);
    for (let x = -44; x < 44; x += 22) ctx.quadraticCurveTo(x + 11, 2, x + 22, -10);
    ctx.stroke();
    // Candles
    [-24, 0, 24].forEach((cx0) => {
      roundBox(ctx, cx0 - 5, -54, 10, 28, 3);
      ellipse(ctx, cx0, -68, 6, 11);
    });
  },

  house(ctx) {
    roundBox(ctx, 36, -68, 18, 34, 4);
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => { c.moveTo(-76, -10); c.lineTo(0, -74); c.lineTo(76, -10); c.closePath(); });
    roundBox(ctx, -58, -10, 116, 82, 8);
    roundBox(ctx, -18, 22, 36, 50, 8);
    circle(ctx, 10, 48, 3.5, '#000000');
    roundBox(ctx, -46, 10, 22, 22, 4);
    roundBox(ctx, 24, 10, 22, 22, 4);
  },

  apple(ctx) {
    ellipse(ctx, 20, -64, 22, 11, -0.45);
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.quadraticCurveTo(-2, -68, 10, -76); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.moveTo(0, -40);
      c.bezierCurveTo(-56, -54, -74, 14, -42, 58);
      c.bezierCurveTo(-22, 82, -6, 68, 0, 62);
      c.bezierCurveTo(6, 68, 22, 82, 42, 58);
      c.bezierCurveTo(74, 14, 56, -54, 0, -40);
      c.closePath();
    });
    smileEyes(ctx, -16, 16, 2, 14, 4);
  },

  balloons(ctx) {
    ctx.beginPath();
    ctx.moveTo(-36, 22); ctx.quadraticCurveTo(-22, 60, -2, 82);
    ctx.moveTo(36, 22); ctx.quadraticCurveTo(22, 60, -2, 82);
    ctx.moveTo(0, 6); ctx.lineTo(-2, 82);
    ctx.stroke();
    ellipse(ctx, -36, -18, 30, 38, -0.18);
    ellipse(ctx, 36, -18, 30, 38, 0.18);
    ellipse(ctx, 0, -34, 32, 40, 0);
  },

  flower(ctx) {
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, 84); ctx.stroke();
    ellipse(ctx, -26, 52, 22, 11, -0.45);
    ellipse(ctx, 26, 58, 22, 11, 0.45);
    for (let k = 0; k < 6; k += 1) {
      const a = (k * Math.PI) / 3;
      ellipse(ctx, Math.cos(a) * 34, -22 + Math.sin(a) * 34, 24, 24, a);
    }
    circle(ctx, 0, -22, 24);
    smileEyes(ctx, -8, 8, -26, -18, 3.5);
  },

  trophy(ctx) {
    // Handles
    circle(ctx, -48, -22, 24);
    circle(ctx, 48, -22, 24);
    // Cup & pedestal
    ctx.fillStyle = '#ffffff';
    drawAndFill(ctx, (c) => {
      c.moveTo(-48, -56);
      c.lineTo(48, -56);
      c.bezierCurveTo(46, 12, 14, 22, 14, 36);
      c.lineTo(-14, 36);
      c.bezierCurveTo(-14, 22, -46, 12, -48, -56);
      c.closePath();
    });
    roundBox(ctx, -26, 36, 52, 14, 6);
    roundBox(ctx, -40, 50, 80, 22, 8);
    ctx.fillStyle = '#ffffff';
    starPath(ctx, 0, -18, 20);
    ctx.fill();
    ctx.stroke();
  },
};

export function drawIllustration(ctx, subject, box, strokeScale = 1.15) {
  const fn = DRAWINGS[subject] || DRAWINGS.elephant;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const scale = Math.min(box.w, box.h) / 210;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#000000';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = Math.max(2.6, 4.2 * strokeScale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  fn(ctx);
  ctx.restore();
}

export function drawCountGrid(ctx, count, shape, box, strokeScale = 1.15) {
  const cols = count <= 5 ? 3 : 3;
  const rows = Math.ceil(count / cols);
  const cellW = box.w / cols;
  const cellH = box.h / rows;
  const rad = Math.min(cellW, cellH) * 0.34;

  ctx.save();
  ctx.strokeStyle = '#000000';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, 5.5 * strokeScale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < count; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const itemsInRow = row === rows - 1 ? count - row * cols : cols;
    const rowOffset = ((cols - itemsInRow) * cellW) / 2;
    const x = box.x + rowOffset + (col + 0.5) * cellW;
    const y = box.y + (row + 0.5) * cellH;
    if (shape === 'heart') heartPath(ctx, x, y, rad);
    else starPath(ctx, x, y, rad);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
