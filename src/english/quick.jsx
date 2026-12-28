import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, RotateCcw, X } from 'lucide-react';
import { tally } from '../report.js';
import { Hear, Pic } from './games.jsx';
import { shuffled } from './progress.js';
import { cheer, hush, speak, wake } from './sound.js';
import { PACKS } from './words.js';
import happy from './pip-happy.svg';
import surprised from './pip-surprised.svg';
import talking from './pip-talking.svg';
import wellDone from './pip-well-done.svg';

const WORD = Object.fromEntries(PACKS.flatMap(p => p.words).map(w => [w.word, w]));
const Say = ({ face, children }) => <div className="em-say"><img src={face} alt="" width="120" height="120" /><div>{children}</div></div>;
const Note = ({ good, children }) => <p className={'em-note' + (good ? ' is-good' : '')} role="status">{children}</p>;

// Pip says something about the picture. Is it true?
function Look({ q, solve, solved }) {
  const [no, setNo] = useState(false);
  useEffect(() => { speak(q.voice, .4); }, [q]);
  return <><div className="em-art"><Pic w={q} /></div><section className="em-panel"><Say face={solved ? happy : no ? surprised : talking}><h2>{q.text}</h2><Hear w={q} /></Say>
    {solved ? <Note good>{q.yes ? 'Yes! That’s true.' : 'No! ' + q.why}</Note> : no && <Note>Look again, and listen.</Note>}
    {!solved && <div className="em-yesno">{[true, false].map(v => <button key={String(v)} type="button" data-right={v === q.yes || undefined} className={v ? 'is-yes' : 'is-no'} onClick={() => { if (v === q.yes) { hush(); solve(); } else { setNo(true); speak(q.voice); } }}>{v ? <Check size={34} aria-hidden="true" /> : <X size={34} aria-hidden="true" />}{v ? 'Yes' : 'No'}</button>)}</div>}</section></>;
}
// Three belong together. One does not.
function Odd({ q, solve, solved }) {
  const cards = useMemo(() => shuffled(q.words.map(w => WORD[w])), [q]), [tried, setTried] = useState([]), odd = WORD[q.words[0]];
  useEffect(() => { speak('odd', .3); }, [q]);
  return <section className="em-panel em-game"><Say face={solved ? happy : tried.length ? surprised : talking}><h2>{solved ? odd.says + '!' : 'Which one is different?'}</h2>{!solved && <Hear w={{ voice: 'odd' }} />}</Say>
    <div className="em-pics is-four">{cards.map(w => <button key={w.word} type="button" data-right={w === odd || undefined} aria-label={w.word} className={solved && w === odd ? 'is-right' : tried.includes(w) ? 'is-wrong' : ''} disabled={solved || tried.includes(w)} onClick={() => { speak(w.voice); if (w === odd) solve(); else setTried(t => [...t, w]); }}><Pic w={w} /></button>)}</div></section>;
}
// Tap the word that is wrong, and it changes.
function Fix({ q, solve, solved }) {
  const words = q.text.split(' '), [no, setNo] = useState(-1), clean = w => w.replace(/[.,?!]/g, '');
  return <><div className="em-art"><Pic w={q} /></div><section className="em-panel"><Say face={solved ? happy : no > -1 ? surprised : talking}><p>{solved ? 'Fixed!' : 'One word is wrong. Tap it.'}</p></Say>
    <div className="em-fix">{words.map((w, i) => { const bad = clean(w) === q.wrong; return <button key={i} type="button" data-right={bad || undefined} disabled={solved} className={solved && bad ? 'is-right' : no === i ? 'is-wrong' : ''} onClick={() => { if (bad) { setNo(-1); solve(); } else setNo(i); }}>{solved && bad ? w.replace(q.wrong, q.right) : w}</button>; })}</div>
    {solved ? <Note good>{q.why}</Note> : no > -1 && <Note>That word is fine. Read it aloud and try again.</Note>}</section></>;
}
// Choose the line, hear Pip, then say it.
function SayIt({ q, solve, solved }) {
  const young = !q.wrong.length, options = useMemo(() => shuffled([[q.line, ''], ...q.wrong]), [q]), [found, setFound] = useState(young), [bad, setBad] = useState(null);
  useEffect(() => { if (young) speak(q.voice, .4); }, [q, young]);
  return <><div className="em-art"><Pic w={q} /></div><section className="em-panel"><Say face={solved ? happy : bad ? surprised : talking}><p>{q.when}</p>{found && <><h2>{q.line}</h2><Hear w={q} /></>}</Say>
    {!found && <><h3 className="em-ask">What do you say?</h3><div className="em-options">{options.map(o => <button key={o[0]} type="button" data-right={!o[1] || undefined} className={bad === o ? 'is-wrong' : ''} onClick={() => { if (o[1]) setBad(o); else { setBad(null); setFound(true); speak(q.voice); } }}>{o[0]}</button>)}</div>{bad && <Note>{bad[1]}</Note>}</>}
    {found && !solved && <button type="button" className="em-main" data-testid="em-said" onClick={() => { hush(); solve(); }}><Check size={22} aria-hidden="true" /> I said it out loud!</button>}</section></>;
}

