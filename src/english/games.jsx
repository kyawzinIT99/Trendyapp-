import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Ear, HelpCircle, Layers, Puzzle, RotateCcw, Search as Lens, Type, Volume2, X } from 'lucide-react';
import { tally } from '../report.js';
import { shuffled } from './progress.js';
import { cheer, hush, speak, wake } from './sound.js';
import { GAMES, letters, others, pairCards, pieces, quiz, SIZE, wordSearch } from './words.js';
import happy from './pip-happy.svg';
import surprised from './pip-surprised.svg';
import talking from './pip-talking.svg';
import wellDone from './pip-well-done.svg';

const painted = id => `../painted/${id}.webp`;
const ICONS = { listen: Ear, pairs: Layers, jigsaw: Puzzle, spell: Type, riddle: HelpCircle, search: Lens };
export const Pic = ({ w }) => <img src={painted(w.art)} alt="" width="360" height="360" draggable="false" />;
export const Hear = ({ w, big }) => <button type="button" className={big ? 'em-hear is-big' : 'em-hear'} onClick={() => { wake(); speak(w.voice); }}><Volume2 size={big ? 34 : 20} aria-hidden="true" /> Hear Pip</button>;

// Hear a word, or read a riddle, and tap its picture.
function Find({ words, riddle, onStep, onEnd }) {
  const round = useMemo(() => quiz(words, shuffled), [words]), [at, setAt] = useState(0), [tried, setTried] = useState([]), [solved, setSolved] = useState(false), next = useRef(null), q = round[at];
  useEffect(() => { if (!riddle) speak(q.voice, .3); }, [q, riddle]);
  useEffect(() => { if (solved) next.current?.focus(); }, [solved]);
  function choose(o) { if (o.word === q.word) { setSolved(true); speak(q.voice); onStep((at + 1) / round.length); } else { setTried(t => [...t, o.word]); speak(riddle ? o.voice : 'again'); } }
  function forward() { if (at + 1 === round.length) { onEnd(); return; } setTried([]); setSolved(false); setAt(at + 1); }
  return <section className="em-panel em-game"><div className="em-say"><img src={solved ? happy : tried.length ? surprised : talking} alt="" width="120" height="120" /><div>
    {riddle ? <h2>{q.riddle}</h2> : solved ? <h2>{q.says}!</h2> : <Hear w={q} big />}{riddle && solved && <p>{q.says}!</p>}</div></div>
    <div className="em-pics is-four">{q.options.map(o => <button key={o.word} type="button" data-right={o.word === q.word || undefined} aria-label={solved || tried.includes(o.word) ? o.word : 'Picture'} className={solved && o.word === q.word ? 'is-right' : tried.includes(o.word) ? 'is-wrong' : ''} disabled={solved || tried.includes(o.word)} onClick={() => choose(o)}><Pic w={o} /></button>)}</div>
    {solved && <button type="button" ref={next} className="em-main" data-testid="em-next" onClick={forward}>Next <ArrowRight size={22} aria-hidden="true" /></button>}
  </section>;
}

// Turn two cards: a picture and its word.
function Pairs({ words, onStep, onEnd }) {
  const cards = useMemo(() => pairCards(words, shuffled), [words]), [open, setOpen] = useState([]), [found, setFound] = useState([]), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  function turn(card) {
    if (open.length === 2 || open.includes(card) || found.includes(card.w.word)) return;
    const now = [...open, card]; setOpen(now); speak(card.w.voice);
    if (now.length < 2) return;
    const same = now[0].w === now[1].w;
    timer.current = setTimeout(() => {
      setOpen([]); if (!same) return;
      const all = [...found, card.w.word]; setFound(all); onStep(all.length / words.length); if (all.length === words.length) timer.current = setTimeout(onEnd, 700);
    }, same ? 550 : 1100);
  }
  return <section className="em-panel em-game"><div className="em-cards">{cards.map((c, i) => { const up = open.includes(c) || found.includes(c.w.word);
    return <button key={c.key} type="button" data-word={c.w.word} data-up={up || undefined} className={found.includes(c.w.word) ? 'is-right' : up ? 'is-up' : ''} aria-label={up ? (c.face === 'word' ? 'Word: ' : 'Picture: ') + c.w.word : `Card ${i + 1}`} onClick={() => turn(c)}>{up ? c.face === 'word' ? <b>{c.w.word}</b> : <Pic w={c.w} /> : <span aria-hidden="true">★</span>}</button>; })}</div></section>;
}

