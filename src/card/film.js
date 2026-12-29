// The card as a ten second film: the evening rushes by, the lights open one after another, and the names shine at the end.
// It is made on the person's own phone. Nothing is uploaded, and the names stay on the phone.
import { ALL_FORMATS, BufferSource, BufferTarget, CanvasSource, EncodedAudioPacketSource, EncodedPacketSink, Input, Mp4OutputFormat, Output } from 'mediabunny';
import { h264Format } from '../services/videoFormat.js';
import { loadColoringFonts } from '../coloring/pageRenderer.js';
import { eventById } from './events.js';
import { clamp, COLOURS, dot, fairyLights, firework, H, hill, loadFamily, noise, ornament, out, place, PLACE, rgba, shiningTitle, topStar, treeLand, treeSky, W, WATER, write } from './scene.js';
import { say } from './words.js';

const SOUNDS = import.meta.glob('./film-*.m4a', { eager: true, query: '?url', import: 'default' });
// Both sides divide by 64, which every phone's video chip accepts.
export const FILM = { width: 768, height: 960, fps: 30, seconds: 10, bitrate: 3_000_000 };
const TAU = Math.PI * 2, BEATS = [2.55, 3.15, 3.7, 4.2, 4.68, 5.14, 5.6], TITLE = 6.35;

