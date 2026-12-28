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

const bytes = url => fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
const part = ({ url, from, to }) => { if (!weeks.has(url)) weeks.set(url, bytes(url).catch(e => { weeks.delete(url); throw e; })); return weeks.get(url).then(all => all.slice(from, to)); };
const load = url => {
  if (!kept.has(url)) kept.set(url, (typeof url === 'string' ? bytes(url) : part(url)).then(data => new Promise((yes, no) => { context.decodeAudioData(data, yes, no); }))
    .catch(() => { kept.delete(url); return null; }));
  return kept.get(url);
};
// Phones allow sound only after a touch, so this runs on every touch.
export function wake() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!context && Audio) context = new Audio();
  if (context && context.state !== 'running') context.resume().catch(() => {});
}
export function hush() { turn += 1; try { playing?.stop(); } catch { /* It had finished. */ } playing = null; }
async function play(url, after = 0) {
  if (!context || !url) return;
  hush();
  const mine = turn, sound = await load(url);
  if (!sound || mine !== turn) return;
  playing = context.createBufferSource();
  playing.buffer = sound; playing.connect(context.destination); playing.start(context.currentTime + after);
}
export const speak = (id, after) => play(VOICES[id], after);
export const cheer = () => { wells += 1; return play(WELL[(wells - 1) % WELL.length], .1); };
