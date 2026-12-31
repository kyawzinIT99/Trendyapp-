import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import FloodFill from 'q-floodfill';
import { ArrowLeft, ArrowRight, Check, Lightbulb, Play, RotateCcw, Volume2, X } from 'lucide-react';
import { loadColoringFonts } from '../coloring/pageRenderer.js';
import MobileTabBar from '../components/MobileTabBar.jsx';
import { tally, tallyOnce } from '../report.js';
import { AGES, DAYS, MISSIONS, WEEKS, missionOf, nextStep, onSpot, POTS, stepsLeft, wordsKnown } from './missions.js';
import { dayDone, firstWrong, PLAN, planOf, readProgress, rememberRound, saveProgress, sentence, shuffled, wordsOf } from './progress.js';
import { cheer, hush, SOUND_FILES, speak, wake } from './sound.js';
import WordGames from './games.jsx';
import Quick from './quick.jsx';
import { QUICK } from './quick.js';
import Story from './story.jsx';
import { STORIES } from './stories.js';
import { ALT } from './term/alt.js';
import { GAMES, PACKS } from './words.js';
import happy from './pip-happy.svg';
import hello from './pip-hello.svg';
import standing from './pip-standing.svg';
import surprised from './pip-surprised.svg';
import talking from './pip-talking.svg';
import wellDone from './pip-well-done.svg';
import './english.css';

const APP = import.meta.env.VITE_MOBILE_APP === '1';
// Pip's Meal Box is on the website, and in the owner's own test build of the apps. Store builds leave it out.
const mealBox = import.meta.env.VITE_MOBILE_APP === '1' && import.meta.env.VITE_SHOP_LAB !== '1' ? null : () => import('./mealbox.jsx');
const MealBox = mealBox && lazy(() => mealBox().catch(() => ({ default: () => null })));
const ASKED = new URLSearchParams(location.search);
const painted = id => `../painted/${id}.webp`, lines = id => `../coloring-art/${id}.png`;

function Art({ id, alt = '', children }) {
  return <div className="em-art"><img src={painted(id)} alt={alt} width="720" height="720" draggable="false" />{children}</div>;
}
const place = event => { const r = event.currentTarget.getBoundingClientRect(); return [(event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height]; };
const ring = ([x, y, w, h]) => ({ left: `${(x - w) * 100}%`, top: `${(y - h) * 100}%`, width: `${w * 200}%`, height: `${h * 200}%` });

function Tap({ step, solved, onRight, onWrong, help }) {
  const [miss, setMiss] = useState(null);
  function tap(event) {
    if (solved || event.target.closest('button')) return;
    const [x, y] = place(event);
    if (onSpot(step.spot, x, y)) { setMiss(null); onRight(); } else { setMiss([x, y, Date.now()]); onWrong('Not there. Look again!'); }
  }
  return <div className="em-art is-tap" data-testid="em-tap" onClick={tap}>
    <img src={painted(step.art)} alt="" width="720" height="720" draggable="false" />
    {miss && !solved && <i key={miss[2]} className="em-miss" style={{ left: miss[0] * 100 + '%', top: miss[1] * 100 + '%' }} />}
    {(help || solved) && <button type="button" className={'em-ring' + (solved ? ' is-right' : '')} style={ring(step.spot)} aria-label="It is here" disabled={solved} onClick={onRight} />}
  </div>;
}

function Paint({ step, solved, onRight, onWrong, help }) {
  const canvas = useRef(null), [pot, setPot] = useState(null), [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true; const img = new Image();
    img.onload = () => { const c = canvas.current; if (!live || !c) return; c.width = 900; c.height = 900; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 900); g.drawImage(img, 0, 0, 900, 900); setReady(true); };
    img.src = lines(step.art);
    return () => { live = false; };
  }, [step]);
  function fill(spot) {
    if (pot !== step.colour) { onWrong(pot ? `That is ${pot}. Which one is ${step.colour}?` : 'First, choose a colour.'); return; }
    const c = canvas.current, g = c.getContext('2d', { willReadFrequently: true }), work = new FloodFill(g.getImageData(0, 0, c.width, c.height));
    work.fill(POTS[pot], Math.round(spot.seed[0] * c.width), Math.round(spot.seed[1] * c.height), 90);
    g.putImageData(work.imageData, 0, 0); onRight();
  }
  function tap(event) {
    if (solved || !ready || event.target.closest('button')) return;
    const [x, y] = place(event), spot = step.spots.find(s => onSpot(s.at, x, y));
    if (spot) fill(spot); else onWrong('Not there. Look again!');
  }
  return <div className="em-paint">
    <div className="em-art is-tap" data-testid="em-paint" data-ready={ready} onClick={tap}><canvas ref={canvas} aria-label="A picture to paint" role="img" />
      {help && !solved && <button type="button" className="em-ring" style={ring(step.spots[0].at)} aria-label="Paint here" onClick={() => fill(step.spots[0])} />}</div>
    {!solved && <div className="em-pots" role="group" aria-label="Colours">{Object.entries(POTS).map(([name, colour]) => <button key={name} type="button" aria-label={name} aria-pressed={pot === name} style={{ '--pot': colour }} onClick={() => { wake(); setPot(name); }} />)}</div>}
  </div>;
}

