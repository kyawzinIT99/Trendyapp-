import birthdayTune from './birthday-chimes.mp3';
import { TIMELINE } from './template.js';
import { decodeTrack } from './voice.js';

const RATE = 48000;
const DURATION = TIMELINE.duration;
const SAMPLES = RATE * DURATION;

export const SOUNDTRACKS = [
  { id: 'chimes', emoji: '🎵', en: 'Music Box Classic', my: 'ဂီတသေတ္တာ', mood: 'Classic', bundled: true },
  { id: 'pop-party', emoji: '🎉', en: 'Pop Party Beat', my: 'ပါတီ ပျော်ပွဲ', mood: 'Upbeat' },
  { id: 'piano-warm', emoji: '🎹', en: 'Warm Grand Piano', my: 'ပီယာနို နွေးနွေး', mood: 'Heartfelt' },
  { id: 'cyber-arcade', emoji: '🚀', en: 'Cyber Space Synth', my: 'အာကာသ ဆင့်သ်', mood: 'Futuristic' },
  { id: 'golden-lanterns', emoji: '🏮', en: 'Golden Lanterns', my: 'ရွှေမီးပုံး တီးလုံး', mood: 'Myanmar Festive' },
  { id: 'lullaby-harp', emoji: '✨', en: 'Starlight Harp', my: 'ကြယ်ရောင် စောင်းသံ', mood: 'Gentle' },
  { id: 'kpop-sparkle', emoji: '💖', en: 'K-Pop Sparkle', my: 'ခေတ်သစ် ပေါ့ပ်', mood: 'Trendy Pop' },
  { id: 'acoustic-sunny', emoji: '🎸', en: 'Sunny Acoustic', my: 'ဂစ်တာ နွေးနွေး', mood: 'Warm Cozy' },
];

export function findSoundtrack(id) {
  return SOUNDTRACKS.find((t) => t.id === id) || SOUNDTRACKS[0];
}

const midiToHz = (midi) => 440 * (2 ** ((midi - 69) / 12));

// Classic birthday melody in C major ([midiNote, beatsStart, beatsDur]), 24 beats per chorus.
const HB_MELODY = [
  [67, 0, 0.75], [67, 0.75, 0.25], [69, 1, 1], [67, 2, 1], [72, 3, 1], [71, 4, 2],
  [67, 6, 0.75], [67, 6.75, 0.25], [69, 7, 1], [67, 8, 1], [74, 9, 1], [72, 10, 2],
  [67, 12, 0.75], [67, 12.75, 0.25], [79, 13, 1], [76, 14, 1], [72, 15, 1], [71, 16, 1], [69, 17, 1.5],
  [77, 19, 0.75], [77, 19.75, 0.25], [76, 20, 1], [72, 21, 1], [74, 22, 1], [72, 23, 2],
];

const HB_CHORDS = [
  [48, [48, 52, 55, 60], 1, 5],
  [55, [47, 50, 55, 59], 4, 6],
  [48, [48, 52, 55, 60], 10, 5],
  [53, [48, 53, 57, 60], 17, 4],
  [48, [48, 52, 55, 60], 21, 2],
  [55, [43, 50, 55, 59], 22, 1],
  [48, [48, 52, 55, 60], 23, 2],
];

function createNoiseBuffer(ctx) {
  const buf = ctx.createBuffer(1, RATE, RATE);
  const data = buf.getChannelData(0);
  let seed = 0x13579bdf;
  for (let i = 0; i < data.length; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = (seed / 2147483648) - 1;
  }
  return buf;
}

function playTone(ctx, dest, freq, t, dur, { type = 'triangle', peak = 0.22, attack = 0.012, detune = 0, cutoff = 4200, overtone = 0.25 } = {}) {
  if (t >= DURATION) return;
  const end = Math.min(DURATION, t + dur);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (detune) osc.detune.setValueAtTime(detune, t);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + Math.min(attack, (end - t) * 0.4));
  gain.gain.exponentialRampToValueAtTime(0.0004, end);

  if (cutoff < 6000) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(dest);
  osc.start(t);
  osc.stop(end + 0.02);

  if (overtone > 0) {
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, t);
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(peak * overtone, t + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0003, Math.min(DURATION, t + dur * 0.55));
    osc2.connect(g2);
    g2.connect(dest);
    osc2.start(t);
    osc2.stop(Math.min(DURATION, t + dur * 0.6) + 0.02);
  }
}

