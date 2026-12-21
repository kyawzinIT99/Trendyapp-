// On-device artist progress, streak, badges, gallery index & 3-Color Challenge palettes.
// 100% private in localStorage — never uploads names, photos, or drawings.
import { PICTURES } from './catalog.js';

const PROGRESS_KEY = 'trendy_artist_progress_v1';
const PAINT_PREFIX = 'trendy-paint-v1:';

export const CHALLENGE_PALETTES = [
  { id: 'matcha', name: 'Matcha Latte', my: 'မတ်ချာ လတ်တေး', colors: ['#587743', '#d9ef99', '#efce94'] },
  { id: 'sunset', name: 'Sunset Cozy', my: 'နေဝင်ချိန် နွေးနွေး', colors: ['#ff666a', '#ffcf33', '#8656e8'] },
  { id: 'ocean', name: 'Ocean Neon', my: 'ပင်လယ် နီယွန်', colors: ['#00dfdb', '#008dee', '#172657'] },
  { id: 'sakura', name: 'Sakura Cloud', my: 'ဆာကူရာ တိမ်တိုက်', colors: ['#ffb6c8', '#fff3d7', '#acbdff'] },
  { id: 'berry', name: 'Berry Soda', my: 'ဘယ်ရီ ဆိုဒါ', colors: ['#ff2a9d', '#e5dfff', '#20c9c4'] },
  { id: 'honey', name: 'Golden Honey', my: 'ရွှေပျားရည်', colors: ['#ffb400', '#c47b4c', '#ffe5d2'] },
  { id: 'arcade', name: 'Retro Arcade', my: 'အာကိတ် ဂိမ်း', colors: ['#00f0ff', '#ff2a9d', '#ffe600'] },
  { id: 'forest', name: 'Forest Mint', my: 'သစ်တော မင့်', colors: ['#1b5137', '#9beac4', '#e9a774'] },
];

export const BADGE_DEFS = [
  { id: 'first-stroke', emoji: '🎨', title: 'First Stroke', my: 'ပထမဆုံး ပန်းချီ', desc: 'Start coloring any picture' },
  { id: 'explorer', emoji: '🌈', title: 'Color Explorer', my: 'အရောင် စူးစမ်းသူ', desc: 'Paint 3 different pictures' },
  { id: 'streak-3', emoji: '🔥', title: '3-Day Artist', my: '၃ ရက်ဆက် ပန်းချီဆရာ', desc: 'Create 3 days in a row' },
  { id: 'masterpieces', emoji: '🏆', title: '5 Masterpieces', my: 'လက်ရာ ၅ ခု သိမ်းပြီး', desc: 'Save 5 finished PNGs' },
  { id: 'challenger', emoji: '🎲', title: '3-Color Pro', my: '၃ ရောင် စိန်ခေါ်မှု', desc: 'Try a 3-Color Challenge' },
  { id: 'filmmaker', emoji: '🎬', title: 'Movie Maker', my: 'ဗီဒီယို ဖန်တီးသူ', desc: 'Play a Time-Lapse Replay' },
];

function todayKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayKey(now = new Date()) {
  const prev = new Date(now.getTime() - 86400000);
  return todayKey(prev);
}

const DEFAULT_PROGRESS = {
  savedCount: 0,
  streakDays: 0,
  lastActiveDay: '',
  challengeCount: 0,
  replayCount: 0,
};

export function readArtistProgress() {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS };
  try {
    const parsed = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null');
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PROGRESS };
    return {
      savedCount: Math.max(0, Number(parsed.savedCount) || 0),
      streakDays: Math.max(0, Number(parsed.streakDays) || 0),
      lastActiveDay: typeof parsed.lastActiveDay === 'string' ? parsed.lastActiveDay : '',
      challengeCount: Math.max(0, Number(parsed.challengeCount) || 0),
      replayCount: Math.max(0, Number(parsed.replayCount) || 0),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

function writeArtistProgress(next) {
  if (typeof window === 'undefined') return next;
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('trendy-artist-progress'));
  } catch { /* ignore private mode */ }
  return next;
}

export function bumpStreak(progress, now = new Date()) {
  const today = todayKey(now);
  if (progress.lastActiveDay === today) return progress;
  const nextStreak = progress.lastActiveDay === yesterdayKey(now)
    ? Math.max(1, progress.streakDays + 1)
    : 1;
  return { ...progress, streakDays: nextStreak, lastActiveDay: today };
}

export function recordArtistEvent(eventName) {
  let next = bumpStreak(readArtistProgress());
  if (eventName === 'save') next = { ...next, savedCount: next.savedCount + 1 };
  if (eventName === 'challenge') next = { ...next, challengeCount: next.challengeCount + 1 };
  if (eventName === 'replay') next = { ...next, replayCount: next.replayCount + 1 };
  return writeArtistProgress(next);
}

export function listPaintedGallery() {
  if (typeof window === 'undefined') return [];
  const entries = [];
  for (const pic of PICTURES) {
    try {
      const saved = JSON.parse(localStorage.getItem(PAINT_PREFIX + pic.artId) || 'null');
      if (Array.isArray(saved) && saved.length > 0) {
        entries.push({ ...pic, actionCount: saved.length });
      }
    } catch { /* ignore private mode */ }
  }
  return entries.sort((a, b) => b.actionCount - a.actionCount);
}

export function computeBadges(progress = readArtistProgress(), paintedCount = listPaintedGallery().length) {
  return BADGE_DEFS.map((b) => {
    let unlocked = false;
    if (b.id === 'first-stroke') unlocked = paintedCount >= 1 || progress.savedCount >= 1;
    if (b.id === 'explorer') unlocked = paintedCount >= 3;
    if (b.id === 'streak-3') unlocked = progress.streakDays >= 3;
    if (b.id === 'masterpieces') unlocked = progress.savedCount >= 5;
    if (b.id === 'challenger') unlocked = progress.challengeCount >= 1;
    if (b.id === 'filmmaker') unlocked = progress.replayCount >= 1;
    return { ...b, unlocked };
  });
}

export function pickRandomChallenge(excludeId = '') {
  const pool = CHALLENGE_PALETTES.filter((p) => p.id !== excludeId);
  return pool[Math.floor(Math.random() * pool.length)] || CHALLENGE_PALETTES[0];
}
