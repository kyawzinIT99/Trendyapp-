import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, RotateCcw, Volume2, X } from 'lucide-react';
import { cheer, hush, speak, VOICES, wake } from './sound.js';
import { boxSentence, EMPTY, FRIENDS, inBox, label, nextOrder, ORDERS, orderSentence, put, shelfFor, spaceOf, SPACES, take, thatIs } from './foods.js';
import Friend from './friends.jsx';
import happy from './pip-happy.svg';
import talking from './pip-talking.svg';
import wellDone from './pip-well-done.svg';
import './mealbox.css';

// This file, its pictures and its sounds are loaded on the website only. The phone apps do not have it yet.
const files = kind => Object.fromEntries(Object.entries(kind).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]));
const PICS = files(import.meta.glob('./foods/*.webp', { eager: true, query: '?url', import: 'default' }));
const SAID = files(import.meta.glob('./foods/*.mp3', { eager: true, query: '?url', import: 'default' }));
Object.assign(VOICES, SAID);
export const MEAL_FILES = [...Object.values(PICS), ...Object.values(SAID)];
const say = (id, after) => speak('f-' + id, after);
const Food = ({ id }) => <img src={PICS[id]} alt="" width="312" height="312" draggable="false" />;

function Box({ box, open, onOpen, onFood }) {
  return <div className="mb-box" data-testid="mb-box">{SPACES.map(s => <div key={s.id} className={`mb-space is-${s.id}${open === s.id ? ' is-open' : ''}`} data-testid={'mb-space-' + s.id}>
    {onOpen && <button type="button" className="mb-pick" aria-label={'Choose ' + s.name} onClick={() => onOpen(s.id)} />}
    <div className="mb-in">{box[s.id].map(id => <button key={id} type="button" data-food={id} aria-label={onOpen ? `Take out ${label(id)}` : `Hear ${label(id)}`} onClick={() => onFood(s.id, id)}><Food id={id} /></button>)}</div>
    <b>{s.name}</b></div>)}</div>;
}

function Fill({ onFriends }) {
  const [box, setBox] = useState(EMPTY), [open, setOpen] = useState(SPACES[0].id), [last, setLast] = useState(''), [stage, setStage] = useState('fill');
  const top = useRef(null), shelf = useRef(null), space = SPACES.find(s => s.id === open), any = inBox(box).length > 0;
  useEffect(() => { top.current?.focus({ preventScroll: true }); }, [stage]);
  useEffect(() => { shelf.current?.scrollTo(0, 0); }, [open]);
  function tap(id) { wake(); say(id); setLast(id); setBox(b => b[open].includes(id) ? b : put(b, open, id)); }
  function out(where, id) { hush(); setOpen(where); setLast(''); setBox(b => take(b, where, id)); }
  function ready() { wake(); say('box', .1); setStage('say'); }
  function again() { hush(); setBox(EMPTY); setLast(''); setOpen(SPACES[0].id); setStage('fill'); }
  if (stage === 'fill') return <div className="mb-stage is-fill" key="fill">
    <Box box={box} open={open} onOpen={setOpen} onFood={out} />
    <section className="mb-side">
      <div className="mb-say"><img src={last ? happy : talking} alt="" width="92" height="92" /><h2 ref={top} tabIndex="-1" aria-live="polite" data-testid="mb-word">{last ? label(last) : 'What is in your box?'}</h2>
        {last && <button type="button" className="mb-hear" aria-label="Hear Pip again" onClick={() => { wake(); say(last); }}><Volume2 size={26} aria-hidden="true" /></button>}</div>
      <div className="mb-tabs" role="group" aria-label="Spaces in the box">{SPACES.map(s => <button key={s.id} type="button" className={'is-' + s.id} aria-pressed={open === s.id} aria-label={s.name} data-testid={'mb-tab-' + s.id} onClick={() => setOpen(s.id)}><Food id={s.foods[0][0]} /></button>)}</div>
      <div ref={shelf} className={'mb-shelf is-' + open} data-testid="mb-shelf">{space.foods.map(([id]) => <button key={id} type="button" data-food={id} aria-pressed={box[open].includes(id)} onClick={() => tap(id)}><Food id={id} /><span>{label(id)}</span></button>)}</div>
      <button type="button" className="em-main" data-testid="mb-ready" disabled={!any} onClick={ready}>My box is ready <ArrowRight size={22} aria-hidden="true" /></button>
    </section></div>;
  return <div className="mb-stage is-say" key="say">
    <Box box={box} onFood={(_, id) => { wake(); say(id); }} />
    <section className="mb-side">
      <div className="mb-say"><img src={stage === 'done' ? wellDone : talking} alt="" width="92" height="92" /><h2 ref={top} tabIndex="-1">{stage === 'done' ? 'Well done!' : 'What is in your box?'}</h2></div>
      <p className="mb-line" data-testid="mb-line">{stage === 'say' && <small>Your turn. Say it out loud:</small>}{boxSentence(box)}</p>
      <p className="mb-tip">Tap a food in the box to hear it.</p>
      {stage === 'say' ? <><button type="button" className="em-main" data-testid="mb-said" onClick={() => { wake(); cheer(); setStage('done'); }}><Check size={22} aria-hidden="true" /> I said it!</button>
        <button type="button" className="em-plain" data-testid="mb-back" onClick={() => { hush(); setStage('fill'); }}>Change my box</button></>
        : <><button type="button" className="em-main" data-testid="mb-again" onClick={again}><RotateCcw size={20} aria-hidden="true" /> Make another box</button>
          <button type="button" className="em-plain" data-testid="mb-to-friends" onClick={onFriends}>Pack for a friend</button></>}
    </section></div>;
}