function Choices({ step, solved, onRight, onWrong, young }) {
  const options = useMemo(() => shuffled(step.options.map((o, i) => ({ text: o[0], more: o[1], extra: o[2], right: i === 0 }))), [step]);
  const [tried, setTried] = useState([]);
  function choose(o) {
    if (solved) return;
    if (o.right) { onRight(step.k === 'talk' ? o.more : ''); return; }
    setTried(t => [...t, o.text]); onWrong((step.pics ? o.extra : o.more) || 'Not this one. Look again!');
  }
  if (step.pics) return <div className={'em-pics' + (young ? ' is-young' : '')}>{options.map(o => <button key={o.text} type="button" data-right={o.right || undefined} className={solved && o.right ? 'is-right' : tried.includes(o.text) ? 'is-wrong' : ''} disabled={solved || tried.includes(o.text)} aria-label={o.more} onClick={() => choose(o)}>
    <img src={painted(o.text)} alt="" width="720" height="720" />{!young && <span>{o.more}</span>}</button>)}</div>;
  return <div className="em-options">{options.map(o => <button key={o.text} type="button" data-right={o.right || undefined} className={solved && o.right ? 'is-right' : tried.includes(o.text) ? 'is-wrong' : ''} disabled={solved || tried.includes(o.text)} onClick={() => choose(o)}>{o.text}</button>)}</div>;
}

function Build({ step, solved, onRight, onWrong }) {
  const words = useMemo(() => wordsOf(step.answer), [step]);
  const tiles = useMemo(() => shuffled([...words, ...(step.extra || [])].map((word, id) => ({ word, id }))), [step, words]);
  const [chosen, setChosen] = useState([]), [bad, setBad] = useState(-1);
  const said = chosen.map(c => c.word);
  function add(tile) {
    const now = [...chosen, tile]; setBad(-1); setChosen(now);
    if (now.length < words.length) return;
    const wrong = firstWrong(step.answer, now.map(c => c.word));
    if (wrong < 0) onRight(''); else { setBad(wrong); onWrong(step.tip || 'Almost! Check the order.'); }
  }
  return <div className="em-build">
    <p className={'em-line' + (solved ? ' is-right' : '')} aria-live="polite" data-testid="em-line">{solved ? sentence(step.answer, words) : chosen.length ? chosen.map((c, i) => <button key={c.id} type="button" className={bad >= 0 && i >= bad ? 'is-wrong' : ''} aria-label={'Take back ' + c.word} onClick={() => { setBad(-1); setChosen(chosen.filter(x => x.id !== c.id)); }}>{c.word}</button>) : <span>Tap the words in order.</span>}</p>
    {!solved && <div className="em-tiles">{tiles.map(t => { const used = chosen.some(c => c.id === t.id); return <button key={t.id} type="button" disabled={used || said.length >= words.length} onClick={() => add(t)}>{t.word}</button>; })}</div>}
  </div>;
}

