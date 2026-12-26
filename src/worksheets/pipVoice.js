import one from './pip-voice/well-done-1.mp3';
import two from './pip-voice/well-done-2.mp3';
import three from './pip-voice/well-done-3.mp3';
import four from './pip-voice/well-done-4.mp3';

// Trendy Pip's own voice. The sounds are loaded when a sheet opens, so they play at once and offline.
const LINES = [one, two, three, four];
let context = null, sounds = [], playing = null, next = 0;

export function preparePip() {
  if (context) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  context = new Audio();
  sounds = LINES.map(url => fetch(url).then(r => r.arrayBuffer())
    .then(data => new Promise((yes, no) => { context.decodeAudioData(data, yes, no); })).catch(() => null));
}

// Phones only allow sound after a touch, so every touch on the sheet wakes it.
export function wakePip() {
  if (context && context.state !== 'running') context.resume().catch(() => {});
}

export function hushPip() {
  try { playing?.stop(); } catch { /* It had already finished. */ }
  playing = null;
}

export async function pipSaysWellDone() {
  if (!context) return;
  wakePip();
  const turn = next; next += 1;
  const sound = await sounds[turn % LINES.length];
  // A page finished straight after this one speaks instead; a silent phone stays silent.
  if (!sound || turn !== next - 1 || context.state !== 'running') return;
  hushPip();
  playing = context.createBufferSource();
  playing.buffer = sound;
  playing.connect(context.destination);
  playing.start(context.currentTime + 0.2);
}
