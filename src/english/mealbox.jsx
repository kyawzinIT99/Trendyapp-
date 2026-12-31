import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, Maximize2, Minimize2, Plus, RotateCcw, Volume2, X } from 'lucide-react';
import { cheer, hush, speak, VOICES, wake } from './sound.js';
import { boxSentence, EMPTY, FRIENDS, inBox, inSpace, isFull, label, move, nextOrder, ORDERS, orderSentence, put, shelfFor, sizeIn, spaceOf, SPACES, take, thatIs } from './foods.js';
import Friend from './friends.jsx';
import happy from './pip-happy.svg';
import talking from './pip-talking.svg';
import wellDone from './pip-well-done.svg';
import './mealbox.css';

// This file, its pictures and its sounds are left out of the store apps for now.
const files = kind => Object.fromEntries(Object.entries(kind).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]));
const PICS = files(import.meta.glob('./foods/*.webp', { eager: true, query: '?url', import: 'default' }));
const SAID = files(import.meta.glob('./foods/*.mp3', { eager: true, query: '?url', import: 'default' }));
Object.assign(VOICES, SAID);
export const MEAL_FILES = [...Object.values(PICS), ...Object.values(SAID)];
const say = (id, after) => speak('f-' + id, after);
// On weak internet a picture may not come the first time. It is asked for again, a little later each time.
function Food({ id }) {
  const [miss, setMiss] = useState(0), [ask, setAsk] = useState(0);
  useEffect(() => { if (!miss || miss > 8) return undefined; const t = setTimeout(() => setAsk(miss), Math.min(8000, 500 * 2 ** (miss - 1))); return () => clearTimeout(t); }, [miss]);
  return <img key={ask} src={PICS[id]} alt="" width="312" height="312" draggable="false" style={miss > ask ? { visibility: 'hidden' } : undefined} onError={() => setMiss(ask + 1)} />;
}

// Tap a food in the box, or drag it to any place the child likes.
function Box({ box, open, onOpen, onFood, onGrab, onMove }) {
  const held = useRef(null), dragged = useRef(false), [drag, setDrag] = useState(null);
  // Where the food is now: the space, the place in it, and another kind of food right under it.
  const under = (e, h) => {
    const cx = h.cx + e.clientX - h.x, cy = h.cy + e.clientY - h.y;
    const space = [...h.box.querySelectorAll('.mb-space')].find(s => { const r = s.getBoundingClientRect(); return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom; });
    if (!space) return { space: '' };
    const r = space.querySelector('.mb-in').getBoundingClientRect(), part = (at, from, all) => all > h.size ? (at - from - h.size / 2) / (all - h.size) : .5;
    const onto = [...space.querySelectorAll('[data-k]')].find(f => { const o = f.getBoundingClientRect(); return f.dataset.food !== h.f.id && Math.hypot(o.left + o.width / 2 - cx, o.top + o.height / 2 - cy) < o.width * .28; });
    return { space: space.dataset.space, x: part(cx, r.left, r.width), y: part(cy, r.top, r.height), onto: onto ? Number(onto.dataset.k) : 0 };
  };
  function down(e, f) {
    dragged.current = false; if (e.button || !e.isPrimary) return;
    const el = e.currentTarget, r = el.getBoundingClientRect(); el.setPointerCapture(e.pointerId);
    held.current = { f, x: e.clientX, y: e.clientY, cx: r.left + r.width / 2, cy: r.top + r.height / 2, size: el.offsetWidth, box: el.closest('.mb-box') };
  }
  function slide(e) {
    const h = held.current; if (!h) return;
    const x = e.clientX - h.x, y = e.clientY - h.y;
    if (!dragged.current) { if (Math.hypot(x, y) < 10) return; dragged.current = true; onGrab(h.f.id); }
    const to = under(e, h); setDrag({ k: h.f.k, dx: x, dy: y, space: to.space, onto: to.onto });
  }
  function drop(e) {
    const h = held.current; held.current = null; setDrag(null);
    if (!h || !dragged.current) return;
    const to = under(e, h); if (to.space) onMove(h.f.k, to.space, to.x, to.y, to.onto);
  }
  const lost = () => { held.current = null; setDrag(null); };
  return <div className="mb-box" data-testid="mb-box">{SPACES.map(s => { const all = inSpace(box, s.id), size = sizeIn(s.id, all.length); return <div key={s.id} className={`mb-space is-${s.id}${open === s.id && !drag ? ' is-open' : ''}${drag?.space === s.id && !drag.onto ? ' is-over' : ''}${all.some(f => f.k === drag?.k) ? ' is-from' : ''}`} data-space={s.id} data-testid={'mb-space-' + s.id}>
    {onOpen && <button type="button" className="mb-pick" aria-label={'Choose ' + s.name} onClick={() => onOpen(s.id)} />}
    <div className="mb-in">{all.map(f => <button key={f.k} type="button" data-k={f.k} data-food={f.id} aria-label={onOpen ? `Take out ${label(f.id)}` : `Hear ${label(f.id)}`} className={drag?.k === f.k ? 'is-held' : drag?.onto === f.k ? 'is-target' : ''}
      style={{ '--h': size, '--x': f.x, '--y': f.y, ...(drag?.k === f.k && { transform: `translate(${drag.dx}px, ${drag.dy}px) scale(1.12)` }) }} onPointerDown={e => down(e, f)} onPointerMove={slide} onPointerUp={drop} onPointerCancel={lost}
      onClick={() => { if (dragged.current) { dragged.current = false; return; } onFood(f); }}><Food id={f.id} /></button>)}</div>
    <b>{s.name}</b></div>; })}</div>;
}