const ease = (t, a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const three = (a, b, c, n) => (n < 0.5 ? mix(a, b, n * 2) : mix(b, c, n * 2 - 1));
// The music has seven bursts. Any other number of lights is spread over the same bars.
const beat = (i, n) => { if (n <= 1) return BEATS[0]; const x = i / (n - 1) * 6, k = Math.min(5, Math.floor(x)); return BEATS[k] + (BEATS[k + 1] - BEATS[k]) * (x - k); };
const FAR = [[230, 330, 84, 5.95, 2], [840, 300, 92, 6.3, 0], [90, 250, 70, 6.75, 3], [990, 400, 76, 7.15, 4], [330, 560, 66, 7.55, 1], [760, 590, 66, 7.95, 2], [60, 560, 70, 8.35, 0], [1010, 250, 74, 8.75, 3], [540, 400, 70, 9.15, 4]];

export function createFilm(canvas, img, card) {
  const event = eventById(card.event), sky = event.scene === 'sky', scale = canvas.width / W, ctx = canvas.getContext('2d', { alpha: false }), n = card.lights.length;
  const sheet = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale); const g = c.getContext('2d'); g.scale(scale, scale); return g; };
  const times = card.lights.map((_, i) => beat(i, n)), soft = Math.min(1, 7 / Math.max(1, n)) ** 1.5;
  const lit = sheet(); let done = 0;
  const night = sky ? null : sheet(), land = sky ? null : sheet();
  if (!sky) { treeSky(night); treeLand(land); }
  const title = sheet(); shiningTitle(title, card, 1);
  const clouds = ['#ffd7a0', '#ff8f78'].map(c => { const g = sheet(600, 110); for (let i = 0; i < 9; i += 1) { const u = (i / 8 - 0.5) * 2, r = 100 * (0.5 - 0.24 * Math.abs(u)); g.save(); g.translate(300 + u * 150, 55 + Math.sin(i * 2.1) * 8); g.scale(2.5, 0.5); const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, rgba(c, 0.6)); f.addColorStop(1, rgba(c, 0)); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore(); } return g.canvas; });
  const tall = 720 * img.naturalHeight / img.naturalWidth;
  const hello = card.from ? say(card.lang, 'got_n', card.from) : say(card.lang, 'got'), whom = card.to ? say(card.lang, 'for_n', card.to) : '';
  const plain = () => { ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };

  function far(x, y, r, p, colour) {
    if (p <= 0 || p >= 1) return;
    const grow = out(p), fade = (1 - p) ** 1.3; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade * 0.35; dot(ctx, colour, x, y, r * 2.6);
    for (let i = 0; i < 26; i += 1) { const a = i / 26 * TAU, q = 0.8 + 0.2 * noise(i + x); ctx.globalAlpha = fade * 0.9; dot(ctx, i % 4 ? colour : '#fff1cf', x + Math.cos(a) * r * grow * q, y + Math.sin(a) * r * grow * q + p * p * 34, 17 * (1 - p * 0.4)); }
    plain();
  }
  function lights(t) {
    const one = sky ? firework : ornament, whole = i => t >= times[i] + 0.66;
    for (; done < n && whole(done); done += 1) one(lit, card.lights[done], done, 1);
    if (sky) ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(lit.canvas, 0, 0, W, H); plain();
    for (let i = done; i < n; i += 1) { const p = t - times[i] + 0.36; if (p > 0) one(ctx, card.lights[i], i, Math.min(1, p), soft); }
    if (!sky) return;
    // Sparks keep drifting down from every open light.
    const each = Math.max(2, Math.round(60 / Math.max(7, n)));
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < done; i += 1) {
      const l = card.lights[i], [x, y] = place('sky', l), age = t - times[i] - 0.64;
      ctx.globalAlpha = 0.1 + 0.1 * Math.sin(t * 4 + i * 1.7); dot(ctx, COLOURS[l.colour], x, y, 430);
      for (let k = 0; k < each; k += 1) { const u = (age * 0.45 + noise(k + i * 13)) % 1, a = noise(k + i * 7) * TAU; ctx.globalAlpha = (1 - u) * 0.75; dot(ctx, COLOURS[l.colour], x + Math.cos(a) * 105 + Math.sin(u * 6 + k) * 7, y + Math.sin(a) * 95 + u * u * 150, 14 * (1 - u * 0.5)); }
    }
    plain();
  }

  // Frames are drawn in order, from the first to the last.
  return function seek(t) {
    const dark = ease(t, 0.15, 2.5), fast = 1 - ease(t, 1.7, 2.9), low = sky ? WATER : 930, base = sky ? 1120 : 1080;
    const zoom = 1 + 0.075 * (1 - ease(t, 0, 6.6)) + 0.012 * Math.sin(Math.max(0, t - 6.6) * 0.8);
    ctx.setTransform(scale, 0, 0, scale, 0, 0); plain(); ctx.translate(540, base); ctx.scale(zoom, zoom); ctx.translate(-540, -base);
    const air = ctx.createLinearGradient(0, 0, 0, low);
    air.addColorStop(0, three('#1c6f8c', '#143a55', '#03141c', dark)); air.addColorStop(0.5, three('#e9a06a', '#4a4a6a', '#052631', dark)); air.addColorStop(0.8, three('#ff9a5c', '#a85a5c', '#0c4f4c', dark)); air.addColorStop(1, three('#ffd98a', '#f08a50', '#d79a55', dark));
    ctx.fillStyle = air; ctx.fillRect(-60, -120, W + 120, H + 200);
    const sunX = sky ? 700 : 880, sunY = 610 + ease(t, 0, 1.35) * 330, sun = 1 - ease(t, 0.9, 1.6);
    if (sun > 0) {
      ctx.globalAlpha = sun;
      for (const [r, c, k] of [[640, '#ffb566', 0.75], [300, '#ffe3a1', 0.9]]) { const g = ctx.createRadialGradient(sunX, sunY, 40, sunX, sunY, r); g.addColorStop(0, rgba(c, k)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.fillRect(sunX - r, sunY - r, r * 2, r * 2); }
      ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(sunX, sunY, 62, 0, TAU); ctx.fill(); plain();
    }
    if (!sky) { ctx.globalAlpha = ease(t, 1.1, 2.7); ctx.drawImage(night.canvas, -30 + Math.sin(t * 0.8) * 14, -60, W + 60, H + 60); plain(); }
    // The stars wheel round and leave trails while the evening runs.
    const spin = 0.62 * (1 - (1 - clamp(t / 3.1, 0, 1)) ** 2) + t * 0.004, trail = 0.17 * fast * ease(t, 0.7, 1.4), shown = ease(dark, 0.5, 1) * (sky ? 1 : 1 - ease(t, 2.3, 3.2));
    if (shown > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 230; i += 1) {
        const r = 140 + noise(i + 3) * 1000, a = noise(i + 400) * TAU + spin, x = 540 + Math.cos(a) * r, y = 720 + Math.sin(a) * r;
        if (y > 850 || y < -30 || x < -40 || x > 1120) continue;
        const b = (0.25 + noise(i) * 0.75) * shown * clamp((850 - y) / 160, 0, 1) * (0.85 + 0.15 * Math.sin(t * 5 + i)); if (b < 0.02) continue;
        if (trail > 0.004) { ctx.globalAlpha = b * 0.55; ctx.strokeStyle = i % 5 ? '#fff1cf' : '#35dcf0'; ctx.lineWidth = 1.6 + noise(i + 60) * 1.6; ctx.beginPath(); ctx.arc(540, 720, r, a - trail, a); ctx.stroke(); }
        ctx.globalAlpha = b; dot(ctx, i % 5 ? '#fff1cf' : '#35dcf0', x, y, 7 + noise(i + 60) ** 5 * 26);
      }
      plain();
    }
    if (t < 2.3) { ctx.globalAlpha = 0.75 * (1 - ease(t, 1.2, 2.3)); for (let i = 0; i < 9; i += 1) { const s = (190 + noise(i + 5) * 150) / 100, x = (noise(i + 31) * 1700 + t * (520 + noise(i) * 420)) % 1900 - 400; ctx.drawImage(clouds[i % 2 ? 0 : 1], x - 300 * s, 250 + noise(i + 77) * 430 - 55 * s, 600 * s, 110 * s); } plain(); }

    if (sky) {
      hill(ctx, [800, 742, 818, 760, 836, 770, 806], three('#b7605a', '#4a4456', '#0b4a48', dark)); hill(ctx, [858, 832, 868, 846, 872, 836, 862], three('#5d3a4c', '#26303f', '#062c30', dark));
      for (let i = 0; i < 26; i += 1) {
        const x = 14 + i * 42 + noise(i) * 14, w = 24 + noise(i + 5) * 20, h = 22 + noise(i + 11) * 40, y = WATER - h, on = noise(i + 21) > 0.2 ? ease(t, 1 + noise(i + 44) * 1.35, 1.12 + noise(i + 44) * 1.35) : 0;
        ctx.fillStyle = mix('#33283a', '#041f25', dark); ctx.beginPath(); ctx.moveTo(x, WATER); ctx.lineTo(x, y); ctx.lineTo(x + w / 2, y - 15); ctx.lineTo(x + w, y); ctx.lineTo(x + w, WATER); ctx.fill();
        if (on) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.95 * on; dot(ctx, '#ffc94d', x + w / 2, y + 12, 56 - on * 26); plain(); }
      }
      for (const [x, y, r, s, c] of FAR) far(x, y, r * 1.5, (t - s) / 1.5, COLOURS[c]);
      lights(t);
      // The lake holds the whole sky upside down.
      const wy = 1120 + (WATER - 1120) * zoom, deep = 250; ctx.save(); ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.fillStyle = '#04222a'; ctx.fillRect(0, wy, W, H - wy);
      for (let i = 0; i < 40; i += 1) { const u = i / 40, from = wy - 4 - u * 640 * zoom, sway = Math.sin(i * 1.2 + t * 1.7 + t * fast * 5) * (2 + u * 13); ctx.globalAlpha = 0.84 - u * 0.3; ctx.drawImage(canvas, 0, Math.max(0, from - 16) * scale, canvas.width, 16 * scale, sway - 14, wy + u * deep * zoom, W + 28, deep * zoom / 40 + 1); }
      ctx.restore(); plain();
      const shade = ctx.createLinearGradient(0, WATER, 0, WATER + deep); shade.addColorStop(0, 'rgba(2,24,30,.05)'); shade.addColorStop(1, `rgba(2,24,30,${0.25 + 0.37 * dark})`); ctx.fillStyle = shade; ctx.fillRect(-60, WATER, W + 120, deep);
      hill(ctx, [1140, 1096, 1078, 1070, 1078, 1096, 1140], mix('#2f7a4c', '#0d5a48', dark)); const ground = mix('#23663f', '#0a4639', dark); hill(ctx, [1158, 1118, 1100, 1092, 1100, 1118, 1158], ground); ctx.fillRect(-60, 1300, W + 120, 150);
    } else {
      ctx.drawImage(land.canvas, 0, 0, W, H);
      const warm = 0.42 * (1 - ease(t, 0.6, 2.2)); if (warm > 0) { ctx.globalAlpha = warm; ctx.fillStyle = '#ff9a5c'; ctx.fillRect(-60, 868, W + 120, 600); plain(); }
      fairyLights(ctx, ease(t, 1.5, 2.5), t); lights(t); topStar(ctx, ease(t, TITLE - 0.25, TITLE + 0.2), t);
    }

    // The family gives a small hop with every light.
    let hop = 0; for (const b of [...times, TITLE, TITLE + 0.35, TITLE + 0.7]) { const u = (t - b) / 0.32; if (u > 0 && u < 1) hop = Math.max(hop, Math.sin(u * Math.PI) * (b >= TITLE ? 1 : 0.45)); }
    const squash = 1 + hop * 0.022;
    ctx.fillStyle = sky ? 'rgba(2,20,24,.42)' : 'rgba(28,82,108,.28)'; ctx.beginPath(); ctx.ellipse(540, 1120, 350, 24, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(540, 745 + tall - hop * 13); ctx.scale(2 - squash, squash); ctx.drawImage(img, -360, -tall, 720, tall); ctx.restore();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!sky) { ctx.fillStyle = '#fff'; const fall = t + 2.2 * (1 - (1 - clamp(t / 3, 0, 1)) ** 2); for (let i = 0; i < 120; i += 1) { const deep = noise(i + 7); ctx.globalAlpha = (0.35 + deep * 0.6) * (0.4 + 0.6 * dark); ctx.beginPath(); ctx.arc((noise(i + 90) * W + Math.sin(t * 0.7 + i) * 24 + W) % W, (noise(i) * H + fall * (60 + deep * 110)) % (H + 20) - 10, 2 + deep * 5, 0, TAU); ctx.fill(); } plain(); }

    // First whose card it is, then the greeting and both names.
    const first = 1 - ease(t, 1.5, 1.95);
    if (first > 0) { ctx.save(); ctx.globalAlpha = first; ctx.shadowColor = 'rgba(20,30,50,.6)'; ctx.shadowBlur = 26 * scale; write(ctx, hello, sky ? 176 : 122, sky ? 96 : 84, { colour: '#fffaf0' }); if (whom) write(ctx, whom, sky ? 286 : 212, sky ? 72 : 60, { colour: '#fffaf0', weight: 700 }); ctx.restore(); }
    const on = ease(t, TITLE, TITLE + 0.35);
    if (on > 0) { const pop = 1 + 0.07 * Math.sin(clamp((t - TITLE) / 0.5, 0, 1) * Math.PI); ctx.save(); ctx.globalAlpha = on; ctx.translate(540, 200); ctx.scale(pop, pop); ctx.translate(-540, -200); ctx.drawImage(title.canvas, 0, 0, W, H); ctx.restore(); }
    const ink = sky ? '#fff6df' : '#16203f', bright = sky ? '#ffd76f' : '#0b5f55', names = [whom, card.from && say(card.lang, 'from_n', card.from)].filter(Boolean);
    ctx.globalAlpha = ease(t, TITLE + 0.55, TITLE + 0.95); if (ctx.globalAlpha > 0.01) write(ctx, say(card.lang, 'w' + card.wish), 1204, 42, { colour: ink, max: 960, weight: 700 });
    ctx.globalAlpha = ease(t, TITLE + 0.95, TITLE + 1.3); if (t > TITLE + 0.95) { if (names.length === 2) names.forEach((v, i) => write(ctx, v, 1266, 42, { colour: bright, max: 450, x: i ? 780 : 300 })); else if (names[0]) write(ctx, names[0], 1266, 44, { colour: bright, max: 900 }); }
    ctx.globalAlpha = 0.86; write(ctx, PLACE, 1322, 25, { colour: ink, weight: 650 }); ctx.globalAlpha = 1;
  };
}