// Put the letters in order. A right letter stays, a wrong one just waits.
function Spell({ words, onStep, onEnd }) {
  const round = useMemo(() => shuffled(words).slice(0, 4).map(w => ({ ...w, tiles: letters(w.word, shuffled) })), [words]), [at, setAt] = useState(0), [used, setUsed] = useState([]), [no, setNo] = useState(-1), next = useRef(null);
  const q = round[at], answer = q.word.replace(' ', ''), solved = used.length === answer.length;
  useEffect(() => { speak(q.voice, .3); }, [q]);
  useEffect(() => { if (solved) { speak(q.voice); next.current?.focus(); } }, [solved, q]);
  function tap(i) { if (q.tiles[i] !== answer[used.length]) { setNo(i); return; } setNo(-1); if (used.length + 1 === answer.length) onStep((at + 1) / round.length); setUsed([...used, i]); }
  function forward() { if (at + 1 === round.length) { onEnd(); return; } setUsed([]); setNo(-1); setAt(at + 1); }
  let n = -1;
  return <section className="em-panel em-game is-spell"><div className={'em-art'}><Pic w={q} /></div><div className="em-say"><img src={solved ? happy : no > -1 ? surprised : talking} alt="" width="120" height="120" /><div><Hear w={q} /></div></div>
    <div className="em-slots" aria-label={solved ? q.word : `${used.length} of ${answer.length} letters`}>{[...q.word].map((c, i) => { if (c === ' ') return <i key={i} className="is-gap" />; n += 1; return <i key={i} className={n < used.length ? 'is-full' : n === used.length ? 'is-next' : ''}>{n < used.length ? c : ''}</i>; })}</div>
    {solved ? <button type="button" ref={next} className="em-main" data-testid="em-next" onClick={forward}>Next <ArrowRight size={22} aria-hidden="true" /></button>
      : <div className="em-letters">{q.tiles.map((c, i) => <button key={at + '-' + i} type="button" data-letter={c} className={no === i ? 'is-wrong' : ''} disabled={used.includes(i)} onClick={() => tap(i)}>{c}</button>)}</div>}
  </section>;
}

// Swap nine pieces, then say what the picture is.
function Jigsaw({ words, onStep, onEnd }) {
  const round = useMemo(() => shuffled(words).slice(0, 2).map(w => ({ ...w, options: shuffled([w, ...others(words, w, 2, shuffled)]) })), [words]), [at, setAt] = useState(0), [order, setOrder] = useState(() => pieces(shuffled)), [hold, setHold] = useState(-1), [tried, setTried] = useState([]), [named, setNamed] = useState(false), next = useRef(null);
  const q = round[at], whole = order.every((p, i) => p === i);
  useEffect(() => { if (named) next.current?.focus(); }, [named]);
  function tap(i) { if (whole) return; if (hold < 0) { setHold(i); return; } if (hold !== i) { const o = [...order]; [o[i], o[hold]] = [o[hold], o[i]]; setOrder(o); } setHold(-1); }
  function choose(o) { if (o.word === q.word) { setNamed(true); speak(q.voice); onStep((at + 1) / round.length); } else { setTried(t => [...t, o.word]); speak(o.voice); } }
  function forward() { if (at + 1 === round.length) { onEnd(); return; } setOrder(pieces(shuffled)); setTried([]); setNamed(false); setAt(at + 1); }
  return <section className="em-panel em-game is-jigsaw"><div className={'em-jigsaw' + (whole ? ' is-whole' : '')}>{order.map((p, i) => <button key={i} type="button" data-piece={p} aria-label={`Piece ${i + 1}`} aria-pressed={hold === i} className={hold === i ? 'is-held' : ''} disabled={whole} onClick={() => tap(i)} style={{ backgroundImage: `url(${painted(q.art)})`, backgroundPosition: `${p % 3 * 50}% ${Math.floor(p / 3) * 50}%` }} />)}</div>
    <div><div className="em-say"><img src={named ? happy : tried.length ? surprised : talking} alt="" width="120" height="120" /><div><h2>{named ? q.says + '!' : whole ? 'What is it?' : 'Tap two pieces to swap them.'}</h2></div></div>
      {whole && !named && <div className="em-options">{q.options.map(o => <button key={o.word} type="button" data-right={o.word === q.word || undefined} className={tried.includes(o.word) ? 'is-wrong' : ''} disabled={tried.includes(o.word)} onClick={() => choose(o)}>{o.word}</button>)}</div>}
      {named && <button type="button" ref={next} className="em-main" data-testid="em-next" onClick={forward}>Next <ArrowRight size={22} aria-hidden="true" /></button>}</div></section>;
}

