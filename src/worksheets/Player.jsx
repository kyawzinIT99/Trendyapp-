import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Eraser, Hand, RotateCcw, Undo2, X } from 'lucide-react';
import { drawIllustration } from '../coloring/illustrations.js';
import { HUES } from './games.js';
import { done, foundWord, goal, letterLine, mazeMove, score, SOLVE } from './play.js';
import { drawPip } from './ink.js';
import { hushPip, pipSaysWellDone, preparePip, wakePip } from './pipVoice.js';
import { drawSheet, loadPictures, pictureUrl } from './sheets.js';
import { ART_NAMES, say } from './words.js';

const COLOURS = ['#e5484d', '#f5a524', '#30a46c', '#3b82f6', '#9b5de5'];
const PAGE_H = 1000 * 841.89 / 595.28;
const EMPTY = { moves: [], strokes: [] };
const MARK = '#0a8f78';

function paintStrokes(ctx, strokes) {
  ctx.clearRect(0, 0, 1000, PAGE_H); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const { color, points } of strokes) {
    ctx.globalCompositeOperation = color ? 'source-over' : 'destination-out';
    ctx.strokeStyle = color || '#000'; ctx.lineWidth = color ? 21 : 50; ctx.beginPath();
    points.forEach(p => ctx.lineTo(...p)); if (points.length === 1) ctx.lineTo(points[0][0] + 0.1, points[0][1]);
    ctx.stroke();
  }
}

const starPath = (x, y, r) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * 0.48 : r; return `${x + Math.cos(a) * d} ${y + Math.sin(a) * d}`; }).join('L') + 'Z';

function StoryCards({ sheet, moves, onPick }) {
  const reads = sheet.lang === 'my' ? 'my' : 'en';
  return <ol className="play-story">{sheet.scenes.map((s, i) => <li key={s.artId}><button type="button" aria-pressed={moves.includes(i)} onClick={() => onPick(i)}>
    <span><img src={pictureUrl(s.artId)} alt="" />{moves.includes(i) && <b>{s.place}</b>}</span><em lang={reads}>{s.story[reads]}</em></button></li>)}</ol>;
}

function Picture({ art }) {
  const canvas = useRef(null);
  useEffect(() => { const ctx = canvas.current.getContext('2d'); ctx.clearRect(0, 0, 120, 120); drawIllustration(ctx, art, { x: 0, y: 0, w: 120, h: 120 }, 1.6); }, [art]);
  return <canvas ref={canvas} width="120" height="120" aria-hidden="true" />;
}

// Happy flowers fly up when a page is finished. They never get in the way of a finger.
const PETALS = ['#ffb4cc', '#ffd33e', '#8be8fd', '#c9a7f5', '#ff9d6b', '#a5e6cf'];
function Flowers({ word }) {
  const pip = useRef(null);
  useEffect(() => { drawPip(pip.current.getContext('2d'), 195, 262, 2.2, 'happy'); }, []);
  return <div className="party" aria-hidden="true" data-testid="play-party">
    {Array.from({ length: 30 }, (_, i) => { const spin = i * 137.5 % 100, petal = PETALS[i % PETALS.length]; return <svg key={i} viewBox="-50 -50 100 100" style={{ '--x': `${spin * 0.94 - 2}%`, '--h': `${38 + i * 53 % 58}vh`, '--w': `${i % 2 ? 1 : -1}${i * 7 % 9}vw`, '--r': `${i % 2 ? 70 : -70}deg`, '--s': `${46 + i * 29 % 50}px`, '--d': `${i % 10 * 0.07}s` }}>
      {[0, 60, 120, 180, 240, 300].map(a => <ellipse key={a} cx="0" cy="-27" rx="14.5" ry="19" transform={`rotate(${a})`} fill={petal} stroke="#16203f" strokeWidth="3" />)}
      <circle r="17" fill={petal === '#ffd33e' ? '#fff' : '#ffd33e'} stroke="#16203f" strokeWidth="3" /><circle cx="-6" cy="-3" r="2.6" fill="#16203f" /><circle cx="6" cy="-3" r="2.6" fill="#16203f" /><path d="M-7 4Q0 12 7 4" fill="none" stroke="#16203f" strokeWidth="3" strokeLinecap="round" /></svg>; })}
    <div className="party-pip"><canvas ref={pip} width="430" height="430" /><strong>{word}</strong></div></div>;
}

