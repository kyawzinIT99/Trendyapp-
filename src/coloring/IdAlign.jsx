import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import IdFrame from './IdFrame.jsx';
import { OVAL, alignCrop, alignStart, guideHint } from './idGuide.js';

const W = 300, H = 400;

/** A chosen photo in the same frame as the live camera. It starts in the right place; a finger or two can move it. */
export default function IdAlign({ t, photo, face, onUse, onClose }) {
  const first = useRef(alignStart(photo.width, photo.height, face)).current;
  const [at, setAt] = useState(first), [moved, setMoved] = useState(false);
  const view = useRef(null), box = useRef(null), fingers = useRef(new Map()), leave = useRef(onClose); leave.current = onClose;

  useEffect(() => {
    const before = document.activeElement; box.current?.focus();
    const key = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); leave.current(); } };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); before?.focus?.(); };
  }, []);
  useEffect(() => {
    const c = view.current, g = c.getContext('2d'), k = c.width / W;
    g.imageSmoothingQuality = 'high'; g.fillStyle = '#e9efec'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(photo, at.x * k, at.y * k, photo.width * at.s * k, photo.height * at.s * k);
  }, [at, photo]);

  const change = (fn) => { setMoved(true); setAt(fn); };
  // Bigger or smaller around one point, within sensible limits.
  const grow = (p, by, x, y) => { const s = Math.max(first.s * 0.4, Math.min(first.s * 4, p.s * by)), q = s / p.s; return { s, x: x - (x - p.x) * q, y: y - (y - p.y) * q }; };
  const spot = (e) => { const r = view.current.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const lift = (e) => { fingers.current.delete(e.pointerId); };
  const hand = {
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, spot(e)); },
    onPointerMove: (e) => {
      const all = fingers.current, old = all.get(e.pointerId); if (!old) return;
      const now = spot(e), other = [...all].find(([id]) => id !== e.pointerId)?.[1]; all.set(e.pointerId, now);
      if (!other) { change((p) => ({ ...p, x: p.x + now[0] - old[0], y: p.y + now[1] - old[1] })); return; }
      const far = (a) => Math.max(8, Math.hypot(a[0] - other[0], a[1] - other[1])), by = far(now) / far(old), mx = (now[0] + other[0]) / 2, my = (now[1] + other[1]) / 2;
      change((p) => { const q = grow(p, by, mx, my); return { ...q, x: q.x + (now[0] - old[0]) / 2, y: q.y + (now[1] - old[1]) / 2 }; });
    },
    onPointerUp: lift, onPointerCancel: lift,
    onKeyDown: (e) => { const m = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key]; if (m) { e.preventDefault(); change((p) => ({ ...p, x: p.x + m[0], y: p.y + m[1] })); } },
  };
  const good = face && guideHint({ top: face.top * at.s + at.y, chin: face.chin * at.s + at.y, cx: face.cx * at.s + at.x }, W, H) === 'cam_good';
  const cy = (OVAL.top + OVAL.height / 2) * H;
  return createPortal(<div className="id-cam" role="dialog" aria-modal="true" aria-label={t('choose')} data-testid="id-align" ref={box} tabIndex={-1}>
    <div className="id-cam-top"><p role="status" className={good ? 'is-good' : ''} data-testid="id-align-hint">{t(good ? 'align_good' : 'align_move')}</p><button type="button" aria-label={t('close')} onClick={onClose} data-testid="id-align-close"><X size={24} /></button></div>
    <div className={`id-cam-view ${good ? 'is-good' : ''}`}>
      <canvas ref={view} width={W * 2} height={H * 2} tabIndex={0} role="img" aria-label={t('align_move')} data-testid="id-align-view" {...hand} />
      <IdFrame />
    </div>
    <div className="id-align-bar">
      <label><span>{t('zoom')}</span><input type="range" min="0.4" max="4" step="0.01" value={at.s / first.s} data-testid="id-align-zoom" onChange={(e) => { const v = Number(e.target.value); change((p) => grow(p, v * first.s / p.s, OVAL.cx * W, cy)); }} /></label>
      <button type="button" onClick={() => onUse(moved ? alignCrop(at, photo.width, photo.height) : null)} data-testid="id-use"><Check size={22} aria-hidden="true" /> {t('use')}</button>
    </div>
  </div>, document.body);
}