// A friend asks for lunch. A food nobody asked for only says its own name, and the friend asks again.
const visit = (turn, seen, who) => { const n = nextOrder(turn, seen); return { turn, n, who, seen: [...seen, n], order: ORDERS[n], shelf: shelfFor(ORDERS[n]) }; };
function PackForFriend({ onFill }) {
  const [now, setNow] = useState(() => visit(0, [], Math.floor(Math.random() * FRIENDS.length))), [box, setBox] = useState(EMPTY), [mood, setMood] = useState('ask'), [other, setOther] = useState(''), [misses, setMisses] = useState(0), [words, setWords] = useState(false);
  const wait = useRef(0), next = useRef(null), who = FRIENDS[now.who], packed = inBox(box), full = packed.length === now.order.length, ask = after => speak('o-' + (now.n + 1), after);
  const later = (ms, what) => { clearTimeout(wait.current); wait.current = setTimeout(what, ms); };
  useEffect(() => { if (now.turn) ask(.4); else { speak('m-who', .1); later(3300, () => ask()); } return () => clearTimeout(wait.current); }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mood === 'yum') next.current?.focus({ preventScroll: true }); }, [mood]);
  function tap(id) {
    if (full) return;
    wake(); say(id);
    if (packed.includes(id)) { later(2400, () => ask()); return; }
    if (!now.order.includes(id)) { setOther(id); setMood('no'); setMisses(m => m + 1); later(2600, () => { setMood('ask'); ask(); }); return; }
    setBox(b => put(b, spaceOf(id), id)); setOther(''); setMood('ask'); setMisses(0);
    if (packed.length + 1 === now.order.length) later(2100, () => { setMood('yum'); speak('m-yum-' + (now.turn % 3 + 1)); }); else clearTimeout(wait.current);
  }
  function forward() { wake(); hush(); setBox(EMPTY); setMood('ask'); setOther(''); setMisses(0); setWords(false); setNow(v => visit(v.turn + 1, v.seen, (v.who + 1) % FRIENDS.length)); }
  const yum = mood === 'yum';
  return <div className="mb-stage is-friends" data-testid="mb-friends" data-order={now.order.join(' ')} data-mood={mood}>
    <Box box={box} onFood={(_, id) => { if (!full || yum) { clearTimeout(wait.current); wake(); say(id); } }} />
    <section className="mb-side">
      <div className="mb-ask"><Friend id={who} mood={mood} />
        <div className="mb-bubble" aria-live="polite">
          <div className="mb-want">{now.order.map((id, i) => <i key={i} className={packed.includes(id) ? 'is-in' : ''}>{packed.includes(id) ? <Food id={id} /> : '?'}</i>)}</div>
          {(yum || words || other) && <p data-testid="mb-words">{yum ? 'Yum! Thank you!' : other ? thatIs(other) : orderSentence(now.order)}</p>}
          {!yum && <div className="mb-help"><button type="button" data-testid="mb-hear" onClick={() => { clearTimeout(wait.current); wake(); setOther(''); setMood('ask'); ask(); }}><Volume2 size={22} aria-hidden="true" /> Hear again</button>
            {!words && <button type="button" data-testid="mb-show" onClick={() => { setOther(''); setWords(true); }}><Eye size={22} aria-hidden="true" /> Show the words</button>}</div>}
        </div></div>
      {yum ? <><p className="mb-line" data-testid="mb-line"><small>Now you say it:</small>{orderSentence(now.order)}</p>
        <button type="button" ref={next} className="em-main" data-testid="mb-next" onClick={forward}>Next friend <ArrowRight size={22} aria-hidden="true" /></button>
        <button type="button" className="em-plain" data-testid="mb-to-fill" onClick={onFill}>Make my own box</button></>
        : <div className="mb-shelf" data-testid="mb-shelf">{now.shelf.map(id => <button key={id} type="button" data-food={id} aria-pressed={packed.includes(id)} className={misses >= 2 && now.order.includes(id) && !packed.includes(id) ? 'is-hint' : ''} onClick={() => tap(id)}><Food id={id} /><span>{label(id)}</span></button>)}</div>}
    </section></div>;
}

