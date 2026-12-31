import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, RotateCcw, Volume2, X } from 'lucide-react';
import { cheer, hush, speak, VOICES, wake } from './sound.js';
import { boxSentence, EMPTY, inBox, label, put, SPACES, take } from './foods.js';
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

function Game({ onClose }) {
  const [box, setBox] = useState(EMPTY), [open, setOpen] = useState(SPACES[0].id), [last, setLast] = useState(''), [stage, setStage] = useState('fill');
  const top = useRef(null), space = SPACES.find(s => s.id === open), any = inBox(box).length > 0;
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; hush(); }; }, []);
  useEffect(() => { top.current?.focus({ preventScroll: true }); }, [stage]);
  useEffect(() => { const key = e => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [onClose]);
  function tap(id) { wake(); say(id); setLast(id); setBox(b => b[open].includes(id) ? b : put(b, open, id)); }
  function out(where, id) { hush(); setOpen(where); setLast(''); setBox(b => take(b, where, id)); }
  function ready() { wake(); say('box', .1); setStage('say'); }
  function again() { hush(); setBox(EMPTY); setLast(''); setOpen(SPACES[0].id); setStage('fill'); }

  return <div className="em-play mb-play" role="dialog" aria-modal="true" aria-label="Pip’s Meal Box" data-testid="mb-play" onPointerDown={wake}>
    <header><button type="button" className="em-close" aria-label="Close" onClick={onClose}><X size={24} /></button><strong>Pip’s Meal Box</strong></header>
    {stage === 'fill' ? <div className="mb-stage" key="fill">
      <Box box={box} open={open} onOpen={setOpen} onFood={out} />
      <section className="mb-side">
        <div className="mb-say"><img src={last ? happy : talking} alt="" width="92" height="92" /><h2 ref={top} tabIndex="-1" aria-live="polite" data-testid="mb-word">{last ? label(last) : 'What is in your box?'}</h2>
          {last && <button type="button" className="mb-hear" aria-label="Hear Pip again" onClick={() => { wake(); say(last); }}><Volume2 size={26} aria-hidden="true" /></button>}</div>
        <div className="mb-tabs" role="group" aria-label="Spaces in the box">{SPACES.map(s => <button key={s.id} type="button" className={'is-' + s.id} aria-pressed={open === s.id} aria-label={s.name} data-testid={'mb-tab-' + s.id} onClick={() => setOpen(s.id)}><Food id={s.foods[0][0]} /></button>)}</div>
        <div className={'mb-shelf is-' + open} data-testid="mb-shelf">{space.foods.map(([id]) => <button key={id} type="button" data-food={id} aria-pressed={box[open].includes(id)} onClick={() => tap(id)}><Food id={id} /><span>{label(id)}</span></button>)}</div>
        <button type="button" className="em-main" data-testid="mb-ready" disabled={!any} onClick={ready}>My box is ready <ArrowRight size={22} aria-hidden="true" /></button>
      </section>
    </div> : <div className="mb-stage is-say" key="say">
      <Box box={box} onFood={(_, id) => { wake(); say(id); }} />
      <section className="mb-side">
        <div className="mb-say"><img src={stage === 'done' ? wellDone : talking} alt="" width="92" height="92" /><h2 ref={top} tabIndex="-1">{stage === 'done' ? 'Well done!' : 'What is in your box?'}</h2></div>
        <p className="mb-line" data-testid="mb-line">{stage === 'say' && <small>Your turn. Say it out loud:</small>}{boxSentence(box)}</p>
        <p className="mb-tip">Tap a food in the box to hear it.</p>
        {stage === 'say' ? <><button type="button" className="em-main" data-testid="mb-said" onClick={() => { wake(); cheer(); setStage('done'); }}><Check size={22} aria-hidden="true" /> I said it!</button>
          <button type="button" className="em-plain" data-testid="mb-back" onClick={() => { hush(); setStage('fill'); }}>Change my box</button></>
          : <><button type="button" className="em-main" data-testid="mb-again" onClick={again}><RotateCcw size={20} aria-hidden="true" /> Make another box</button>
            <button type="button" className="em-plain" data-testid="mb-home" onClick={onClose}>All missions</button></>}
      </section>
    </div>}
  </div>;
}

export default function MealBox() {
  const [playing, setPlaying] = useState(false);
  return <>
    <button type="button" className="mb-card" data-testid="mb-open" onClick={() => { wake(); setPlaying(true); }}>
      <span className="mb-row" aria-hidden="true">{['rice', 'carrot', 'egg', 'strawberry'].map(id => <Food key={id} id={id} />)}</span>
      <span><strong>Pip’s Meal Box</strong><small>Fill the box. Hear every food in English.</small></span></button>
    {playing && <Game onClose={() => setPlaying(false)} />}
  </>;
}