// Tap the first letter of a word, then its last letter.
function WordSearch({ words, onStep, onEnd }) {
  const { grid, spots } = useMemo(() => wordSearch(words), [words]), [from, setFrom] = useState(-1), [found, setFound] = useState([]), [no, setNo] = useState(false), all = found.length === words.length, key = w => w.word.replace(' ', '');
  const lit = new Set(found.flatMap(w => spots[key(w)]));
  function tap(c) {
    if (from < 0) { setNo(false); setFrom(c); return; }
    setFrom(-1); if (c === from) return;
    const w = words.find(x => { const s = spots[key(x)]; return !found.includes(x) && ((s[0] === from && s.at(-1) === c) || (s[0] === c && s.at(-1) === from)); });
    if (!w) { setNo(true); return; }
    setNo(false); speak(w.voice); setFound([...found, w]); onStep((found.length + 1) / words.length);
  }
  return <section className="em-panel em-game is-search"><div><p className="em-how" role="status">{all ? 'You found them all!' : no ? 'Not a word yet. Try again.' : from < 0 ? 'Tap the first letter of a word.' : 'Now tap its last letter.'}</p>
    <div className="em-grid" style={{ '--n': SIZE }}>{grid.map((l, c) => <button key={c} type="button" data-c={c} aria-label={`${l}, row ${Math.floor(c / SIZE) + 1}, column ${c % SIZE + 1}`} aria-pressed={from === c} className={from === c ? 'is-from' : lit.has(c) ? 'is-lit' : ''} onClick={() => tap(c)}>{l}</button>)}</div></div>
    <div><div className="em-find">{words.map(w => <button key={w.word} type="button" className={found.includes(w) ? 'is-right' : ''} onClick={() => speak(w.voice)}><Pic w={w} /><b>{w.word}</b>{found.includes(w) && <Check size={20} aria-label="found" />}</button>)}</div>
      {all && <button type="button" className="em-main" data-testid="em-next" onClick={onEnd}>Next <ArrowRight size={22} aria-hidden="true" /></button>}</div></section>;
}

const PLAY = { listen: Find, riddle: Find, pairs: Pairs, spell: Spell, jigsaw: Jigsaw, search: WordSearch };
// First the board, where every picture says its name. Then the games.
export default function WordGames({ pack, first = '', played, onClose, onPlayed }) {
  const [game, setGame] = useState(first), [run, setRun] = useState(0), [bar, setBar] = useState(0), [over, setOver] = useState(false), [said, setSaid] = useState('');
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; hush(); }; }, []);
  const open = id => { wake(); setGame(id); setBar(0); setOver(false); setRun(n => n + 1); }, Game = PLAY[game];
  const board = () => { hush(); setGame(''); setOver(false); };
  function end() { setBar(1); setOver(true); cheer(); tally('english.game'); onPlayed(game); }
  return <div className={'em-play is-' + pack.tone} role="dialog" aria-modal="true" aria-label={pack.name} data-testid="em-words" onPointerDown={wake}>
    <header><button type="button" className="em-close" aria-label="Close" onClick={game ? board : onClose}><X size={24} /></button>{game ? <div className="em-bar"><i style={{ width: bar * 100 + '%' }} /></div> : <h2 className="em-pack">{pack.name}</h2>}</header>
    <div className="em-stage is-solo is-games">{!game ? <section className="em-panel em-board">
      <div className="em-words-board">{pack.words.map(w => <button key={w.word} type="button" data-say={w.word} aria-pressed={said === w.word} onClick={() => { wake(); setSaid(w.word); speak(w.voice); }}><Pic w={w} /><b>{w.word}</b></button>)}</div>
      <div className="em-game-list">{GAMES.map(([id, name]) => { const Icon = ICONS[id]; return <button key={id} type="button" data-testid={'em-g-' + id} onClick={() => open(id)}><Icon size={26} aria-hidden="true" />{name}{played.includes(id) && <Check size={18} aria-label="finished" />}</button>; })}</div>
    </section> : over ? <section className="em-panel"><div className="em-say"><img src={wellDone} alt="" width="120" height="120" /><div><h2 className="is-big">You did it!</h2></div></div>
      <div className="em-after"><button type="button" className="em-main" data-testid="em-board" onClick={board}>More games</button><button type="button" className="em-plain" onClick={() => open(game)}><RotateCcw size={19} aria-hidden="true" /> Again</button></div></section>
      : <Game key={run} words={pack.words} riddle={game === 'riddle'} onStep={setBar} onEnd={end} />}</div>
  </div>;
}
