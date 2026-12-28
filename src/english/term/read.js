// Weeks 3 to 13 are written as plain lines, one file for each age, and read here. Each line starts with what it is:
// W week · M mission, w its words, t tap, P paint, p choose, b build, s say · L yes or no · A real-life day · T story, c scene, q question
// Y say it · F fix it · O odd one out · X missing word · k a talk · G a word game. Every week ends with a Remember day. In every question the first choice is right; the page shuffles them.
import { ALT } from './alt.js';
const NAMES = { L: 'Yes or no?', Y: 'Say it!', F: 'Fix it', O: 'Odd one out', X: 'Missing word' }, KIND = { L: 'look', Y: 'say', F: 'fix', O: 'odd', X: 'gap' };
export const slug = t => t.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const spot = t => t.split(',').map(Number);
const why = p => [[p[0]], [p[1], p[2]], [p[3], p[4]]];
export function readTerm(age, text) {
  const weeks = [], missions = [], days = []; let mission, day, week = 2, n = 0;
  const say = () => `t-${age.slice(1)}-${week}-${n += 1}`, add = d => { day = d; days.push(d); }, rest = () => add({ name: 'Remember day', art: 'cafe-books', remember: true });
  for (const line of text.trim().split('\n')) {
    const k = line[0], p = line.slice(2).split('|').map(x => x.trim());
    if (k === 'W') { if (days.length) rest(); week += 1; n = 0; weeks.push(p[0]); }
    else if (k === 'M') { mission = { id: slug(p[0]), age, title: p[0], art: p[1], about: p[2], end: p[3], try: p[4], words: [], steps: [] }; missions.push(mission); add({ mission: mission.id }); }
    else if (k === 'w') mission.words.push(p);
    else if (k === 't') mission.steps.push({ k: 'tap', art: p[0], text: p[1], voice: say(), spot: spot(p[2]) });
    else if (k === 'P') mission.steps.push({ k: 'paint', art: p[0], text: p[1], voice: say(), colour: p[2], spots: [{ at: spot(p[3]), seed: spot(p[4]) }] });
    else if (k === 'p') mission.steps.push(age === 'a5' ? { k: 'pick', text: p[0], voice: say(), pics: true, options: p.slice(1).map(a => [a, ALT[a]]) } : { k: 'pick', art: p[0], text: p[1], ask: p[2], options: why(p.slice(3)) });
    else if (k === 'b') mission.steps.push({ k: 'build', art: p[0], text: p[1], answer: p[2], extra: p[3].split(','), tip: p[4] });
    else if (k === 'k') mission.steps.push({ k: 'talk', art: p[0], who: p[1], line: p[2], options: [[p[3], p[4]], [p[5], p[6]], [p[7], p[8]]] });
    else if (k === 's') mission.steps.push({ k: 'say', art: p[0], text: p[1], voice: say() });
    else if (NAMES[k]) add({ name: NAMES[k], art: p[0], quick: { id: KIND[k], name: NAMES[k], items: [] } });
    else if (k === 'l') day.quick.items.push({ art: p[0], text: p[1], yes: !p[2], why: p[2], voice: say() });
    else if (k === 'y') day.quick.items.push({ art: p[0], when: p[1], line: p[2], wrong: p[3] ? [[p[3], p[4]], [p[5], p[6]]] : [], voice: say() });
    else if (k === 'f') day.quick.items.push({ art: p[0], text: p[1], wrong: p[2], right: p[3], why: p[4] });
    else if (k === 'x') day.quick.items.push({ art: p[0], text: p[1], options: [p[2], p[3], p[4]], why: p[5] });
    else if (k === 'o') day.quick.items.push({ words: p });
    else if (k === 'A') add({ name: p[0], art: p[1], acts: [] });
    else if (k === 'a') day.acts.push(age === 'a5' ? [p[0], p[1], say()] : p);
    else if (k === 'T') add({ name: p[0], art: '', tale: { title: p[0], scenes: [], asks: [] } });
    else if (k === 'c') { day.tale.scenes.push({ art: p[0], text: p[1], voice: say() }); day.art ||= p[0]; }
    else if (k === 'q') day.tale.asks.push(age === 'a5' ? { ask: p[0], voice: say(), pics: p.slice(1) } : { ask: p[0], options: why(p.slice(1)) });
    else if (k === 'G') { add({ name: p[0], art: p[1], pack: p[2], game: p[3] }); }
    else throw Error('A line that cannot be read: ' + line);
  }
  rest();
  return { weeks, missions, days };
}
