import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eraser, Hand, RotateCcw, Undo2, X } from 'lucide-react';
import { done, foundWord, goal, letterLine, mazeMove, score, SOLVE } from './play.js';
import { drawSheet, loadPictures, pictureUrl } from './sheets.js';
import { say } from './words.js';

const COLOURS = ['#e5484d', '#f5a524', '#30a46c', '#3b82f6', '#9b5de5'];
const PAGE_H = 1000 * 841.89 / 595.28;
const EMPTY = { moves: [], strokes: [] };
const MARK = '#0a8f78';

function paintStrokes(ctx, strokes) {
  ctx.clearRect(0, 0, 1000, PAGE_H); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const { color, points } of strokes) {
    ctx.globalCompositeOperation = color ? 'source-over' : 'destination-out';
    ctx.strokeStyle = color || '#000'; ctx.lineWidth = color ? 16 : 46; ctx.beginPath();
    points.forEach(p => ctx.lineTo(...p)); if (points.length === 1) ctx.lineTo(points[0][0] + 0.1, points[0][1]);
    ctx.stroke();
  }
}

function StoryCards({ sheet, moves, onPick }) {
  const reads = sheet.lang === 'my' ? 'my' : 'en';
  return <ol className="play-story">{sheet.scenes.map((s, i) => <li key={s.artId}><button type="button" aria-pressed={moves.includes(i)} onClick={() => onPick(i)}>
    <span><img src={pictureUrl(s.artId)} alt="" />{moves.includes(i) && <b>{s.place}</b>}</span><em lang={reads}>{s.story[reads]}</em></button></li>)}</ol>;
}