function Player({ mission, onClose, onDone, onNext }) {
  const [at, setAt] = useState(0), [passed, setPassed] = useState(0), [solved, setSolved] = useState(false), [note, setNote] = useState(null), [misses, setMisses] = useState(0), [goTo, setGoTo] = useState(null);
  const step = at === null ? null : mission.steps[at], young = mission.age === 'a5', panel = useRef(null), top = useRef(null), next = useRef(null);
  const total = passed + stepsLeft(mission, at);
  const art = step?.art || [...mission.steps].slice(0, at ?? 0).reverse().find(s => s.art)?.art || mission.art;

  useEffect(() => { tally('english.start'); document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; hush(); }; }, []);
  useEffect(() => { if (step?.voice) speak(step.voice, .25); top.current?.focus(); panel.current?.scrollTo(0, 0); }, [step]);
  useEffect(() => { if (solved) next.current?.focus(); }, [solved]);
  useEffect(() => { const key = e => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [onClose]);

  function right(text = '') { setSolved(true); setNote({ good: true, text: typeof text === 'string' && text ? text : 'Yes! That’s it.' }); if (young) cheer(); }
  function wrong(text) { setMisses(m => m + 1); setNote({ text }); if (young) speak('again'); }
  function forward(to) {
    const n = nextStep(mission, at, to || goTo);
    setPassed(p => p + 1); setSolved(false); setNote(null); setMisses(0); setGoTo(null); setAt(n);
    if (n === null) { tally('english.end'); cheer(); onDone(mission); }
  }
  const parts = { solved, onRight: right, onWrong: wrong, help: misses >= 2 };
  const pip = !step ? wellDone : solved ? happy : note ? surprised : step.voice ? talking : standing;
  const big = step && (step.k === 'tap' || step.k === 'paint');

  return <div className={'em-play is-' + mission.age} role="dialog" aria-modal="true" aria-label={mission.title} data-testid="em-play" onPointerDown={wake}>
    <header><button type="button" className="em-close" aria-label="Close" onClick={onClose}><X size={24} /></button>
      <div className="em-bar" role="progressbar" aria-label="Mission" aria-valuemin="0" aria-valuemax={total} aria-valuenow={passed}><i style={{ width: `${passed / total * 100}%` }} /></div></header>
    {step ? <div className="em-stage" key={at}>
      {step.k === 'tap' ? <Tap step={step} {...parts} /> : step.k === 'paint' ? <Paint step={step} {...parts} /> : !(step.pics && young) && <Art id={art} />}
      <section ref={panel} className={'em-panel' + (step.pics && young ? ' is-wide' : '')}>
        <div className="em-say"><img src={pip} alt="" width="120" height="120" />
          <div><h2 ref={top} tabIndex="-1" className={young || step.k === 'say' ? 'is-big' : ''}>{step.k === 'say' && <small>Your turn. Say it out loud:</small>}{step.text || (step.k === 'talk' ? step.who + ' says:' : step.ask)}</h2>
            {step.voice && <button type="button" className="em-hear" onClick={() => { wake(); speak(step.voice); }}><Volume2 size={20} aria-hidden="true" /> Hear Pip</button>}</div></div>
        {step.k === 'talk' && <blockquote>{step.text && <b>{step.who}</b>}{step.line}</blockquote>}
        {step.ask && step.text && <h3>{step.ask}</h3>}
        {step.k === 'talk' && <h3>What do you say?</h3>}
        {(step.k === 'pick' || step.k === 'talk') && <Choices step={step} young={young} {...parts} />}
        {step.k === 'go' && <div className="em-options is-go">{step.options.map(([text, to]) => <button key={to} type="button" data-right onClick={() => forward(to)}>{text} <ArrowRight size={20} aria-hidden="true" /></button>)}</div>}
        {step.k === 'build' && <Build step={step} {...parts} />}
        {step.k === 'say' && <button type="button" className="em-main" data-testid="em-said" onClick={() => forward()}><Check size={22} aria-hidden="true" /> I said it!</button>}
        {note && <p className={'em-note' + (note.good ? ' is-good' : '')} role="status">{note.text}</p>}
        {big && !solved && misses === 1 && <button type="button" className="em-help" onClick={() => setMisses(2)}><Lightbulb size={20} aria-hidden="true" /> Show me</button>}
        {solved && <button type="button" ref={next} className="em-main" data-testid="em-next" onClick={() => forward()}>Next <ArrowRight size={22} aria-hidden="true" /></button>}
      </section>
    </div> : <div className="em-stage is-end">
      <Art id={mission.art} />
      <section className="em-panel">
        <div className="em-say"><img src={wellDone} alt="" width="120" height="120" /><div><h2 ref={top} tabIndex="-1" className="is-big">Mission complete!</h2><p>{mission.end}</p></div></div>
        <dl className="em-words">{mission.words.map(([word, means, sign]) => <div key={word}><dt>{sign && <span aria-hidden="true">{sign}</span>}{word}</dt><dd>{means}</dd></div>)}</dl>
        <p className="em-real"><b>Try it for real</b>{mission.try}</p>
        <div className="em-after"><button type="button" className="em-main" data-testid="em-another" onClick={onNext}>Next mission <ArrowRight size={22} aria-hidden="true" /></button>
          <button type="button" className="em-plain" data-testid="em-home" onClick={onClose}>All missions</button></div>
      </section>
    </div>}
  </div>;
}