function playKick(ctx, dest, t) {
  if (t >= DURATION) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(125, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  gain.gain.setValueAtTime(0.36, t);
  gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.18);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(t);
  osc.stop(t + 0.2);
}

function playHat(ctx, dest, noise, t, peak = 0.08, dur = 0.06) {
  if (t >= DURATION) return;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(5200, t);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, t);
  gain.gain.exponentialRampToValueAtTime(0.0004, Math.min(DURATION, t + dur));
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(t, 0, dur + 0.02);
}

function scheduleTrack(ctx, dest, trackId) {
  const noise = createNoiseBuffer(ctx);

  if (trackId === 'pop-party') {
    const beat = 60 / 122;
    for (let rep = 0; rep < 3; rep += 1) {
      const offset = rep * 24 * beat;
      for (const [midi, start, dur] of HB_MELODY) {
        playTone(ctx, dest, midiToHz(midi), offset + start * beat, dur * beat * 0.92, {
          type: 'triangle', peak: 0.23, attack: 0.008, cutoff: 4800, overtone: 0.3,
        });
      }
      for (const [bass, notes, start, dur] of HB_CHORDS) {
        const t = offset + start * beat;
        playTone(ctx, dest, midiToHz(bass - 12), t, Math.min(dur * beat, 0.7), {
          type: 'triangle', peak: 0.18, attack: 0.008, cutoff: 700, overtone: 0,
        });
        for (let i = 0; i < Math.ceil(dur); i += 1) {
          if (t + i * beat >= DURATION) break;
          notes.slice(0, 3).forEach((n) => playTone(ctx, dest, midiToHz(n), t + i * beat, beat * 0.45, {
            type: 'sine', peak: 0.055, attack: 0.008, overtone: 0,
          }));
        }
      }
    }
    for (let b = 0; b * beat < DURATION - 0.3; b += 1) {
      const t = b * beat;
      if (b % 2 === 0) playKick(ctx, dest, t);
      else playHat(ctx, dest, noise, t, 0.09, 0.11);
      playHat(ctx, dest, noise, t + beat * 0.5, 0.04, 0.045);
    }
    return;
  }

  if (trackId === 'piano-warm') {
    const beat = 60 / 96;
    for (let rep = 0; rep < 2; rep += 1) {
      const offset = rep * 26 * beat;
      for (const [midi, start, dur] of HB_MELODY) {
        const t = offset + start * beat;
        playTone(ctx, dest, midiToHz(midi), t, dur * beat * 1.15, {
          type: 'triangle', peak: 0.24, attack: 0.01, detune: -4, cutoff: 3200, overtone: 0.22,
        });
        playTone(ctx, dest, midiToHz(midi), t, dur * beat * 1.1, {
          type: 'sine', peak: 0.14, attack: 0.012, detune: 5, overtone: 0,
        });
      }
      for (const [bass, notes, start, dur] of HB_CHORDS) {
        const t = offset + start * beat;
        playTone(ctx, dest, midiToHz(bass), t, dur * beat * 1.1, {
          type: 'sine', peak: 0.15, attack: 0.02, overtone: 0.1,
        });
        notes.forEach((n, idx) => playTone(ctx, dest, midiToHz(n), t + idx * 0.045, dur * beat * 0.95, {
          type: 'sine', peak: 0.075, attack: 0.025, overtone: 0.08,
        }));
      }
    }
    return;
  }

  if (trackId === 'cyber-arcade') {
    const beat = 60 / 116;
    for (let rep = 0; rep < 3; rep += 1) {
      const offset = rep * 24 * beat;
      for (const [midi, start, dur] of HB_MELODY) {
        const t = offset + start * beat;
        playTone(ctx, dest, midiToHz(midi), t, dur * beat * 0.88, {
          type: 'sawtooth', peak: 0.13, attack: 0.008, cutoff: 2600, overtone: 0.35,
        });
        playTone(ctx, dest, midiToHz(midi + 12), t, dur * beat * 0.5, {
          type: 'sine', peak: 0.09, attack: 0.004, overtone: 0,
        });
      }
      for (const [bass, notes, start, dur] of HB_CHORDS) {
        const steps = Math.max(2, Math.round(dur * 2));
        for (let s = 0; s < steps; s += 1) {
          const t = offset + (start + s * 0.5) * beat;
          if (s % 2 === 0) {
            playTone(ctx, dest, midiToHz(bass - 12), t, beat * 0.45, {
              type: 'sawtooth', peak: 0.11, attack: 0.005, cutoff: 850, overtone: 0,
            });
          }
          const arpNote = notes[s % notes.length] + 12;
          playTone(ctx, dest, midiToHz(arpNote), t, beat * 0.38, {
            type: 'triangle', peak: 0.065, attack: 0.005, cutoff: 4200, overtone: 0.2,
          });
        }
      }
    }
    return;
  }

  if (trackId === 'golden-lanterns') {
    // Festive warm pentatonic chimes + golden celebration motif
    const beat = 60 / 108;
    const scale = [60, 62, 64, 67, 69, 72, 74, 76, 79];
    const barPattern = [3, 4, 5, 4, 3, 2, 0, 2, 3, 5, 7, 5, 4, 3, 2, 0];
    for (let bar = 0; bar < 7; bar += 1) {
      const baseT = bar * 8 * beat;
      if (bar % 2 === 1) {
        // Weave joyful birthday cadence inside bars 1, 3, 5
        HB_MELODY.slice(0, 12).forEach(([midi, s, dur]) => {
          playTone(ctx, dest, midiToHz(midi), baseT + s * (beat * 0.66), dur * beat * 0.72, {
            type: 'sine', peak: 0.2, attack: 0.006, overtone: 0.42,
          });
        });
      } else {
        barPattern.forEach((step, idx) => {
          const t = baseT + idx * (beat * 0.5);
          playTone(ctx, dest, midiToHz(scale[step]), t, beat * 0.75, {
            type: 'triangle', peak: 0.19, attack: 0.005, cutoff: 3600, overtone: 0.38,
          });
        });
      }
      [0, 2, 4, 6].forEach((b) => {
        playTone(ctx, dest, midiToHz(b % 4 === 0 ? 48 : 55), baseT + b * beat, beat * 1.4, {
          type: 'sine', peak: 0.14, attack: 0.015, overtone: 0.15,
        });
      });
    }
    return;
  }

  if (trackId === 'kpop-sparkle') {
    const beat = 60 / 122;
    const noise = createNoiseBuffer(ctx);
    for (let rep = 0; rep < 3; rep += 1) {
      const offset = rep * 24 * beat;
      for (let b = 0; b < 24; b += 1) {
        const t = offset + b * beat;
        playKick(ctx, dest, t);
        if (b % 2 === 1) playHat(ctx, dest, noise, t, 0.1, 0.05);
        playHat(ctx, dest, noise, t + beat * 0.5, 0.06, 0.04);
      }
      for (const [midi, start, dur] of HB_MELODY) {
        playTone(ctx, dest, midiToHz(midi + 12), offset + start * beat, dur * beat * 0.85, {
          type: 'triangle', peak: 0.16, attack: 0.005, cutoff: 4800, overtone: 0.45,
        });
      }
      for (const [bass, notes, start, dur] of HB_CHORDS) {
        playTone(ctx, dest, midiToHz(bass - 12), offset + start * beat, dur * beat * 0.7, {
          type: 'sine', peak: 0.18, attack: 0.008, overtone: 0.1,
        });
        notes.forEach((n, i) => {
          playTone(ctx, dest, midiToHz(n + 12), offset + (start + i * 0.25) * beat, beat * 0.55, {
            type: 'sine', peak: 0.065, attack: 0.004, overtone: 0.25,
          });
        });
      }
    }
    return;
  }

  if (trackId === 'acoustic-sunny') {
    const beat = 60 / 98;
    for (let rep = 0; rep < 2; rep += 1) {
      const offset = rep * 24 * beat;
      for (const [midi, start, dur] of HB_MELODY) {
        playTone(ctx, dest, midiToHz(midi), offset + start * beat, dur * beat * 1.15, {
          type: 'triangle', peak: 0.21, attack: 0.004, cutoff: 2900, overtone: 0.28,
        });
      }
      for (const [bass, notes, start, dur] of HB_CHORDS) {
        const steps = Math.max(2, Math.round(dur));
        for (let s = 0; s < steps; s += 1) {
          const t = offset + (start + s) * beat;
          playTone(ctx, dest, midiToHz(s % 2 === 0 ? bass : notes[s % notes.length]), t, beat * 0.9, {
            type: 'triangle', peak: 0.095, attack: 0.004, cutoff: 1800, overtone: 0.15,
          });
        }
      }
    }
    return;
  }

  // lullaby-harp
  const beat = 60 / 84;
  for (let rep = 0; rep < 2; rep += 1) {
    const offset = rep * 24 * beat;
    for (const [midi, start, dur] of HB_MELODY) {
      playTone(ctx, dest, midiToHz(midi + 12), offset + start * beat, dur * beat * 1.1, {
        type: 'sine', peak: 0.17, attack: 0.008, overtone: 0.3,
      });
    }
    for (const [bass, notes, start, dur] of HB_CHORDS) {
      const steps = Math.max(2, Math.round(dur * 2));
      for (let s = 0; s < steps; s += 1) {
        const n = s === 0 ? bass : notes[(s - 1) % notes.length];
        playTone(ctx, dest, midiToHz(n), offset + (start + s * 0.5) * beat, beat * 1.35, {
          type: 'sine', peak: 0.075, attack: 0.015, overtone: 0.12,
        });
      }
    }
  }
}