// One word is missing. The right one drops into its place.
function Gap({ q, solve, solved }) {
  const options = useMemo(() => shuffled(q.options), [q]), [no, setNo] = useState([]), [before, after] = q.text.split('___');
  return <><div className="em-art"><Pic w={q} /></div><section className="em-panel"><Say face={solved ? happy : no.length ? surprised : talking}><p>Which word is missing?</p><h2>{before}<b className={'em-gap' + (solved ? ' is-right' : '')}>{solved ? q.options[0] : <span aria-label="missing word" />}</b>{after}</h2></Say>
    {!solved && <div className="em-options">{options.map(o => { const right = o === q.options[0]; return <button key={o} type="button" data-right={right || undefined} disabled={no.includes(o)} className={no.includes(o) ? 'is-wrong' : ''} onClick={() => { if (right) solve(); else setNo([...no, o]); }}>{o}</button>; })}</div>}
    {solved ? <Note good>{q.why}</Note> : no.length > 0 && <Note>Read the whole sentence with that word. Does it work?</Note>}</section></>;
}

const PLAY = { look: Look, odd: Odd, fix: Fix, say: SayIt, gap: Gap };
export default function Quick({ game, age, onClose, onDone }) {
  const [run, setRun] = useState(0), round = useMemo(() => shuffled(game.items), [game, run]), [at, setAt] = useState(0), [solved, setSolved] = useState(false), [over, setOver] = useState(false), next = useRef(null), Play = PLAY[game.id];
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; hush(); }; }, []);
  useEffect(() => { if (solved) next.current?.focus(); }, [solved]);
  function forward() { setSolved(false); if (at + 1 < round.length) { setAt(at + 1); return; } setOver(true); cheer(); tally('english.quick'); onDone(); }
  return <div className={'em-play is-' + age} role="dialog" aria-modal="true" aria-label={game.name} data-testid="em-quick" onPointerDown={wake}>
    <header><button type="button" className="em-close" aria-label="Close" onClick={onClose}><X size={24} /></button><div className="em-bar"><i style={{ width: (over ? 1 : (at + (solved ? 1 : 0)) / round.length) * 100 + '%' }} /></div></header>
    <div className={'em-stage' + (over || game.id === 'odd' ? ' is-solo is-games' : '')}>{over ? <section className="em-panel"><Say face={wellDone}><h2 className="is-big">You did it!</h2></Say>
      <div className="em-after"><button type="button" className="em-main" data-testid="em-home" onClick={onClose}>Finish</button><button type="button" className="em-plain" onClick={() => { setAt(0); setOver(false); setRun(n => n + 1); }}><RotateCcw size={19} aria-hidden="true" /> Again</button></div></section>
      : <Play key={run + '-' + at} q={round[at]} solved={solved} solve={() => setSolved(true)} />}</div>
    {solved && <button type="button" ref={next} className="em-main em-forward" data-testid="em-next" onClick={forward}>Next <ArrowRight size={22} aria-hidden="true" /></button>}
  </div>;
}