function Remember({ words, box, onClose, onAnswer, onDone }) {
  const [round] = useState(() => rememberRound(words, box)), [at, setAt] = useState(0), [tried, setTried] = useState([]), [solved, setSolved] = useState(false), [first, setFirst] = useState(0);
  const q = round[at], next = useRef(null);
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);
  useEffect(() => { if (solved) next.current?.focus(); }, [solved]);
  function choose(word) {
    if (word !== q.word) { setTried(t => [...t, word]); return; }
    setSolved(true); onAnswer(q.word, !tried.length); if (!tried.length) setFirst(n => n + 1);
  }
  function forward() { setTried([]); setSolved(false); if (at + 1 === round.length) { tally('english.words'); cheer(); onDone(); } setAt(at + 1); }
  return <div className="em-play is-words" role="dialog" aria-modal="true" aria-label="Remember" data-testid="em-remember" onPointerDown={wake}>
    <header><button type="button" className="em-close" aria-label="Close" onClick={onClose}><X size={24} /></button><div className="em-bar"><i style={{ width: `${at / round.length * 100}%` }} /></div></header>
    <div className="em-stage is-solo"><section className="em-panel">{q ? <>
      <div className="em-say"><img src={solved ? happy : tried.length ? surprised : standing} alt="" width="120" height="120" /><div><small>Which word is it?</small><h2>{q.means}</h2></div></div>
      <div className="em-options">{q.options.map(w => <button key={w} type="button" data-right={w === q.word || undefined} className={solved && w === q.word ? 'is-right' : tried.includes(w) ? 'is-wrong' : ''} disabled={solved || tried.includes(w)} onClick={() => choose(w)}>{w}</button>)}</div>
      {solved && <button type="button" ref={next} className="em-main" data-testid="em-next" onClick={forward}>Next <ArrowRight size={22} aria-hidden="true" /></button>}
    </> : <><div className="em-say"><img src={wellDone} alt="" width="120" height="120" /><div><h2 className="is-big">{first} of {round.length} right first time</h2><p>The words you missed will come back first next time.</p></div></div>
      <button type="button" className="em-main" data-testid="em-home" onClick={onClose}>All missions</button></>}</section></div>
  </div>;
}

// Three real things to do. The picture is grey until the child has done it, then it turns to full colour.
function Challenge({ day, age, onClose, onDone }) {
  const [at, setAt] = useState(0), [lit, setLit] = useState(false), next = useRef(null), act = day.acts[at];
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; hush(); }; }, []);
  useEffect(() => { if (act?.[2]) speak(act[2], .25); setLit(false); }, [act]);
  useEffect(() => { if (lit) next.current?.focus(); }, [lit]);
  function did() { setLit(true); cheer(); }
  function forward() { if (at + 1 === day.acts.length) onDone(); setAt(at + 1); }
  return <div className={'em-play is-' + age} role="dialog" aria-modal="true" aria-label={day.name} data-testid="em-challenge" onPointerDown={wake}>
    <header><button type="button" className="em-close" aria-label="Close" onClick={onClose}><X size={24} /></button><div className="em-bar"><i style={{ width: `${(at + (lit ? 1 : 0)) / day.acts.length * 100}%` }} /></div></header>
    {act ? <div className="em-stage"><button type="button" className={'em-art em-light' + (lit ? ' is-lit' : '')} aria-label="I did it" disabled={lit} onClick={did}><img key={act[0]} src={painted(act[0])} alt="" width="720" height="720" draggable="false" /></button>
      <section className="em-panel"><div className="em-say"><img src={lit ? happy : talking} alt="" width="120" height="120" /><div><h2>{act[1]}</h2>
        {act[2] && <button type="button" className="em-hear" onClick={() => { wake(); speak(act[2]); }}><Volume2 size={20} aria-hidden="true" /> Hear Pip</button>}</div></div>
        {lit ? <button type="button" ref={next} className="em-main" data-testid="em-next" onClick={forward}>Next <ArrowRight size={22} aria-hidden="true" /></button>
          : <button type="button" className="em-main" data-testid="em-did" onClick={did}><Check size={22} aria-hidden="true" /> I did it!</button>}</section></div>
      : <div className="em-stage is-solo"><section className="em-panel"><div className="em-say"><img src={wellDone} alt="" width="120" height="120" /><div><h2 className="is-big">You did all three!</h2></div></div>
        <div className="em-trio">{day.acts.map(a => <img key={a[0]} src={painted(a[0])} alt="" width="220" height="220" />)}</div>
        <button type="button" className="em-main" data-testid="em-home" onClick={onClose}>All missions</button></section></div>}
  </div>;
}