export function audioBufferToWavBlob(buffer) {
  const data = buffer.getChannelData(0);
  const bytes = new ArrayBuffer(44 + data.length * 2);
  const view = new DataView(bytes);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i += 1) view.setUint8(off + i, s.charCodeAt(i)); };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + data.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, data.length * 2, true);
  for (let i = 0; i < data.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, data[i]));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

function finalizeBufferFade(buffer) {
  const data = buffer.getChannelData(0);
  const fadeSamples = Math.floor(RATE * 1.2);
  for (let i = 0; i < fadeSamples; i += 1) {
    const idx = data.length - 1 - i;
    if (idx >= 0) data[idx] *= i / fadeSamples;
  }
  return buffer;
}

const cache = new Map();

export async function loadSoundtrack(trackId) {
  if (!trackId || trackId === 'silent') return null;
  if (cache.has(trackId)) return cache.get(trackId);
  const track = findSoundtrack(trackId);
  if (track.bundled) {
    const response = await fetch(birthdayTune);
    if (!response.ok) throw new Error('The birthday song failed to load. Retry or turn off music.');
    const buffer = (await decodeTrack(await response.blob(), false)).buffer;
    const entry = { buffer, url: birthdayTune, track };
    cache.set(trackId, entry);
    return entry;
  }
  const ctx = new OfflineAudioContext(1, SAMPLES, RATE);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-14, 0);
  comp.ratio.setValueAtTime(3.5, 0);
  comp.connect(ctx.destination);
  scheduleTrack(ctx, comp, track.id);
  const buffer = finalizeBufferFade(await ctx.startRendering());
  const blob = audioBufferToWavBlob(buffer);
  const entry = { buffer, blob, url: URL.createObjectURL(blob), track };
  cache.set(track.id, entry);
  return entry;
}

/** Blend recorded family voice over subtle background music without clipping. */
export function mixVoiceWithMusic(voiceBuffer, musicBuffer, musicGain = 0.22) {
  const ctx = new OfflineAudioContext(1, SAMPLES, RATE);
  const mixed = ctx.createBuffer(1, SAMPLES, RATE);
  const out = mixed.getChannelData(0);
  const v = voiceBuffer.getChannelData(0);
  const m = musicBuffer.getChannelData(0);
  for (let i = 0; i < SAMPLES; i += 1) {
    const vs = i < v.length ? v[i] : 0;
    const ms = i < m.length ? m[i] : 0;
    out[i] = Math.tanh(vs + ms * musicGain);
  }
  const blob = audioBufferToWavBlob(mixed);
  return { buffer: mixed, blob, url: URL.createObjectURL(blob) };
}