export default function Player({ sheets, start, lang, onClose }) {
  const t = (key, values) => say(lang, key, values);
  const [at, setAt] = useState(start);
  const [pages, setPages] = useState({});
  const [tool, setTool] = useState('solve');
  const [draft, setDraft] = useState(null);
  const [pad, setPad] = useState(null);
  const [note, setNote] = useState('');
  const [layout, setLayout] = useState(null);
  const base = useRef(null), pen = useRef(null), live = useRef(null), box = useRef(null);
  const sheet = sheets[at], { type, puzzle } = sheet, solve = SOLVE.has(type);
  const { moves, strokes } = pages[at] || EMPTY, finished = done(sheet, moves);
  const using = solve ? tool : tool === 'solve' ? COLOURS[3] : tool;
  const solving = solve && using === 'solve';
  const change = make => setPages(all => ({ ...all, [at]: make(all[at] || EMPTY) }));
  const setMoves = make => change(p => ({ ...p, moves: make(p.moves) }));
  const wrong = () => setNote(t('p_wrong'));
  const go = to => { setAt(to); setTool('solve'); setDraft(null); setPad(null); setNote(''); setLayout(null); };

  useEffect(() => {
    const overflow = document.body.style.overflow, from = document.activeElement;
    document.body.style.overflow = 'hidden'; box.current.focus();
    return () => { document.body.style.overflow = overflow; from?.focus?.(); };
  }, []);
  const revealed = type === 'dots' && finished;
  // The hidden picture is out, so hand over a colour.
  useEffect(() => { if (revealed) setTool(COLOURS[0]); }, [revealed]);
  useEffect(() => {
    if (type === 'story') return undefined;
    let on = true;
    loadPictures(sheet).catch(() => {}).then(() => { if (on && base.current) setLayout(drawSheet(base.current, { ...sheet, play: true, solved: revealed }, 'a4', 1400) || {}); });
    return () => { on = false; };
  }, [sheet, type, revealed]);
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
  function down(e) {
    if (e.button || !e.isPrimary || !layout) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = spot(e);
    if (!solving) { live.current = { pen: [p.slice(0, 2)] }; change(s => ({ ...s, strokes: [...s.strokes, { color: using === 'erase' ? null : using, points: live.current.pen }] })); return; }
    if (finished) return;
    setNote('');
    if (type === 'dots') { live.current = { last: p }; dotsTo(p, 24); }
    if (type === 'maze') { live.current = { last: p }; setMoves(m => mazeMove(puzzle, m, mazeAt(p))); }
    if (type === 'words' && p[0] > layout.x0 && p[1] > layout.y0 && p[1] < layout.y0 + layout.cell * puzzle.grid.length) { live.current = { from: letterAt(p) }; setDraft({ line: [live.current.from] }); }
    if (type === 'match') {
      const hit = partner(p);
      if (hit && draft?.pick && draft.pick[0] !== hit[0]) { join(...(hit[0] === 'right' ? [draft.pick[1], hit[1]] : [hit[1], draft.pick[1]])); setDraft(null); } else if (hit) { live.current = { pick: hit }; setDraft({ pick: hit, to: p }); }
    }
    if (type === 'count') { const i = layout.boxes.findIndex(b => p[0] > b.x - 16 && p[0] < b.x + b.s + 16 && p[1] > b.y - 16 && p[1] < b.y + b.s + 16); setPad(i < 0 || moves.includes(i) ? null : i); }
  }
  function move(e) {
    const now = live.current; if (!now) return;
    const p = spot(e);
    if (now.pen) { now.pen.push(p.slice(0, 2)); paintStrokes(pen.current.getContext('2d'), strokes); return; }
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
    if (now.pen) { change(s => ({ ...s, strokes: [...s.strokes.slice(0, -1), { ...s.strokes.at(-1), points: now.pen }] })); return; }
    if (now.from) { const i = foundWord(puzzle, draft?.line || []); if (i >= 0) setMoves(m => m.includes(i) ? m : [...m, i]); else if (draft?.line.length > 1) wrong(); setDraft(null); }
    if (now.pick && draft?.moved) { const hit = partner(spot(e)); if (hit && hit[0] !== now.pick[0]) { join(...(hit[0] === 'right' ? [now.pick[1], hit[1]] : [hit[1], now.pick[1]])); setDraft(null); } else setDraft({ pick: now.pick }); }
  }
  const cancel = () => { live.current = null; setDraft(null); };
  function pickStory(i) { if (moves.includes(i)) return; if (sheet.scenes[i].place === moves.length + 1) { setNote(''); setMoves(m => [...m, i]); } else wrong(); }
  function answer(n) { if (n === layout.boxes[pad].value) { setMoves(m => [...m, pad]); setPad(null); setNote(''); } else wrong(); }
  const undo = () => { setNote(''); change(p => solving || type === 'story' ? { ...p, moves: p.moves.slice(0, -1) } : { ...p, strokes: p.strokes.slice(0, -1) }); };

  const total = goal(sheet), mid = (i, side) => [side === 'left' ? layout.a : layout.b, layout.top + (i + 0.5) * layout.row];
  const cell = ([x, y]) => [layout.x0 + (x + 0.5) * layout.cell, layout.y0 + (y + 0.5) * layout.cell];
  const line = (from, to, props) => <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} strokeLinecap="round" {...props} />;
  const marks = layout && {
    dots: () => layout.points && !finished && <><polyline points={layout.points.slice(0, moves.length).join(' ')} fill="none" stroke={MARK} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      {layout.points[moves.length] && <circle className="play-next" cx={layout.points[moves.length][0]} cy={layout.points[moves.length][1]} r="17" fill="none" stroke={MARK} strokeWidth="5" />}</>,
    maze: () => layout.cell && moves.length > 0 && <polyline points={moves.map(i => cell([i % puzzle.w, Math.floor(i / puzzle.w)])).join(' ')} fill="none" stroke={MARK} strokeWidth={layout.cell * 0.3} strokeLinejoin="round" strokeLinecap="round" />,
    words: () => layout.ticks && <g className="play-under">{moves.map(i => { const a = puzzle.answers[i]; return <g key={i}>{line(cell([a.x, a.y]), cell([a.x + a.dx * (a.length - 1), a.y + a.dy * (a.length - 1)]), { stroke: ['#ffd33e', '#ffb4cc', '#8be8fd', '#a5e6cf'][i % 4], strokeWidth: layout.cell * 0.74 })}
      <path d={`M${layout.ticks[a.label].join()}m3 -9l6 7l11 -16`} fill="none" stroke={MARK} strokeWidth="5" /></g>; })}
      {draft?.line && line(cell(draft.line[0]), cell(draft.line.at(-1)), { stroke: '#cfd8ea', strokeWidth: layout.cell * 0.74 })}</g>,
    match: () => layout.a && <>{moves.map(l => <g key={l}>{line(mid(l, 'left'), mid(puzzle.right.indexOf(l), 'right'), { stroke: MARK, strokeWidth: 8 })}</g>)}
      {draft?.pick && <circle cx={mid(draft.pick[1], draft.pick[0])[0]} cy={mid(draft.pick[1], draft.pick[0])[1]} r="22" fill="none" stroke={MARK} strokeWidth="6" />}
      {draft?.moved && line(mid(draft.pick[1], draft.pick[0]), draft.to, { stroke: MARK, strokeWidth: 8, opacity: 0.5 })}</>,
    count: () => layout.boxes && <>{layout.boxes.map((b, i) => <g key={i}>{pad === i && <rect x={b.x - 6} y={b.y - 6} width={b.s + 12} height={b.s + 12} rx="16" fill="none" stroke={MARK} strokeWidth="6" />}
      {moves.includes(i) && <text x={b.x + b.s / 2} y={b.y + b.s * 0.71} textAnchor="middle" fontSize={b.s * 0.6} fontWeight="750" fill={MARK}>{b.value}</text>}</g>)}</>,
  }[type]?.();
  const whole = type === 'cover' || type === 'award';

  return <div className="play" role="dialog" aria-modal="true" aria-label={t('play')} ref={box} tabIndex={-1} onKeyDown={e => { if (e.key === 'Escape') onClose(); }} data-testid="ws-player">
    <div className="play-bar">
      <button type="button" aria-label={t('p_close')} data-testid="play-close" onClick={onClose}><X /></button>
      <span className="play-pages"><button type="button" aria-label={t('prev')} disabled={at === 0} onClick={() => go(at - 1)}><ChevronLeft /></button>
        <span aria-label={t('page_of', { a: at + 1, b: sheets.length })}>{at + 1} / {sheets.length}</span>
        <button type="button" aria-label={t('next')} data-testid="play-next" disabled={at === sheets.length - 1} onClick={() => go(at + 1)}><ChevronRight /></button></span>
      <span><button type="button" aria-label={t('p_undo')} data-testid="play-undo" disabled={!(solving || type === 'story' ? moves : strokes).length} onClick={undo}><Undo2 /></button>
        <button type="button" aria-label={t('p_restart')} data-testid="play-restart" disabled={!moves.length && !strokes.length} onClick={() => { setPages(all => ({ ...all, [at]: EMPTY })); setNote(''); setDraft(null); setPad(null); }}><RotateCcw /></button></span>
    </div>
    <p className={'play-note' + (finished ? ' is-done' : note ? ' is-wrong' : '')} role="status">{finished ? t(type === 'dots' ? 'p_colour' : 'p_done') : note || (solve ? t('p_' + type, { n: total }) : t('p_pen'))}{solve && !finished && type !== 'maze' && <b>{score(sheet, moves)} / {total}</b>}</p>
    <div className="play-stage">
      {type === 'story' ? <StoryCards sheet={sheet} moves={moves} onPick={pickStory} /> : <div className="play-crop" style={{ aspectRatio: `1000 / ${whole ? PAGE_H : PAGE_H - 104}`, '--ratio': whole ? 0.707 : 0.763 }}>
        <div className="play-page" style={{ marginTop: whole ? 0 : '-10.4%' }}>
          <canvas ref={base} aria-hidden="true" /><canvas ref={pen} className="play-pen" aria-hidden="true" />
          <svg viewBox={`0 0 1000 ${PAGE_H}`} data-testid="play-page" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}><rect width="1000" height={PAGE_H} fill="transparent" />{marks}</svg>
        </div></div>}
    </div>
    {pad !== null && !finished ? <div className="play-tools play-pad" role="group" aria-label={t('p_count')}>{Array.from({ length: 12 }, (_, i) => <button key={i} type="button" onClick={() => answer(i + 1)}>{i + 1}</button>)}</div>
      : type !== 'story' && <div className="play-tools" role="group" aria-label={t('p_pen')}>
        {solve && <button type="button" aria-label={t('play')} aria-pressed={solving} onClick={() => setTool('solve')}><Hand /></button>}
        {COLOURS.map((c, i) => <button key={c} type="button" className="play-colour" style={{ '--c': c }} aria-label={t('p_colour_n', { n: i + 1 })} aria-pressed={using === c} onClick={() => { setTool(c); setDraft(null); }} />)}
        <button type="button" aria-label={t('p_erase')} aria-pressed={using === 'erase'} onClick={() => setTool('erase')}><Eraser /></button>
      </div>}
  </div>;
}