function Game({ onClose }) {
  const [mode, setMode] = useState('');
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; hush(); }; }, []);
  useEffect(() => { const key = e => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [onClose]);
  const go = to => { wake(); hush(); setMode(to); };
  return <div className="em-play mb-play" role="dialog" aria-modal="true" aria-label="Pip’s Meal Box" data-testid="mb-play" onPointerDown={wake}>
    <header><button type="button" className="em-close" aria-label="Close" onClick={onClose}><X size={24} /></button><strong>Pip’s Meal Box</strong></header>
    {mode === 'fill' ? <Fill onFriends={() => go('friends')} /> : mode === 'friends' ? <PackForFriend onFill={() => go('fill')} /> : <div className="mb-home">
      <button type="button" data-testid="mb-go-fill" onClick={() => go('fill')}><span className="mb-row" aria-hidden="true">{['sushi', 'carrot', 'crab', 'mango'].map(id => <Food key={id} id={id} />)}</span><strong>Make my box</strong><small>Choose from {SPACES.flatMap(s => s.foods).length} foods.</small></button>
      <button type="button" data-testid="mb-go-friends" onClick={() => go('friends')}><span className="mb-row" aria-hidden="true">{['cat', 'panda', 'rabbit', 'fox'].map(id => <Friend key={id} id={id} mood={id === 'panda' ? 'yum' : 'ask'} />)}</span><strong>Pack for a friend</strong><small>Listen. What do they want for lunch?</small></button>
    </div>}
  </div>;
}

export default function MealBox() {
  const [playing, setPlaying] = useState(false);
  return <>
    <button type="button" className="mb-card" data-testid="mb-open" onClick={() => { wake(); setPlaying(true); }}>
      <span className="mb-row" aria-hidden="true">{['rice', 'carrot', 'egg', 'strawberry'].map(id => <Food key={id} id={id} />)}</span>
      <span><strong>Pip’s Meal Box</strong><small>Make your own box, or pack lunch for a friend.</small></span></button>
    {playing && <Game onClose={() => setPlaying(false)} />}
  </>;
}
