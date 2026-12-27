import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, Copy, Download, Pencil, RotateCcw, Send, Sparkles, Undo2, X } from 'lucide-react';
import { loadColoringFonts } from '../coloring/pageRenderer.js';
import { canvasBlob } from '../coloring/photoSheet.js';
import { saveBlobFile } from '../services/nativeDownload.js';
import { readStudioLang, saveStudioLang, STUDIO_LANGS } from '../services/studioLocale.js';
import { EVENTS, eventById, eventsNow, inLang, yearFor } from './events.js';
import { useEvents } from './useEvents.js';
import { cleanName, decodeCard, encodeCard, GRID, MAX_LIGHTS, NAME_MAX } from './link.js';
import { COLOURS, createScene, H, loadFamily, spotAt, W } from './scene.js';
import ShareIcons from './ShareIcons.jsx';
import { tally, tallyOnce } from '../report.js';
import { say, WISHES } from './words.js';
import './card.css';

const VOICES = import.meta.glob('./pip-*.mp3', { eager: true, query: '?url', import: 'default' });
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEP = 430, GROW = 1250;

function pipSays(event) {
  const url = VOICES[`./pip-${eventById(event).voice}.mp3`];
  if (!url) return null;
  const sound = new Audio(url); sound.preload = 'auto'; return sound;
}

// Shows a card. `since` holds the time each light was added, or the moment the whole card was opened.
function Night({ card, clock, onTap, label, hint }) {
  const canvas = useRef(null), now = useRef({}); now.current = { card, clock };
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true, frame = 0, last = 0, cost = 0, names = '', rest = '', typed = -9999, stale = false;
    Promise.all([loadFamily(), loadColoringFonts().catch(() => {})]).then(([img]) => {
      if (!live) return;
      setReady(true);
      const draw = createScene(canvas.current, img, Math.min(1, Math.max(0.55, canvas.current.clientWidth * Math.min(2, devicePixelRatio) / W))), calm = still();
      const step = t => {
        if (!live) return;
        frame = requestAnimationFrame(step);
        // Letters come first: the night waits while a name is being typed, and rests longer on a slow phone.
        const c = now.current.card, key = c.to + '|' + c.from, other = `${c.event}${c.lang}${c.wish}${c.lights.length}`;
        if (key !== names) { names = key; typed = t; stale = true; }
        if (other !== rest) { rest = other; typed = -9999; }
        if (t - typed < 1500 && (!stale || t - typed < 260)) return;
        const writing = document.activeElement?.tagName === 'INPUT';
        if (!stale && t - last < Math.max(writing ? 120 : 30, cost * (writing ? 8 : 2))) return;
        last = t; stale = false;
        const began = performance.now();
        draw(c, { ...now.current.clock(performance.now(), calm), time: calm ? 0 : t / 1000 });
        cost = performance.now() - began;
      };
      frame = requestAnimationFrame(step);
    }).catch(() => {});
    return () => { live = false; cancelAnimationFrame(frame); };
  }, []);
  function tap(e) {
    if (!onTap || !ready) return;
    document.activeElement?.blur?.();
    const r = canvas.current.getBoundingClientRect();
    onTap((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H);
  }
  return <div className="night"><canvas ref={canvas} role="img" aria-label={label} data-testid="card-night" className={onTap ? 'can-tap' : undefined} onClick={tap} />{ready && hint && <span className="night-hint" aria-hidden="true">{hint}</span>}</div>;
}

const settled = { progress: () => 1, shine: 1, words: 1 };
const SHAPES = [<circle key="r" cx="12" cy="12" r="8" />, <path key="f" d="M12 12m0-9a3.4 3.4 0 0 1 3.4 4.3 3.4 3.4 0 0 1 5.1 3.9 3.4 3.4 0 0 1-2.9 5 3.4 3.4 0 0 1-5.6 3 3.4 3.4 0 0 1-5.6-3 3.4 3.4 0 0 1-2.9-5 3.4 3.4 0 0 1 5.1-3.9A3.4 3.4 0 0 1 12 3Z" />, <path key="h" d="M12 20.5C5 15.5 2.8 12 2.8 8.7A4.9 4.9 0 0 1 12 6.3a4.9 4.9 0 0 1 9.2 2.4c0 3.3-2.2 6.8-9.2 11.8Z" />, <path key="s" d="m12 2.6 2.8 6.1 6.6.7-5 4.5 1.4 6.6L12 17.1l-5.8 3.4 1.4-6.6-5-4.5 6.6-.7Z" />];

