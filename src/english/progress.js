// What was finished and which words are known. Kept on this device only: no name, no account, nothing is sent.
const KEY = 'trendy:english:v1';
export function readProgress() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY)) || {};
    return { done: Array.isArray(v.done) ? v.done.filter(d => typeof d === 'string') : [], box: v.box && typeof v.box === 'object' && !Array.isArray(v.box) ? v.box : {}, age: typeof v.age === 'string' ? v.age : '', plan: v.plan && typeof v.plan === 'object' && !Array.isArray(v.plan) ? v.plan : {},
      games: Object.fromEntries(Object.entries(v.games && typeof v.games === 'object' ? v.games : {}).filter(([, l]) => Array.isArray(l))) };
  } catch { return { done: [], box: {}, age: '', plan: {}, games: {} }; }
}
export function saveProgress(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* Private windows may not keep it. */ } }

export function shuffled(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// The words answered right least often come first, so weak words return until they stay.
export function rememberRound(words, box, random = Math.random, size = 6) {
  const score = w => Number(box[w.word]) || 0;
  return shuffled(words, random).sort((a, b) => score(a) - score(b)).slice(0, size).map(w => {
    const near = shuffled(words.filter(o => o.word !== w.word && o.age === w.age), random), far = shuffled(words.filter(o => o.word !== w.word && o.age !== w.age), random);
    return { ...w, options: shuffled([w.word, ...[...near, ...far].slice(0, 2).map(o => o.word)], random) };
  });
}
// Splits "Did you take the cupcake ?" into words to tap; marks such as "?" put themselves in.
export const isMark = part => /^[.,?!]$/.test(part);
export const wordsOf = answer => answer.split(' ').filter(p => !isMark(p));
export function sentence(answer, chosen) {
  let i = 0, out = '';
  for (const part of answer.split(' ')) {
    if (isMark(part)) { if (i <= chosen.length && out) out += part; continue; }
    if (i >= chosen.length) break;
    out += (out ? ' ' : '') + chosen[i]; i += 1;
  }
  return out;
}
export const firstWrong = (answer, chosen) => wordsOf(answer).findIndex((w, i) => w !== chosen[i]);

export const PLAN = 91;
// The three-month plan, 13 weeks: one day is ticked, and the next opens on another date. `d` is how many days are finished.
export const dateOf = (now = new Date()) => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
export function planOf(plan, age, date = dateOf()) {
  const p = plan?.[age], d = Number.isInteger(p?.d) && p.d >= 0 && p.d <= PLAN ? p.d : 0;
  return { d, wait: d > 0 && p.on === date };
}
export const dayDone = (plan, age, date = dateOf()) => { const { d, wait } = planOf(plan, age, date); return d >= PLAN || wait ? plan : { ...plan, [age]: { d: d + 1, on: date } }; };
