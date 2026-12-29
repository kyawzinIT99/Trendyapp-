import well1 from '../worksheets/pip-voice/well-done-1.mp3';
import well2 from '../worksheets/pip-voice/well-done-2.mp3';
import well3 from '../worksheets/pip-voice/well-done-3.mp3';
import INDEX from './packs/index.js';

// Trendy Pip's own recorded voice. Nothing is spoken by the browser and nothing is recorded.
const files = import.meta.glob('./voice/*.mp3', { eager: true, query: '?url', import: 'default' });
export const VOICES = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice(8, -4), url]));
// Weeks 3 to 13: all lines of a week are in one file, so a visit asks for a few files and not for hundreds.
const packs = import.meta.glob('./packs/*.bin', { eager: true, query: '?url', import: 'default' });
for (const [week, lengths] of Object.entries(INDEX)) lengths.reduce((from, size, i) => { VOICES[`${week}-${i + 1}`] = { url: packs[`./packs/${week}.bin`], from, to: from + size }; return from + size; }, 0);
const WELL = [well1, well2, well3];
export const SOUND_FILES = [...Object.values(files), ...Object.values(packs), ...WELL];
let context = null, playing = null, turn = 0, wells = 0;
const kept = new Map(), weeks = new Map();
// In the iPhone and Android apps Pip is played like music, by the phone's own player. The sound engine below can be
// muted by the iPhone's silent switch and can lose the phone's speaker without telling the page.
const APP = import.meta.env.VITE_MOBILE_APP === '1', player = APP && typeof Audio !== 'undefined' ? new Audio() : null, clips = new Map();
let waiting = 0, broken = false, usePlayer = !!player;

// The iPhone app gives its own sound files without a status (0), so only a real error number is a failure.
const bytes = url => fetch(url).then(r => { if (r.status >= 400) throw new Error(r.status); return r.arrayBuffer(); }).then(data => { if (data.byteLength < 1000) throw new Error('empty'); return data; });
const part = ({ url, from, to }) => { if (!weeks.has(url)) weeks.set(url, bytes(url).catch(e => { weeks.delete(url); throw e; })); return weeks.get(url).then(all => all.slice(from, to)); };
const load = url => {
  if (!kept.has(url)) kept.set(url, (typeof url === 'string' ? bytes(url) : part(url)).then(data => new Promise((yes, no) => { context.decodeAudioData(data, yes, no); }))
    .catch(() => { kept.delete(url); return null; }));
  return kept.get(url);
};
const clip = url => {
  if (!clips.has(url)) clips.set(url, (typeof url === 'string' ? bytes(url) : part(url)).then(data => URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' }))).catch(() => { clips.delete(url); return ''; }));
  return clips.get(url);
};
// Phones allow sound only after a touch, so this runs on every touch.
export function wake() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (usePlayer) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* Older phones do not have it. */ }
  if (context && (broken || context.state === 'closed')) { context.close?.().catch?.(() => {}); context = null; }
  if (!context && Audio) { broken = false; const made = new Audio(); context = made; made.onerror = () => { if (context === made) broken = true; }; }
  if (context && context.state !== 'running') context.resume().catch(() => {});
}
export function hush() { turn += 1; clearTimeout(waiting); player?.pause(); try { playing?.stop(); } catch { /* It had finished. */ } playing = null; }
async function play(url, after = 0) {
  if (!url) return;
  hush();
  const mine = turn;
  if (usePlayer) {
    const src = await clip(url);
    if (mine !== turn) return;
    if (src) {
      if (after) await new Promise(done => { waiting = setTimeout(done, after * 1000); });
      if (mine !== turn) return;
      player.src = src;
      try { await player.play(); return; } catch { if (mine !== turn) return; }
    }
    usePlayer = false; wake(); // The phone's player did not start, so the sound engine tries.
  }
  if (!context) return;
  const sound = await load(url);
  if (!sound || mine !== turn) return;
  playing = context.createBufferSource();
  playing.buffer = sound; playing.connect(context.destination); playing.start(context.currentTime + after);
}
export const speak = (id, after) => play(VOICES[id], after);
export const cheer = () => { wells += 1; return play(WELL[(wells - 1) % WELL.length], .1); };