const videoFormat = () => h264Format({ width: FILM.width, height: FILM.height, bitrate: FILM.bitrate });
export async function canFilm() {
  if (typeof VideoEncoder === 'undefined') return false;
  return Boolean(await videoFormat());
}

// The sound is ready-made, so phones that cannot make sound tracks themselves still send a film with Pip's voice.
async function soundFor(event) {
  const url = SOUNDS[`./film-${event.voice}.m4a`] || SOUNDS['./film-any-day.m4a'];
  const input = new Input({ source: new BufferSource(await (await fetch(url)).arrayBuffer()), formats: ALL_FORMATS }), track = await input.getPrimaryAudioTrack(), sink = new EncodedPacketSink(track), packets = [];
  for await (const p of sink.packets()) if (p.timestamp >= 0 && p.timestamp < FILM.seconds) packets.push(p);
  return { codec: track.codec, config: await track.getDecoderConfig(), packets };
}

const rest = () => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done(); }; c.port2.postMessage(0); });

// Draws every frame on the given canvas, so the person sees the film being made. Too slow a phone throws, and the picture goes instead.
export async function makeFilm(card, { canvas, onProgress, signal, limit = 60000 } = {}) {
  const [img, sound] = await Promise.all([loadFamily(), soundFor(eventById(card.event)).catch(() => null), loadColoringFonts().catch(() => {})]);
  canvas.width = FILM.width; canvas.height = FILM.height;
  const seek = createFilm(canvas, img, card), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const video = new CanvasSource(canvas, { codec: 'avc', ...await videoFormat(), bitrate: FILM.bitrate, keyFrameInterval: 2, latencyMode: 'quality' }), voice = sound && new EncodedAudioPacketSource(sound.codec);
  output.addVideoTrack(video, { frameRate: FILM.fps }); if (voice) output.addAudioTrack(voice);
  const total = FILM.fps * FILM.seconds, began = performance.now(); let next = 0;
  try {
    await output.start();
    for (let i = 0; i < total; i += 1) {
      if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
      const t = i / FILM.fps;
      while (voice && next < sound.packets.length && sound.packets[next].timestamp <= t + 0.5) { await voice.add(sound.packets[next], next ? undefined : { decoderConfig: sound.config }); next += 1; }
      seek(t); await video.add(t, 1 / FILM.fps);
      if (i % 6 === 0) { onProgress?.(i / total); await rest(); if (i === 30 && (performance.now() - began) / 31 * total > limit) throw new Error('This phone is too slow for a film'); }
    }
    while (voice && next < sound.packets.length) { await voice.add(sound.packets[next]); next += 1; }
    await output.finalize(); onProgress?.(1);
    return { blob: new Blob([output.target.buffer], { type: 'video/mp4' }), ms: performance.now() - began };
  } catch (error) { if (!['canceled', 'finalized'].includes(output.state)) await output.cancel().catch(() => {}); throw error; }
}