// Three months as one picture a day, a week at a time. A finished day is in full colour; today's is the big one.
const dayArt = day => day.mission ? missionOf(day.mission).art : day.art, LAST = PLAN / 7;
function Week({ age, progress, onStart, onAgain }) {
  const { d, wait } = planOf(progress.plan, age), over = d >= PLAN, at = over ? PLAN - 1 : wait ? d - 1 : d, day = DAYS[age][at], lit = over || wait, name = day.mission ? missionOf(day.mission).title : day.name, week = Math.floor(at / 7), first = week * 7;
  return <section className="em-week" data-testid="em-week">
    <button type="button" className={'em-art em-light em-today' + (lit ? ' is-lit' : '')} data-testid="em-today" disabled={lit} aria-label={lit ? name + ', finished' : 'Start ' + name} onClick={() => onStart(day)}>
      <img src={painted(dayArt(day))} alt="" width="720" height="720" />{!lit && <b aria-hidden="true"><Play size={34} fill="currentColor" /></b>}</button>
    <div><h2>{over ? 'You finished all three months!' : `Day ${at + 1}: ${name}`}</h2>
      <p>{over ? 'Ninety-one days of English, all in colour.' : wait ? `${d % 7 ? 'Today' : `Week ${week + 1}`} is in colour! Day ${d + 1} opens tomorrow.` : 'Finish it to turn the picture to full colour.'}</p>
      <h3 data-testid="em-week-name">Week {week + 1} of {LAST}: {WEEKS[age][week]}</h3>
      <ol aria-label={`${Math.min(d - first, 7)} of 7 days finished this week`}>{DAYS[age].slice(first, first + 7).map((one, i) => <li key={first + i} className={'em-light' + (first + i < d ? ' is-lit' : '') + (first + i === at && !lit ? ' is-now' : '')}><img src={painted(dayArt(one))} alt={`Day ${first + i + 1}${first + i < d ? ', finished' : ''}`} width="96" height="96" /></li>)}</ol>
      <div className="em-months" role="img" aria-label={`${d} of ${PLAN} days finished`}>{Array.from({ length: LAST }, (_, i) => <i key={i}><b style={{ width: Math.max(0, Math.min(1, (d - i * 7) / 7)) * 100 + '%' }} /></i>)}</div>
      {over ? <button type="button" className="em-plain" data-testid="em-week-again" onClick={onAgain}><RotateCcw size={19} aria-hidden="true" /> Play all three months again</button>
        : !wait && <button type="button" className="em-main" onClick={() => onStart(day)}>Start <ArrowRight size={22} aria-hidden="true" /></button>}</div>
  </section>;
}

