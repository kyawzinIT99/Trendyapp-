import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Brush, Check, Download, Eraser, Eye, Printer, Redo2, RotateCcw, Scissors, Share2, Shirt, Sparkles, Undo2, UserRound, X, ZoomIn, ZoomOut } from 'lucide-react';
import { LENGTHS, NO_EDIT, NO_WEAR, TEXTURES, colourAt, paint, steps } from './idEdit.js';
import { FRAME, drawIdPhoto, frameWidth } from './idPhoto.js';

const TOOLS = { keep: ['30,170,90', Brush], remove: ['220,40,40', Eraser], restore: ['40,110,230', RotateCcw] };
const TABS = [['auto', Sparkles], ['skin', UserRound], ['hair', Scissors], ['shirt', Shirt], ['refine', Brush], ['export', Download]];
const limit = (v, a, b) => Math.max(a, Math.min(b, v));

/** The person's own corrections: brushes for the cut-out, the place of the outfit, hair and skin colours. value = { edit, wear, light }. */
export default function IdEditor({ t, photo, place, size, value, wearing, look, blocked, note, busy, onChange, onFinish, onClose }) {
  const [tab, setTab] = useState('refine'), [tool, setTool] = useState('keep'), [thick, setThick] = useState(26), [soft, setSoft] = useState(0.5);
  const [log, setLog] = useState(() => steps.start(value)), [view, setView] = useState({ z: 1, x: 0, y: 0 }), [before, setBefore] = useState(false);
  const main = useRef(null), top = useRef(null), stage = useRef(null), box = useRef(null), fingers = useRef(new Map()), stroke = useRef(null), moved = useRef(0), sliding = useRef(false);
  const leave = useRef(onClose); leave.current = onClose;
  const now = log.now, fw = frameWidth(size), shape = fw / FRAME;

  useEffect(() => { onChange(now); }, [now]);
  useEffect(() => {
    const last = document.activeElement; box.current?.focus();
    const key = (e) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); leave.current(); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); setLog(e.shiftKey ? steps.redo : steps.undo); }
    };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); last?.focus?.(); };
  }, []);
  // Made off the screen and copied in one step in a screen frame: a canvas that is also read pixel by pixel can appear late on a phone.
  const made = useRef(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!main.current) return;
      const work = made.current ||= document.createElement('canvas');
      if (before) { const g = work.getContext('2d'), k = 760 / FRAME; work.width = Math.round(fw * k); work.height = 760; g.fillStyle = '#fff'; g.fillRect(0, 0, work.width, work.height); g.drawImage(photo, place.x * k, place.y * k, photo.width * place.s * k, photo.height * place.s * k); } else drawIdPhoto(work, look(760));
      for (const c of [main.current, top.current]) if (c.width !== work.width || c.height !== work.height) { c.width = work.width; c.height = work.height; }
      main.current.getContext('2d').drawImage(work, 0, 0);
      if (!stroke.current) top.current.getContext('2d').clearRect(0, 0, work.width, work.height);
    });
    return () => cancelAnimationFrame(frame);
  }, [now, before, look, photo, place]);

  const put = (part) => setLog((s) => steps.add(s, { ...s.now, ...part }));
  const edit = (part) => put({ edit: { ...now.edit, ...part } });
  // A slider or a drag is one step, however many values it passes.
  const slip = (part) => setLog((s) => { const next = { ...s.now, ...(typeof part === 'function' ? part(s.now) : part) }; const first = !sliding.current; sliding.current = true; return first ? steps.add(s, next) : steps.swap(s, next); });
  const settle = () => { sliding.current = false; };
  const zoomTo = (z, cx = 0, cy = 0) => setView((v) => { const q = limit(z, 1, 6), f = q / v.z; return q === 1 ? { z: 1, x: 0, y: 0 } : { z: q, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f }; });

  // Where a finger is: in pixels of the photo, and in units of the finished picture.
  const spot = (e) => { const r = main.current.getBoundingClientRect(), u = (e.clientX - r.left) / r.width * fw, v = (e.clientY - r.top) / r.height * FRAME; return { x: (u - place.x) / place.s, y: (v - place.y) / place.s, unit: fw / r.width }; };
  const show = () => { const o = top.current, g = o.getContext('2d'), k = 760 / FRAME, s = stroke.current; g.clearRect(0, 0, o.width, o.height); if (!s) return; g.save(); g.translate(place.x * k, place.y * k); paint(g, s, place.s * k, TOOLS[s.tool][0]); g.restore(); };
  const down = (e) => {
    stage.current.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, [e.clientX, e.clientY]); moved.current = fingers.current.size > 1 ? 99 : 0;
    if (fingers.current.size > 1) { stroke.current = null; show(); return; }
    if (tab === 'refine' && !before) { const p = spot(e); stroke.current = { tool, points: [[p.x, p.y]], r: thick / 2 * p.unit / place.s, soft }; show(); }
  };
  const go = (e) => {
    const all = fingers.current, old = all.get(e.pointerId); if (!old) return;
    const p = [e.clientX, e.clientY], other = [...all].find(([id]) => id !== e.pointerId)?.[1], dx = p[0] - old[0], dy = p[1] - old[1]; all.set(e.pointerId, p); moved.current += Math.hypot(dx, dy);
    const dress = tab === 'shirt' && wearing && !before, unit = spot(e).unit;
    if (other) {
      const a = Math.max(20, Math.hypot(old[0] - other[0], old[1] - other[1])), b = Math.max(20, Math.hypot(p[0] - other[0], p[1] - other[1]));
      if (dress) { let turn = Math.atan2(p[1] - other[1], p[0] - other[0]) - Math.atan2(old[1] - other[1], old[0] - other[0]); if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2; slip((s) => ({ wear: { ...s.wear, scale: limit(s.wear.scale * b / a, 0.75, 1.6), turn: limit(s.wear.turn + turn * 180 / Math.PI, -12, 12) } })); return; }
      const r = stage.current.getBoundingClientRect(), cx = (p[0] + other[0]) / 2 - r.left - r.width / 2, cy = (p[1] + other[1]) / 2 - r.top - r.height / 2;
      setView((v) => { const z = limit(v.z * b / a, 1, 6), f = z / v.z; return z === 1 ? { z, x: 0, y: 0 } : { z, x: cx - (cx - v.x) * f + dx / 2, y: cy - (cy - v.y) * f + dy / 2 }; });
      return;
    }
    if (stroke.current) { const q = spot(e); stroke.current.points.push([q.x, q.y]); show(); return; }
    if (dress) slip((s) => ({ wear: { ...s.wear, dx: limit(s.wear.dx + dx * unit, -60, 60), dy: limit(s.wear.dy + dy * unit, -45, 75) } }));
    else setView((v) => (v.z > 1 ? { ...v, x: v.x + dx, y: v.y + dy } : v));
  };
  const up = (e) => {
    if (!fingers.current.delete(e.pointerId)) return;
    const s = stroke.current; stroke.current = null; settle();
    if (s && e.type !== 'pointercancel') { edit({ strokes: [...now.edit.strokes, s] }); return; }
    if (s) show();
    // A tap in Skin or Hair takes the colour there.
    if ((tab === 'skin' || tab === 'hair') && moved.current < 8 && e.type === 'pointerup') { const p = spot(e), c = colourAt(photo, p.x, p.y); if (c) edit({ [tab]: [...now.edit[tab].slice(-4), c] }); }
  };
  const wheel = (e) => { const r = stage.current.getBoundingClientRect(); zoomTo(view.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); };

  // Chosen as soon as the finger lands: an iPhone can drop the click while the picture is still being drawn.
  const at = (choose) => ({ onPointerDown: choose, onClick: choose });
  const icon = (Icon, name, onClick, off, id, on) => <button type="button" aria-label={t(name)} title={t(name)} disabled={off} aria-pressed={on} onClick={onClick} data-testid={`ed-${id}`}><Icon size={22} aria-hidden="true" /></button>;
  const pill = (on, onClick, label, id) => <button key={id} type="button" className={on ? 'is-on' : ''} aria-pressed={on} onClick={onClick} data-testid={`ed-${id}`}>{label}</button>;
  const slide = (name, v, min, max, set) => <label key={name}><span>{t(name)}</span><input type="range" min={min} max={max} step="0.01" value={v} data-testid={`ed-${name}`} onChange={(e) => set(Number(e.target.value))} onPointerUp={settle} onKeyUp={settle} onBlur={settle} /></label>;
  const dress = (name, key, min, max, sign = 1) => slide(name, now.wear[key] * sign, min, max, (v) => slip((s) => ({ wear: { ...s.wear, [key]: v * sign } })));
  const colours = (id) => <div className="id-ed-row">{now.edit[id].map((c, i) => <button key={i} type="button" className="id-ed-chip" style={{ background: `rgb(${c})` }} aria-label={t('ed_drop')} onClick={() => edit({ [id]: now.edit[id].filter((_, n) => n !== i) })}><X size={16} aria-hidden="true" /></button>)}</div>;
  const group = (name, row) => <div className="id-ed-row" role="group" aria-label={t(name)}><b>{t(name)}</b>{row}</div>;

  return createPortal(<div className="id-cam id-ed" role="dialog" aria-modal="true" aria-label={t('edit')} data-testid="id-editor" ref={box} tabIndex={-1}>
    <div className="id-ed-top">
      {icon(Undo2, 'ed_undo', () => setLog(steps.undo), !log.past.length, 'undo')}{icon(Redo2, 'ed_redo', () => setLog(steps.redo), !log.next.length, 'redo')}
      {icon(ZoomOut, 'ed_out', () => zoomTo(view.z / 1.5), view.z <= 1, 'out')}{icon(ZoomIn, 'ed_in', () => zoomTo(view.z * 1.5), view.z >= 6, 'in')}
      {icon(Eye, 'ed_before', () => setBefore(!before), false, 'before', before)}
      <button type="button" className="is-done" onClick={onClose} data-testid="ed-done"><Check size={20} aria-hidden="true" /> {t('ed_done')}</button>
    </div>
    <div className="id-ed-stage" ref={stage} onPointerDown={down} onPointerMove={go} onPointerUp={up} onPointerCancel={up} onWheel={wheel} data-testid="ed-stage">
      <div style={{ '--shape': shape, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}><canvas ref={main} role="img" aria-label={t('title')} data-testid="ed-view" /><canvas ref={top} aria-hidden="true" /></div>
      {before && <em>{t('ed_before')}</em>}
    </div>
    <div className="id-ed-panel">
      {tab === 'auto' && <><p>{t('ed_auto')}</p><div className="id-ed-row"><button type="button" className="is-on" onClick={() => put({ edit: NO_EDIT, wear: NO_WEAR, light: 0 })} data-testid="ed-again"><Sparkles size={18} aria-hidden="true" /> {t('ed_again')}</button></div></>}
      {tab === 'skin' && <><p>{t('ed_skin')}</p>{colours('skin')}{slide('light', now.light, 0, 1, (v) => slip({ light: v }))}</>}
      {tab === 'hair' && <><p>{t('ed_hair')}</p>{colours('hair')}{group('ed_length', LENGTHS.map((id) => pill(now.edit.length === id, () => edit({ length: id }), t(`h_${id}`), `len-${id}`)))}{group('ed_texture', Object.keys(TEXTURES).map((id) => pill(now.edit.texture === id, () => edit({ texture: id }), t(`h_${id}`), `tex-${id}`)))}</>}
      {tab === 'shirt' && (wearing ? <><p>{t('ed_shirt')}</p><div className="id-ed-slides">{dress('wear', 'scale', 0.75, 1.6)}{dress('ed_turn', 'turn', -12, 12)}{dress('ed_neck', 'neck', 0.8, 1.3)}{dress('ed_rise', 'rise', 0, 1)}{dress('ed_wide', 'wide', 0.85, 1.3)}{dress('ed_shade', 'shade', 0, 2)}</div></> : <p>{t('ed_first')}</p>)}
      {tab === 'refine' && <><div className="id-ed-row id-ed-tools">{Object.entries(TOOLS).map(([id, [c, Icon]]) => <button key={id} type="button" aria-pressed={tool === id} style={{ '--c': c }} {...at(() => setTool(id))} data-testid={`ed-${id}`}><Icon size={18} aria-hidden="true" /> {t(`ed_${id}`)}</button>)}</div><p className="is-tip">{t(`ed_${tool}_tip`)}</p><div className="id-ed-slides">{slide('ed_size', thick, 6, 70, setThick)}{slide('ed_soft', soft, 0, 1, setSoft)}</div></>}
      {tab === 'export' && <><p role="status">{busy ? t('busy') : note || t('private')}</p><div className="id-ed-row id-ed-do">{[['print', Printer], ['share', Share2], ['save', Download]].map(([act, Icon]) => <button key={act} type="button" disabled={blocked} onClick={() => onFinish(act)} data-testid={`ed-do-${act}`}><Icon size={18} aria-hidden="true" /> {t(act)}</button>)}</div></>}
    </div>
    <nav className="id-ed-tabs" aria-label={t('edit')}>{TABS.map(([id, Icon]) => <button key={id} type="button" aria-pressed={tab === id} {...at(() => setTab(id))} data-testid={`ed-tab-${id}`}><Icon size={21} aria-hidden="true" /><span>{t(`t_${id}`)}</span></button>)}</nav>
  </div>, document.body);
}