export default function Player({ sheets, start, lang, onClose }) {
  const t = (key, values) => say(lang, key, values);
  const [at, setAt] = useState(start);
  const [pages, setPages] = useState({});
  const [tool, setTool] = useState('solve');
  const [draft, setDraft] = useState(null);
  const [pad, setPad] = useState(null);
  const [note, setNote] = useState('');
  const [hint, setHint] = useState(false);
  const [hue, setHue] = useState(0);
  const [open, setOpen] = useState([]);
  const [party, setParty] = useState(0);
  const cheered = useRef(new Set());
  const [layout, setLayout] = useState(null);
  const base = useRef(null), pen = useRef(null), live = useRef(null), box = useRef(null);
  const sheet = sheets[at], { type, puzzle } = sheet, solve = SOLVE.has(type);
  const { moves, strokes } = pages[at] || EMPTY, finished = done(sheet, moves);
  const celebrate = () => { cheered.current.add(at); setParty(n => n + 1); pipSaysWellDone(); };
  useEffect(() => { if (finished && !cheered.current.has(at)) celebrate(); if (!finished && solve) cheered.current.delete(at); }, [finished, at]);
  useEffect(() => { if (!party) return undefined; const wait = setTimeout(() => setParty(0), 4200); return () => clearTimeout(wait); }, [party]);
  const using = solve ? tool : tool === 'solve' ? COLOURS[3] : tool;
  const solving = solve && (using === 'solve' || type === 'secret' || type === 'cards');
  const change = make => setPages(all => ({ ...all, [at]: make(all[at] || EMPTY) }));
  const setMoves = make => change(p => ({ ...p, moves: make(p.moves) }));
  const pick = to => { setTool(to); setDraft(null); setHint(false); };
  const wrong = () => setNote(t('p_wrong'));
  const go = to => { setAt(to); setParty(0); pick('solve'); setHue(0); setOpen([]); setPad(null); setNote(''); setLayout(null); };

  useEffect(() => { preparePip(); return hushPip; }, []);
  useEffect(() => {
    const overflow = document.body.style.overflow, from = document.activeElement;
    document.body.style.overflow = 'hidden'; box.current.focus();
    return () => { document.body.style.overflow = overflow; from?.focus?.(); };
  }, []);
  // Two cards that do not match turn back by themselves.
  useEffect(() => { if (open.length < 2) return undefined; const wait = setTimeout(() => setOpen([]), 1100); return () => clearTimeout(wait); }, [open]);
  const filled = type === 'sudoku' ? moves : null;
  const revealed = type === 'dots' && finished;
  // The hidden picture is out, so hand over a colour.
  useEffect(() => { if (revealed) setTool(COLOURS[0]); }, [revealed]);
  useEffect(() => {
    if (type === 'story') return undefined;
    let on = true;
    loadPictures(sheet).catch(() => {}).then(() => { if (on && base.current) setLayout(drawSheet(base.current, { ...sheet, play: true, solved: revealed, filled }, 'a4', 1400) || {}); });
    return () => { on = false; };
  }, [sheet, type, revealed, filled]);
  useEffect(() => {
    const canvas = pen.current; if (!canvas) return;
    canvas.width = 1000; canvas.height = Math.round(PAGE_H); paintStrokes(canvas.getContext('2d'), strokes);
  }, [strokes, at]);

  const spot = e => { const r = e.currentTarget.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.width * 1000, 1000 / r.width]; };
  const letterAt = ([x, y]) => { const n = puzzle.grid.length, c = v => Math.min(n - 1, Math.max(0, Math.floor(v))); return [c((x - layout.x0) / layout.cell), c((y - layout.y0) / layout.cell)]; };
  const mazeAt = ([x, y]) => { const a = Math.floor((x - layout.x0) / layout.cell), b = Math.floor((y - layout.y0) / layout.cell); return a < 0 || b < 0 || a >= puzzle.w || b >= puzzle.h ? -1 : b * puzzle.w + a; };
  const partner = ([x, y]) => { const i = Math.floor((y - layout.top) / layout.row); return i < 0 || i > 4 ? null : x < 430 ? ['left', i] : x > 570 ? ['right', i] : null; };
  function dotsTo([x, y, unit], reach) {
    setMoves(m => { let n = m.length; while (n < layout.points.length && Math.hypot(layout.points[n][0] - x, layout.points[n][1] - y) < reach * unit) n += 1; return n === m.length ? m : Array.from({ length: n }, (_, i) => i); });
  }
  function join(left, right) {
    if (puzzle.right[right] !== left) return wrong();
    setNote(''); setMoves(m => m.includes(left) ? m : [...m, left]);
  }
  // A tap here with a colour in hand was most likely meant for the puzzle.
  const inGrid = ([x, y], w, h) => x > layout.x0 && y > layout.y0 && x < layout.x0 + layout.cell * w && y < layout.y0 + layout.cell * h;
  const boxAt = ([x, y]) => layout.boxes.findIndex(b => x > b.x - 16 && x < b.x + b.s + 16 && y > b.y - 16 && y < b.y + b.s + 16);
  const cellAt = ([x, y], n) => inGrid([x, y], n, n) ? Math.floor((y - layout.y0) / layout.cell) * n + Math.floor((x - layout.x0) / layout.cell) : -1;
  const toyAt = ([x, y]) => layout.spots.find(s => Math.abs(x - s.x) < s.w && Math.abs(y - s.y) < s.h);
  function fill(p, tapped) {
    const i = cellAt(p, 12); if (i < 0) return;
    if (puzzle.cells[i] === puzzle.key[hue].hue) { setNote(''); setMoves(m => m.includes(i) ? m : [...m, i]); } else if (tapped && !moves.includes(i)) wrong();
  }
  function turn(p) {
    const i = layout.cards.findIndex(c => p[0] > c.x && p[0] < c.x + c.w && p[1] > c.y && p[1] < c.y + c.h);
    if (i < 0 || open.includes(i) || moves.includes(layout.cards[i].pair)) return;
    if (open.length !== 1) { setOpen([i]); return; }
    if (layout.cards[open[0]].pair === layout.cards[i].pair) { setMoves(m => [...m, layout.cards[i].pair]); setOpen([]); } else { setOpen([open[0], i]); }
  }
  const meant = p => ({ spot: () => toyAt(p), sudoku: () => { const i = cellAt(p, puzzle.n); return i >= 0 && puzzle.cells[i] === null; },
     dots: () => layout.points.some(([x, y]) => Math.hypot(x - p[0], y - p[1]) < 24 * p[2]), words: () => inGrid(p, puzzle.grid.length, puzzle.grid.length), maze: () => inGrid(p, puzzle.w, puzzle.h), match: () => partner(p), count: () => boxAt(p) >= 0 })[type]?.();
  function down(e) {
    if (e.button || !e.isPrimary || !layout) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = spot(e);
    if (!solving) { live.current = { pen: [p.slice(0, 2)], from: p }; setHint(false); change(s => ({ ...s, strokes: [...s.strokes, { color: using === 'erase' ? null : using, points: live.current.pen }] })); return; }
    if (finished) return;
    setNote('');
    if (type === 'dots') { live.current = { last: p }; dotsTo(p, 24); }
    if (type === 'maze') { live.current = { last: p }; setMoves(m => mazeMove(puzzle, m, mazeAt(p))); }
    if (type === 'words' && inGrid(p, puzzle.grid.length, puzzle.grid.length)) { live.current = { from: letterAt(p) }; setDraft({ line: [live.current.from] }); }
    if (type === 'match') {
      const hit = partner(p);
      if (hit && draft?.pick && draft.pick[0] !== hit[0]) { join(...(hit[0] === 'right' ? [draft.pick[1], hit[1]] : [hit[1], draft.pick[1]])); setDraft(null); } else if (hit) { live.current = { pick: hit }; setDraft({ pick: hit, to: p }); }
    }
    if (type === 'secret') { live.current = { fill: p }; fill(p, true); }
    if (type === 'cards') turn(p);
    if (type === 'spot') { const toy = toyAt(p); if (toy && toy.change >= 0) setMoves(m => m.includes(toy.change) ? m : [...m, toy.change]); else if (toy) wrong(); }
    if (type === 'sudoku') { const i = cellAt(p, puzzle.n); setPad(i < 0 || puzzle.cells[i] !== null || moves.includes(i) ? null : i); }
    if (type === 'count') { const i = boxAt(p); setPad(i < 0 || moves.includes(i) ? null : i); }
  }
  function move(e) {
    const now = live.current; if (!now) return;
    const p = spot(e);
    if (now.pen) { now.pen.push(p.slice(0, 2)); paintStrokes(pen.current.getContext('2d'), strokes); return; }
    if (now.fill) {
      const [x, y] = now.fill, steps = Math.max(1, Math.ceil(Math.hypot(p[0] - x, p[1] - y) / (layout.cell / 3)));
      for (let i = 1; i <= steps; i += 1) fill([x + (p[0] - x) * i / steps, y + (p[1] - y) * i / steps], false);
      now.fill = p; return;
    }
    if (now.last) {
      // Check the ground between two readings, because a quick finger jumps.
      const [x, y] = now.last, gap = Math.hypot(p[0] - x, p[1] - y), steps = Math.max(1, Math.ceil(gap / (type === 'maze' ? layout.cell / 3 : 10)));
      for (let i = 1; i <= steps; i += 1) { const q = [x + (p[0] - x) * i / steps, y + (p[1] - y) * i / steps, p[2]]; if (type === 'maze') setMoves(m => mazeMove(puzzle, m, mazeAt(q))); else dotsTo(q, 13); }
      now.last = p; return;
    }
    if (now.from) setDraft({ line: letterLine(now.from, letterAt(p), puzzle.grid.length) });
    if (now.pick) setDraft({ pick: now.pick, to: p, moved: true });
  }
  function up(e) {
    const now = live.current; live.current = null; if (!now) return;
    if (now.pen && solve && !finished && using !== 'erase' && now.pen.every(([x, y]) => Math.hypot(x - now.from[0], y - now.from[1]) < 8 * now.from[2]) && meant(now.from)) {
      setHint(true); change(s => ({ ...s, strokes: s.strokes.slice(0, -1) })); return;
    }
    if (now.pen) { change(s => ({ ...s, strokes: [...s.strokes.slice(0, -1), { ...s.strokes.at(-1), points: now.pen }] })); return; }
    if (now.from) { const i = foundWord(puzzle, draft?.line || []); if (i >= 0) setMoves(m => m.includes(i) ? m : [...m, i]); else if (draft?.line.length > 1) wrong(); setDraft(null); }
    if (now.pick && draft?.moved) { const hit = partner(spot(e)); if (hit && hit[0] !== now.pick[0]) { join(...(hit[0] === 'right' ? [now.pick[1], hit[1]] : [hit[1], now.pick[1]])); setDraft(null); } else setDraft({ pick: now.pick }); }
  }
  const cancel = () => { live.current = null; setDraft(null); };
  function pickStory(i) { if (moves.includes(i)) return; if (sheet.scenes[i].place === moves.length + 1) { setNote(''); setMoves(m => [...m, i]); } else wrong(); }
  function answer(n) { if (n === (type === 'sudoku' ? puzzle.solution[pad] : layout.boxes[pad].value)) { setMoves(m => [...m, pad]); setPad(null); setNote(''); } else wrong(); }
  const undo = () => { setNote(''); setOpen([]); setPad(null); change(p => solving || type === 'story' ? { ...p, moves: p.moves.slice(0, -1) } : { ...p, strokes: p.strokes.slice(0, -1) }); };

  const total = goal(sheet), mid = (i, side) => [side === 'left' ? layout.a : layout.b, layout.top + (i + 0.5) * layout.row];
  const cell = ([x, y]) => [layout.x0 + (x + 0.5) * layout.cell, layout.y0 + (y + 0.5) * layout.cell];
  const line = (from, to, props) => <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} strokeLinecap="round" {...props} />;
  const marks = layout && {
    dots: () => layout.points && !finished && <><polyline points={layout.points.slice(0, moves.length).join(' ')} fill="none" stroke={MARK} strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
      {layout.points[moves.length] && <circle className="play-next" cx={layout.points[moves.length][0]} cy={layout.points[moves.length][1]} r="18" fill="none" stroke={MARK} strokeWidth="7" />}</>,
    maze: () => layout.cell && moves.length > 0 && <polyline points={moves.map(i => cell([i % puzzle.w, Math.floor(i / puzzle.w)])).join(' ')} fill="none" stroke={MARK} strokeWidth={layout.cell * 0.3} strokeLinejoin="round" strokeLinecap="round" />,
    words: () => layout.ticks && <g className="play-under">{moves.map(i => { const a = puzzle.answers[i]; return <g key={i}>{line(cell([a.x, a.y]), cell([a.x + a.dx * (a.length - 1), a.y + a.dy * (a.length - 1)]), { stroke: ['#ffd33e', '#ffb4cc', '#8be8fd', '#a5e6cf'][i % 4], strokeWidth: layout.cell * 0.74 })}
      <path d={`M${layout.ticks[a.label].join()}m3 -9l6 7l11 -16`} fill="none" stroke={MARK} strokeWidth="5" /></g>; })}
      {draft?.line && line(cell(draft.line[0]), cell(draft.line.at(-1)), { stroke: '#cfd8ea', strokeWidth: layout.cell * 0.74 })}</g>,
    match: () => layout.a && <>{moves.map(l => <g key={l}>{line(mid(l, 'left'), mid(puzzle.right.indexOf(l), 'right'), { stroke: MARK, strokeWidth: 11 })}</g>)}
      {draft?.pick && <circle cx={mid(draft.pick[1], draft.pick[0])[0]} cy={mid(draft.pick[1], draft.pick[0])[1]} r="22" fill="none" stroke={MARK} strokeWidth="6" />}
      {draft?.moved && line(mid(draft.pick[1], draft.pick[0]), draft.to, { stroke: MARK, strokeWidth: 11, opacity: 0.5 })}</>,
    count: () => layout.boxes && <>{layout.boxes.map((b, i) => <g key={i}>{pad === i && <rect x={b.x - 6} y={b.y - 6} width={b.s + 12} height={b.s + 12} rx="16" fill="none" stroke={MARK} strokeWidth="6" />}
      {moves.includes(i) && <text x={b.x + b.s / 2} y={b.y + b.s * 0.71} textAnchor="middle" fontSize={b.s * 0.6} fontWeight="750" fill={MARK}>{b.value}</text>}</g>)}</>,
    secret: () => layout.cell && moves.map(i => <rect key={i} x={layout.x0 + (i % 12) * layout.cell} y={layout.y0 + Math.floor(i / 12) * layout.cell} width={layout.cell + 0.6} height={layout.cell + 0.6} fill={HUES[puzzle.cells[i]]} />),
    spot: () => layout.spots && layout.spots.filter(s => moves.includes(s.change)).map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="none" stroke={MARK} strokeWidth="9" />),
    sudoku: () => layout.cell && pad !== null && <rect x={layout.x0 + (pad % puzzle.n) * layout.cell + 5} y={layout.y0 + Math.floor(pad / puzzle.n) * layout.cell + 5} width={layout.cell - 10} height={layout.cell - 10} rx="12" fill="none" stroke={MARK} strokeWidth="8" />,
    cards: () => layout.cards && layout.cards.map((c, i) => moves.includes(c.pair) || open.includes(i) ? <rect key={i} x={c.x + 8} y={c.y + 8} width={c.w - 16} height={c.h - 16} rx="24" fill="none" stroke={moves.includes(c.pair) ? MARK : '#ffd33e'} strokeWidth="9" />
      : <g key={i}><rect x={c.x} y={c.y} width={c.w} height={c.h} fill="#fff" /><rect x={c.x + 8} y={c.y + 8} width={c.w - 16} height={c.h - 16} rx="24" fill="#8be8fd" stroke="#16203f" strokeWidth="4" />
        <path d={starPath(c.x + c.w / 2, c.y + c.h / 2, 54)} fill="#ffd33e" stroke="#16203f" strokeWidth="5" strokeLinejoin="round" /></g>),
  }[type]?.();
  const whole = type === 'cover' || type === 'award' || type === 'leaf';

  return <div className="play" role="dialog" aria-modal="true" aria-label={t('play')} ref={box} tabIndex={-1} onPointerDownCapture={wakePip} onKeyDown={e => { wakePip(); if (e.key === 'Escape') onClose(); }} data-testid="ws-player">
    <div className="play-bar">
      <button type="button" aria-label={t('p_close')} data-testid="play-close" onClick={onClose}><X /></button>
      <span className="play-pages"><button type="button" aria-label={t('prev')} disabled={at === 0} onClick={() => go(at - 1)}><ChevronLeft /></button>
        <span aria-label={t('page_of', { a: at + 1, b: sheets.length })}>{at + 1} / {sheets.length}</span>
        <button type="button" aria-label={t('next')} data-testid="play-next" disabled={at === sheets.length - 1} onClick={() => go(at + 1)}><ChevronRight /></button></span>
      <span><button type="button" aria-label={t('p_undo')} data-testid="play-undo" disabled={!(solving || type === 'story' ? moves : strokes).length} onClick={undo}><Undo2 /></button>
        <button type="button" aria-label={t('p_restart')} data-testid="play-restart" disabled={!moves.length && !strokes.length} onClick={() => { setPages(all => ({ ...all, [at]: EMPTY })); setHint(false); setNote(''); setDraft(null); setPad(null); setOpen([]); }}><RotateCcw /></button></span>
    </div>
    <p className={'play-note' + (finished ? ' is-done' : note && !hint ? ' is-wrong' : '')} role="status">{finished ? t(type === 'dots' ? 'p_colour' : 'p_done') : hint ? t('p_hand') : note || (solve ? t('p_' + type, { n: total }) : t('p_pen'))}{solve && !finished && type !== 'maze' && <b>{score(sheet, moves)} / {total}</b>}</p>
    <div className="play-stage">
      {type === 'story' ? <StoryCards sheet={sheet} moves={moves} onPick={pickStory} /> : <div className="play-crop" style={{ aspectRatio: `1000 / ${whole ? PAGE_H : PAGE_H - 104}`, '--ratio': whole ? 0.707 : 0.763 }}>
        <div className="play-page" style={{ marginTop: whole ? 0 : '-10.4%' }}>
          <canvas ref={base} aria-hidden="true" /><canvas ref={pen} className="play-pen" aria-hidden="true" />
          <svg className={type === 'cards' || type === 'secret' ? 'play-over' : undefined} viewBox={`0 0 1000 ${PAGE_H}`} data-testid="play-page" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}><rect width="1000" height={PAGE_H} fill="transparent" />{marks}</svg>
        </div></div>}
    </div>
    {type === 'secret' ? !finished && <div className="play-tools play-key" role="group" aria-label={t('p_secret')}>{puzzle.key.map((k, i) => <button key={k.hue} type="button" aria-pressed={hue === i} onClick={() => { setHue(i); setNote(''); }}><b style={{ background: HUES[k.hue], color: k.hue === 'k' ? '#fff' : undefined }}>{k.total}</b>{t('hue_' + k.hue)}</button>)}</div>
      : pad !== null && !finished && type === 'sudoku' ? <div className="play-tools play-pad" role="group" aria-label={t('p_sudoku')}>{puzzle.art.map((a, i) => <button key={a} type="button" aria-label={ART_NAMES[a][lang]} onClick={() => answer(i)}><Picture art={a} /></button>)}</div>
      : pad !== null && !finished ? <div className="play-tools play-pad" role="group" aria-label={t('p_count')}>{Array.from({ length: 12 }, (_, i) => <button key={i} type="button" onClick={() => answer(i + 1)}>{i + 1}</button>)}</div>
      : type !== 'story' && type !== 'cards' && <div className="play-tools" role="group" aria-label={t('p_pen')}>
        {solve && <button type="button" className={hint ? 'is-hint' : undefined} data-testid="play-hand" aria-pressed={solving} onClick={() => pick('solve')}><Hand />{t('p_solve')}</button>}
        <div className="play-colours">{COLOURS.map((c, i) => <button key={c} type="button" className="play-colour" style={{ '--c': c }} aria-label={t('p_colour_n', { n: i + 1 })} aria-pressed={using === c} onClick={() => pick(c)} />)}<span aria-hidden="true">{t('p_paint')}</span></div>
        <button type="button" aria-pressed={using === 'erase'} onClick={() => pick('erase')}><Eraser />{t('p_erase')}</button>
        {!solve && <button type="button" data-testid="play-finish" onClick={celebrate}><Check />{t('p_finish')}</button>}
      </div>}
    {party > 0 && <Flowers key={party} word={t('p_cheer')} />}
  </div>;
}