function EnglishMissions() {
  const [progress, setProgress] = useState(readProgress);
  const [age, setAge] = useState(() => [missionOf(ASKED.get('m'))?.age, ASKED.get('age'), progress.age].find(a => AGES.some(x => x.id === a)) || 'a5');
  const [playing, setPlaying] = useState(null), [again, setAgain] = useState(false), [doing, setDoing] = useState(null), [pack, setPack] = useState(null), [first, setFirst] = useState(''), [quick, setQuick] = useState(null), [story, setStory] = useState(null), [offline, setOffline] = useState(APP), asked = missionOf(ASKED.get('m'));
  const words = wordsKnown(progress.done), list = MISSIONS.filter(m => m.age === age), band = AGES.find(a => a.id === age);
  const keep = change => { const now = readProgress(), n = { ...now, ...change(now) }; saveProgress(n); setProgress(old => ({ ...n, done: [...new Set([...old.done, ...n.done])] })); };

  useEffect(() => {
    loadColoringFonts().catch(() => {}); tallyOnce('english.open'); if (ASKED.get('from') === 'telegram') tallyOnce('english.telegram');
    if (APP || !('serviceWorker' in navigator) || !import.meta.env.PROD) return undefined;
    let tries = 0, later = 0;
    const heard = e => { if (e.data?.ready) setOffline(true); else if (e.data && tries < 5) { tries += 1; later = setTimeout(send, tries * 15000); } };
    navigator.serviceWorker.addEventListener('message', heard);
    // After the page is up, every picture and sound is kept on the device, so all missions work without internet.
    const send = async () => {
      try {
        await navigator.serviceWorker.register('./sw.js');
        const { active } = await navigator.serviceWorker.ready, arts = Object.keys(ALT), meal = mealBox ? (await mealBox()).MEAL_FILES : [];
        const page = new URL('./', location.href).href, icons = ['../favicon.ico', '../favicon.svg'], own = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && !u.endsWith('/sw.js'));
        const code = [...document.querySelectorAll('script[src], link[rel=stylesheet], link[rel=modulepreload]')].map(e => e.src || e.href);
        active.postMessage({ files: [...new Set([page, ...own, ...code, ...[...icons, happy, hello, standing, surprised, talking, wellDone, ...SOUND_FILES, ...meal, ...arts.map(painted), ...MISSIONS.flatMap(m => m.steps.filter(s => s.k === 'paint').map(s => lines(s.art)))].map(u => new URL(u, page).href)])].filter(u => u.startsWith(location.origin)) });
      } catch { /* Without it the page simply needs internet. */ }
    };
    const timer = setTimeout(send, 2500);
    return () => { clearTimeout(timer); clearTimeout(later); navigator.serviceWorker.removeEventListener('message', heard); };
  }, []);

  // The day is ticked when its mission, word round or real-life task is finished.
  const tick = () => { const now = readProgress().plan, plan = dayDone(now, age); if (plan !== now) { tallyOnce('english.day'); keep(() => ({ plan })); } };
  const played = id => keep(p => ({ games: { ...p.games, ['quick-' + age]: [...new Set([...(p.games['quick-' + age] || []), id])] } }));
  const today = DAYS[age][planOf(progress.plan, age).d] || {};
  const start = m => { wake(); setPlaying(m); };
  const after = m => { const all = MISSIONS.filter(x => x.age === m.age); return all.find(x => !progress.done.includes(x.id) && x.id !== m.id) || all[(all.indexOf(m) + 1) % all.length]; };
  return <>
    <header className="em-top"><a href={APP ? '../coloring/index.html' : '../'}><ArrowLeft size={18} aria-hidden="true" /> Trendy</a>{offline && <span data-testid="em-offline"><Check size={17} aria-hidden="true" /> Works without internet</span>}</header>
    <main className={'em is-' + age}>
      <div className="em-hero"><div><h1>English Missions with Trendy Pip</h1><p>Don’t study it. Do it. Pick your age and start a five-minute mission.</p>
        {asked && !progress.done.includes(asked.id) && <button type="button" className="em-main" data-testid="em-asked" onClick={() => start(asked)}>Start “{asked.title}” <ArrowRight size={22} aria-hidden="true" /></button>}</div>
        <img src={hello} alt="Trendy Pip waving" width="300" height="300" /></div>
      <div className="em-ages" role="group" aria-label="Age">{AGES.map(a => <button key={a.id} type="button" className={'is-' + a.id} data-testid={'em-' + a.id} aria-pressed={age === a.id} onClick={() => { setAge(a.id); keep(() => ({ age: a.id })); }}><small>Age</small>{a.ages}</button>)}</div>
      <Week age={age} progress={progress} onStart={day => { wake(); if (day.mission) start(missionOf(day.mission)); else if (day.remember) setAgain(true); else if (day.story) setStory(STORIES[age]); else if (day.tale) setStory(day.tale); else if (day.quick) setQuick(day.quick); else if (day.pack) { setFirst(day.game); setPack(PACKS.find(k => k.id === day.pack)); } else setDoing(day); }} onAgain={() => keep(p => ({ plan: { ...p.plan, [age]: { d: 0, on: '' } } }))} />
      {MealBox && <div className="mb-hold"><Suspense fallback={null}><MealBox /></Suspense></div>}
      <h2>A story and quick games for ages {band.ages}</h2>
      <div className="em-packs is-quick">{[{ id: 'story', name: STORIES[age].title, art: STORIES[age].scenes[0].art }, ...QUICK[age]].map(g => { const done = (progress.games['quick-' + age] || []).includes(g.id); return <button key={g.id} type="button" className={'is-' + age} data-testid={'em-q-' + g.id} onClick={() => { wake(); if (g.id === 'story') setStory(STORIES[age]); else setQuick(g); }}><img src={painted(g.art)} alt="" width="720" height="576" loading="lazy" /><strong>{g.name}</strong><small aria-label={done ? 'finished' : 'not finished yet'}><i className={done ? 'is-on' : ''} /></small></button>; })}</div>
      <h2>Play with words</h2>
      <p className="em-lead">New to English? Start here. Tap, listen and play.</p>
      <div className="em-packs">{PACKS.map(k => <button key={k.id} type="button" className={'is-' + k.tone} data-testid={'em-p-' + k.id} onClick={() => { wake(); setFirst(''); setPack(k); }}><img src={painted(k.art)} alt="" width="720" height="576" loading="lazy" /><strong>{k.name}</strong><small aria-label={`${(progress.games[k.id] || []).length} of 6 games finished`}>{GAMES.map(([id]) => <i key={id} className={(progress.games[k.id] || []).includes(id) ? 'is-on' : ''} />)}</small></button>)}</div>
      <h2>{band.name}</h2>
      <div className="em-list">{list.map(m => <button key={m.id} type="button" data-testid={'em-m-' + m.id} onClick={() => start(m)}>
        <img src={painted(m.art)} alt="" width="720" height="720" loading="lazy" /><span><strong>{m.title}</strong><small>{m.about}</small></span>{progress.done.includes(m.id) && <i><Check size={18} aria-hidden="true" /> Done</i>}</button>)}</div>
      {words.length > 0 && <section className="em-known" data-testid="em-known"><div><h2>{words.length} words you have met</h2><p>Words stay when you meet them again. Play a quick round.</p></div>
        <button type="button" className="em-main" data-testid="em-again" onClick={() => { wake(); setAgain(true); }}><RotateCcw size={20} aria-hidden="true" /> Remember</button></section>}
      <section className="em-adults"><h2>For grown-ups</h2>
        <p>Every mission was written and checked by hand. There is no AI chat, no sign-up and no place to type a name. What your child finishes is saved on this device only.</p>
        <p>Play the first one together, and do the “Try it for real” idea at home. That is where the English stays.</p></section>
    </main>
    {playing && <Player key={playing.id} mission={playing} onClose={() => setPlaying(null)} onDone={m => { keep(p => ({ done: p.done.includes(m.id) ? p.done : [...p.done, m.id] })); if (today.mission === m.id) tick(); }} onNext={() => setPlaying(after(playing))} />}
    {pack && <WordGames pack={pack} first={first} played={progress.games[pack.id] || []} onClose={() => setPack(null)} onPlayed={id => { keep(p => ({ games: { ...p.games, [pack.id]: [...new Set([...(p.games[pack.id] || []), id])] } })); if (today.pack === pack.id && today.game === id) tick(); }} />}
    {story && <Story story={story} age={age} onClose={() => setStory(null)} onDone={() => { if (story === STORIES[age]) played('story'); if (today.story ? story === STORIES[age] : today.tale === story) tick(); }} />}
    {quick && <Quick game={quick} age={age} onClose={() => setQuick(null)} onDone={() => { if (QUICK[age].includes(quick)) played(quick.id); if (today.quick === quick) tick(); }} />}
    {doing && <Challenge day={doing} age={age} onClose={() => setDoing(null)} onDone={tick} />}
    {again && <Remember words={words} box={progress.box} onDone={() => { if (today.remember) tick(); }} onClose={() => setAgain(false)} onAnswer={(word, right) => keep(p => ({ box: { ...p.box, [word]: right ? (Number(p.box[word]) || 0) + 1 : 0 } }))} />}
    <MobileTabBar active="english" lang="en" basePrefix="../" />
  </>;
}

createRoot(document.getElementById('root')).render(<EnglishMissions />);