// Lights that sit well together, for a quick card.
function surprise(scene) {
  const spots = scene === 'sky' ? [[1, 32], [1, 9], [12, 1], [17, 23], [23, 1], [34, 9], [34, 32]] : [[17, 2], [15, 8], [20, 11], [13, 15], [22, 18], [17, 17], [11, 23], [24, 25], [18, 25], [9, 31], [15, 32], [26, 33]];
  const start = Math.floor(Math.random() * 6);
  return spots.map(([x, y], i) => ({ x: Math.min(GRID, Math.max(0, x + Math.round(Math.random() * 2 - 1))), y: Math.min(GRID, Math.max(0, y + Math.round(Math.random() * 2 - 1))), shape: (i + start) % 4, colour: (i * 5 + start) % 6 }));
}

function Maker({ lang, first, to: friend, fresh }) {
  const t = (key, n) => say(lang, key, n), offered = useMemo(() => { const now = eventsNow(), asked = EVENTS.find(e => e.id === first); return asked && !now.includes(asked) && asked.show ? [asked, ...now] : now; }, [first, fresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const [event, setEvent] = useState(() => (offered.find(e => e.id === first) || offered[0] || EVENTS[0]).id);
  // The card arrives already lit, so it can be sent with one touch. A first tap clears those lights for one's own.
  const [all, setAll] = useState(() => Object.fromEntries(EVENTS.map(e => [e.id, surprise(e.scene)])));
  const [own, setOwn] = useState({});
  const [colour, setColour] = useState(0), [shape, setShape] = useState(0), [picked, setWish] = useState(null);
  const [to, setTo] = useState(friend || ''), [from, setFrom] = useState('');
  const [note, setNote] = useState(null);
  const { scene, year: newYear } = eventById(event), lights = all[event] || [];
  // "May your year be full of light" opens a card that greets a year. Other days start with good health and happy days.
  const wish = picked ?? (newYear ? 0 : 1);
  const card = { event, year: yearFor(), lang, wish, lights, to: cleanName(to).trim(), from: cleanName(from).trim() };
  const born = useRef([]);
  const launch = count => { const at = performance.now() + 250; born.current = Array.from({ length: count }, (_, i) => at + i * 210); };
  useEffect(() => {
    if (all[event]) { launch(lights.length); return; }
    const next = surprise(scene); launch(next.length); setAll(old => ({ ...old, [event]: next }));
  }, [event]); // eslint-disable-line react-hooks/exhaustive-deps
  // When the owner's changes arrive, move to the right celebration, unless someone has started a card.
  useEffect(() => {
    if (fresh && offered.length && !own[event] && !to && !from) setEvent((offered.find(e => e.id === first) || offered[0]).id);
  }, [fresh]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { tallyOnce('card.open'); }, []);
  const clock = (now, calm) => ({ ...settled, progress: i => (calm || !born.current[i] ? 1 : (now - born.current[i]) / GROW) });
  const setLights = next => { setAll(old => ({ ...old, [event]: next })); setNote(null); };
  // A card without a single light would be a dark night, so some are added before it goes.
  const lit = () => { if (lights.length) return card; const next = surprise(scene); launch(next.length); setLights(next); return { ...card, lights: next }; };
  const link = () => `${location.origin}/card/${encodeCard(lit())}`;
  function add(x, y) {
    const mine = own[event] ? lights : [];
    if (mine.length >= MAX_LIGHTS) return;
    born.current = [...born.current.slice(0, mine.length), performance.now()];
    setOwn(old => ({ ...old, [event]: true })); setLights([...mine, { ...spotAt(scene, x, y), shape, colour }]);
  }
  async function copy(url) {
    try { await navigator.clipboard.writeText(url); tally('card.share'); setNote({ text: t('copied') }); }
    catch { setNote({ text: t('long'), url }); }
  }
  const greeting = inLang(eventById(event).greeting, lang);
  async function sendLink(url = link()) {
    if (navigator.share) {
      try { await navigator.share({ title: greeting, text: `${greeting} ✨`, url }); tally('card.share'); return; }
      catch (error) { if (error?.name === 'AbortError') return; }
    }
    await copy(url);
  }
  // The card goes as a short film with both names in it, and the link that lights it up written below.
  // A phone that cannot make films sends the picture, and one that cannot send pictures sends the link.
  const [film, setFilm] = useState(null), work = useRef(null);
  const drop = () => { work.current?.abort(); work.current = null; setFilm(null); };
  const same = film && film.key === encodeCard(card);
  useEffect(() => { if (film && !same) drop(); }, [same]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => work.current?.abort(), []);
  useEffect(() => { const url = film?.src; return url ? () => URL.revokeObjectURL(url) : undefined; }, [film?.src]);
  const caption = (full, url) => [`${greeting} ✨`, full.to && say(lang, 'for_n', full.to), full.from && say(lang, 'from_n', full.from), '', t('under'), url].filter((l, i) => l || i === 3).join('\n');
  const canSend = file => { try { return !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
  async function send() {
    const full = lit(), key = encodeCard(full); setNote(null);
    if (film?.file && film.key === key) { await sendFilm(film.file, full); return; }
    if (film) return;
    const stop = new AbortController(), canvas = document.createElement('canvas'); work.current = stop;
    setFilm({ key, canvas, part: 0 });
    let file = null;
    try {
      const { canFilm, makeFilm } = await import('./film.js');
      if (await canFilm()) {
        const { blob } = await makeFilm(full, { canvas, signal: stop.signal, onProgress: part => setFilm(old => (old?.canvas === canvas ? { ...old, part } : old)) });
        file = new File([blob], `trendy-pip-${full.event}.mp4`, { type: 'video/mp4' });
        tally('card.film');
      }
    } catch (error) { if (error?.name === 'AbortError') return; }
    if (stop.signal.aborted) return;
    work.current = null;
    if (!file) { setFilm(null); await sendPicture(full); return; }
    setFilm({ key, file, src: URL.createObjectURL(file) });
    // A quick phone still counts the first tap, so the share menu opens by itself. Otherwise one more tap sends it.
    if (navigator.userActivation?.isActive && canSend(file)) await sendFilm(file, full);
  }
  async function sendFilm(file, full) {
    const url = `${location.origin}/card/${encodeCard(full)}`;
    if (!canSend(file)) { await saveFilm(file); await copy(url); return; }
    try { await navigator.share({ files: [file], text: caption(full, url) }); tally('card.share'); setNote({ text: t('lost') }); }
    catch (error) { if (!['AbortError', 'NotAllowedError', 'InvalidStateError'].includes(error?.name)) await copy(url); }
  }
  async function saveFilm(file) { const res = await saveBlobFile(file, file.name).catch(() => null); if (res?.ok) tally('card.save'); else if (!res?.cancelled) setNote({ text: t('failed') }); }
  async function sendPicture(full) {
    const url = `${location.origin}/card/${encodeCard(full)}`;
    let file = null;
    if (navigator.canShare) {
      try { file = new File([await cardPicture(full, 'image/jpeg')], `trendy-pip-${full.event}.jpg`, { type: 'image/jpeg' }); } catch { /* the link still goes */ }
    }
    if (!file || !navigator.canShare({ files: [file] })) { await sendLink(url); return; }
    try { await navigator.share({ files: [file], text: caption(full, url) }); tally('card.share'); setNote({ text: t('lost') }); }
    catch (error) { if (error?.name !== 'AbortError') await copy(url); }
  }
  return <>
    <div className="card-title"><h1>{t('h_' + scene)}</h1><p>{t('sub')}</p></div>
    {offered.length > 1 && <div className="card-events" role="group" aria-label={t('h_' + scene)}>{offered.map(e => <button key={e.id} type="button" aria-pressed={e.id === event} data-testid={'event-' + e.id} onClick={() => { setEvent(e.id); setNote(null); }}>{inLang(e.name, lang)}</button>)}</div>}
    {film ? <Film film={film} t={t} /> : <Night card={card} clock={clock} onTap={add} label={t('tap_' + scene)} hint={lights.length ? '' : t('tap_' + scene)} />}
    <div className="card-go">
      <div className="card-names"><label>{t('to')}<input value={to} maxLength={NAME_MAX} autoComplete="off" data-testid="card-to" onChange={e => { setTo(e.target.value); setNote(null); }} /></label><label>{t('from')}<input value={from} maxLength={NAME_MAX} autoComplete="off" data-testid="card-from" onChange={e => { setFrom(e.target.value); setNote(null); }} /></label></div>
      {film && !film.file ? <button type="button" className="card-send is-making" data-testid="card-stop" style={{ '--part': `${Math.round(film.part * 100)}%` }} onClick={drop}><span role="status">{t('making', `${Math.round(film.part * 100)}%`)}</span><X aria-label={t('stop')} /></button>
        : <button type="button" className="card-send" data-testid="card-send" onClick={() => send()}><Send />{film ? canSend(film.file) ? t('send_film') : t('save_film') : t('share')}</button>}
      {film?.file && <div className="card-more">{canSend(film.file) && <button type="button" data-testid="film-save" onClick={() => saveFilm(film.file)}><Download />{t('save_film')}</button>}<button type="button" data-testid="film-close" onClick={drop}><Pencil />{t('change')}</button></div>}
      <p className="card-small">{t('via')}</p>
      <ShareIcons label={t('via')} text={`${greeting} ✨\n${t('under')}`} link={link} onLink={() => sendLink()} onPicture={() => send()} />
      <div className="card-more"><button type="button" data-testid="card-copy" onClick={() => copy(link())}><Copy />{t('copy')}</button><SavePicture card={card} t={t} before={lit} /></div>
      {note && <p className="card-note" role="status">{note.text}{note.url && <input readOnly value={note.url} aria-label={t('copy')} onFocus={e => e.target.select()} />}</p>}
    </div>
    <div className="card-tools">
      <h2>{t('yours')}</h2>
      <div className="card-colours" role="group" aria-label={t('colour')}>{COLOURS.map((c, i) => <button key={c} type="button" style={{ '--c': c }} aria-label={t('c').split(',')[i]} aria-pressed={colour === i} onClick={() => { setColour(i); if (film) drop(); }} />)}</div>
      <div className="card-shapes" role="group" aria-label={t('shape')} style={{ '--c': COLOURS[colour] }}>{SHAPES.map((s, i) => <button key={i} type="button" aria-label={t('s').split(',')[i]} aria-pressed={shape === i} onClick={() => { setShape(i); if (film) drop(); }}><svg viewBox="0 0 24 24" aria-hidden="true">{s}</svg></button>)}</div>
      <div className="card-quick"><button type="button" data-testid="card-undo" disabled={!lights.length} onClick={() => setLights(lights.slice(0, -1))}><Undo2 />{t('undo')}</button>
        <button type="button" data-testid="card-surprise" onClick={() => { const next = surprise(scene); launch(next.length); setOwn(old => ({ ...old, [event]: false })); setLights(next); }}><Sparkles />{t('surprise')}</button></div>
      <fieldset className="card-wishes"><legend>{t('wish')}</legend>{Array.from({ length: WISHES }, (_, i) => <button key={i} type="button" aria-pressed={wish === i} onClick={() => { setWish(i); setNote(null); }}>{t('w' + i)}</button>)}</fieldset>
      <p className="card-small">{t('tip')}<br />{t('private')}</p>
    </div>
  </>;
}

async function cardPicture(card, type) {
  const [img] = await Promise.all([loadFamily(), loadColoringFonts()]), canvas = document.createElement('canvas');
  createScene(canvas, img, 1)(card, { ...settled, time: 1.2 });
  return canvasBlob(canvas, type);
}

// The film while it is being drawn, then the finished film to watch before it goes.
function Film({ film, t }) {
  const box = useRef(null), player = useRef(null);
  useEffect(() => { const c = film.canvas, b = box.current; if (!c || !b) return undefined; c.setAttribute('role', 'img'); c.setAttribute('aria-label', t('making', '')); b.append(c); return () => c.remove(); }, [film.canvas]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const v = player.current; if (!v || still()) return; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }, [film.src]);
  return <div className="night" ref={box}>{film.src && <video ref={player} src={film.src} controls loop playsInline aria-label={t('ready')} data-testid="card-film" />}</div>;
}

function SavePicture({ card, t, before }) {
  const [bad, setBad] = useState(false);
  async function save() {
    setBad(false);
    try {
      const full = before ? before() : card;
      const res = await saveBlobFile(await cardPicture(full, 'image/png'), `trendy-pip-${full.event}.png`);
      if (res?.ok) tally('card.save'); else if (!res?.cancelled) setBad(true);
    } catch { setBad(true); }
  }
  return <><button type="button" data-testid="card-save" onClick={save}><Download />{t('save')}</button>{bad && <p className="card-note is-bad" role="alert">{t('failed')}</p>}</>;
}

function Received({ card, onMake }) {
  const t = (key, n) => say(card.lang, key, n), [opened, setOpened] = useState(0), [done, setDone] = useState(false), sound = useRef(null);
  const count = card.lights.length, all = count * STEP + GROW;
  useEffect(() => { sound.current = pipSays(card.event); return () => sound.current?.pause(); }, [card.event]);
  useEffect(() => { if (!opened) return undefined; const wait = setTimeout(() => setDone(true), still() ? 0 : all + 900); return () => clearTimeout(wait); }, [opened, all]);
  const clock = (now, calm) => {
    if (!opened) return { progress: () => 0, shine: 0, words: 0 };
    if (calm) return settled;
    const age = now - opened, glow = Math.min(1, Math.max(0, (age - all + 500) / 900));
    return { progress: i => (age - 200 - i * STEP) / GROW, shine: glow, words: Math.min(1, Math.max(0, (age - all) / 700)) };
  };
  function open() {
    tallyOnce('card.lit', location.search + location.hash);
    setDone(false); setOpened(performance.now());
    const voice = sound.current; if (!voice) return;
    // The tap itself starts the sound, silently, because phones only allow it then. Pip speaks as the greeting lights up.
    const delay = still() ? 0 : all - 300;
    voice.muted = true; voice.play().then(() => { voice.pause(); voice.currentTime = 0; voice.muted = false; clearTimeout(voice.wait); voice.wait = setTimeout(() => voice.play().catch(() => {}), delay); }).catch(() => {});
  }
  useEffect(() => () => clearTimeout(sound.current?.wait), []);
  return <div className="card-got">
    <h1>{card.from ? t('got_n', card.from) : t('got')}</h1>
    <div className="card-stage"><Night card={card} clock={clock} label={`${inLang(eventById(card.event).greeting, card.lang)}. ${t('w' + card.wish)}`} />
      {!opened && <button type="button" className="card-open" data-testid="card-open" onClick={open}><Sparkles />{t('open')}</button>}</div>
    <div className={`card-after ${done ? 'is-on' : ''}`} inert={!done}>
      <button type="button" className="card-send" data-testid="card-make" onClick={onMake}>{card.from ? t('back_n', card.from) : t('back')}<ArrowRight /></button>
      <div className="card-more"><button type="button" onClick={open} data-testid="card-again"><RotateCcw />{t('again')}</button><SavePicture card={card} t={t} /></div>
      <a className="card-paint" href={`/coloring/?paint=1&lang=${card.lang}&via=share`}>{t('paint')}<ArrowRight /></a>
    </div>
  </div>;
}

function Card() {
  const [card, setCard] = useState(() => decodeCard(location.search, location.hash)), [lang, setLang] = useState(() => (card ? card.lang : readStudioLang('en'))), [reply, setReply] = useState(null);
  const fresh = useEvents();
  // A card for a celebration this phone has not met yet waits a moment for the owner's list.
  const waiting = !card && !fresh && new URLSearchParams(location.search).has('c');
  useEffect(() => { if (fresh && !card) { const late = decodeCard(location.search, location.hash); if (late) { setCard(late); setLang(late.lang); } } }, [fresh]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { const change = () => { const next = decodeCard(location.search, location.hash); setCard(next); if (next) setLang(next.lang); }; const on = ['hashchange', 'popstate']; on.forEach(n => addEventListener(n, change)); return () => on.forEach(n => removeEventListener(n, change)); }, []);
  function make() { setReply({ to: card.from, event: card.event }); history.pushState({}, '', '/card/'); setCard(null); scrollTo(0, 0); }
  return <>
    <header className="card-top"><a href="/"><ArrowLeft aria-hidden="true" /> Trendy</a>
      {!card && <select aria-label={say(lang, 'language')} data-testid="card-lang" value={lang} onChange={e => setLang(saveStudioLang(e.target.value))}>{STUDIO_LANGS.map(l => <option key={l.id} value={l.id}>{l.native}</option>)}</select>}</header>
    <main className={card ? 'card is-got' : 'card'}>{card ? <Received key={location.search + location.hash} card={card} onMake={make} /> : waiting || (fresh && !card && decodeCard(location.search, location.hash)) ? null : <Maker fresh={fresh} lang={lang} first={reply?.event || new URLSearchParams(location.search).get('event')} to={reply?.to} />}</main>
  </>;
}

createRoot(document.getElementById('root')).render(<Card />);