function Fill({ onFriends, big, setBig }) {
  const [box, setBox] = useState(EMPTY), [open, setOpen] = useState(SPACES[0].id), [last, setLast] = useState(''), [stage, setStage] = useState('fill'), [moved, setMoved] = useState(false);
  const top = useRef(null), shelf = useRef(null), space = SPACES.find(s => s.id === open), any = box.length > 0, count = id => box.filter(f => f.id === id).length;
  useEffect(() => { top.current?.focus({ preventScroll: true }); }, [stage]);
  useEffect(() => { shelf.current?.scrollTo(0, 0); }, [open]);
  function tap(id) { wake(); say(id); setLast(id); setBox(b => put(b, open, id)); }
  const grab = id => { wake(); say(id); setLast(id); }, shift = (...to) => { setMoved(true); setBox(b => move(b, ...to)); };
  function out(f) { hush(); setOpen(f.s); setLast(''); setBox(b => take(b, f.k)); }
  function ready() { setBig(false); wake(); say('box', .1); setStage('say'); }
  function again() { hush(); setBox(EMPTY); setLast(''); setOpen(SPACES[0].id); setStage('fill'); }
  const wide = big ? ' is-big' : '';
  if (stage === 'fill') return <div className={'mb-stage is-fill' + wide} key="fill">
    <Box box={box} open={open} onOpen={setOpen} onFood={out} onGrab={grab} onMove={shift} />
    {big ? <div className="mb-bar"><button type="button" className="em-plain" data-testid="mb-add" onClick={() => setBig(false)}><Plus size={22} aria-hidden="true" /> Add food</button>
      <button type="button" className="em-main" data-testid="mb-ready" disabled={!any} onClick={ready}>My box is ready <ArrowRight size={22} aria-hidden="true" /></button></div> : <section className="mb-side">
      <div className="mb-say"><img src={last ? happy : talking} alt="" width="92" height="92" /><h2 ref={top} tabIndex="-1" aria-live="polite" data-testid="mb-word">{last ? label(last) : 'What is in your box?'}{isFull(box, open) ? <small>This space is full.</small> : !moved && any && <small>Tap again for more. Drag to move.</small>}</h2>
        {last && <button type="button" className="mb-hear" aria-label="Hear Pip again" onClick={() => { wake(); say(last); }}><Volume2 size={26} aria-hidden="true" /></button>}</div>
      <div className="mb-tabs" role="group" aria-label="Spaces in the box">{SPACES.map(s => <button key={s.id} type="button" className={'is-' + s.id} aria-pressed={open === s.id} aria-label={s.name} data-testid={'mb-tab-' + s.id} onClick={() => setOpen(s.id)}><Food id={s.foods[0][0]} /></button>)}</div>
      <div ref={shelf} className={'mb-shelf is-' + open} data-testid="mb-shelf">{space.foods.map(([id]) => <button key={id} type="button" data-food={id} aria-pressed={count(id) > 0} onClick={() => tap(id)}><Food id={id} />{count(id) > 1 && <b className="mb-count">{count(id)}</b>}<span>{label(id)}</span></button>)}</div>
      <button type="button" className="em-main" data-testid="mb-ready" disabled={!any} onClick={ready}>My box is ready <ArrowRight size={22} aria-hidden="true" /></button>
    </section>}</div>;
  return <div className={'mb-stage is-say' + wide} key="say">
    <Box box={box} onFood={f => { wake(); say(f.id); }} onGrab={grab} onMove={shift} />
    {big ? <div className="mb-bar"><button type="button" className="em-main" data-testid="mb-small" onClick={() => setBig(false)}>Back <ArrowRight size={22} aria-hidden="true" /></button></div> : <section className="mb-side">
      <div className="mb-say"><img src={stage === 'done' ? wellDone : talking} alt="" width="92" height="92" /><h2 ref={top} tabIndex="-1">{stage === 'done' ? 'Well done!' : 'What is in your box?'}</h2></div>
      <p className="mb-line" data-testid="mb-line">{stage === 'say' && <small>Your turn. Say it out loud:</small>}{boxSentence(box)}</p>
      <p className="mb-tip">Tap a food in the box to hear it. Drag it to move it.</p>
      {stage === 'say' ? <><button type="button" className="em-main" data-testid="mb-said" onClick={() => { wake(); cheer(); setStage('done'); }}><Check size={22} aria-hidden="true" /> I said it!</button>
        <button type="button" className="em-plain" data-testid="mb-back" onClick={() => { hush(); setStage('fill'); }}>Change my box</button></>
        : <><button type="button" className="em-main" data-testid="mb-again" onClick={again}><RotateCcw size={20} aria-hidden="true" /> Make another box</button>
          <button type="button" className="em-plain" data-testid="mb-to-friends" onClick={onFriends}>Pack for a friend</button></>}
    </section>}</div>;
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
  // A food in the box says its name. If the friend was about to ask again, they still do.
  function hear(id) { if (full && mood !== 'yum') return; wake(); say(id); if (mood === 'no') later(2400, () => { setMood('ask'); ask(); }); else clearTimeout(wait.current); }
  function forward() { wake(); hush(); setBox(EMPTY); setMood('ask'); setOther(''); setMisses(0); setWords(false); setNow(v => visit(v.turn + 1, v.seen, (v.who + 1) % FRIENDS.length)); }
  const yum = mood === 'yum';
  return <div className="mb-stage is-friends" data-testid="mb-friends" data-order={now.order.join(' ')} data-mood={mood}>
    <Box box={box} onFood={f => hear(f.id)} onGrab={hear} onMove={(...to) => setBox(b => move(b, ...to))} />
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
  const [mode, setMode] = useState(''), [big, setBig] = useState(false);
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; hush(); }; }, []);
  useEffect(() => { const key = e => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [onClose]);
  const go = to => { wake(); hush(); setBig(false); setMode(to); };
  return <div className="em-play mb-play" role="dialog" aria-modal="true" aria-label="Pip’s Meal Box" data-testid="mb-play" onPointerDown={wake}>
    <header><button type="button" className="em-close" aria-label="Close" onClick={onClose}><X size={24} /></button><strong>Pip’s Meal Box</strong>
      {mode === 'fill' && <button type="button" className="mb-size" data-testid="mb-big" aria-pressed={big} onClick={() => setBig(b => !b)}>{big ? <Minimize2 size={20} aria-hidden="true" /> : <Maximize2 size={20} aria-hidden="true" />} {big ? 'Smaller box' : 'Bigger box'}</button>}</header>
    {mode === 'fill' ? <Fill onFriends={() => go('friends')} big={big} setBig={setBig} /> : mode === 'friends' ? <PackForFriend onFill={() => go('fill')} /> : <div className="mb-home">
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
