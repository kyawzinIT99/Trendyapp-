import { useEffect, useMemo, useRef } from 'react';
import { isBirthdaySceneFree } from '../services/clubAccess.js';
import { STAGE, buildModel } from './template.js';
import { FRAMES, SCENES, resolveStyle } from './themes.js';
import { PNG_TIME, computeLayout, drawFrame } from './renderer.js';

// Free designs come first, so nobody has to hunt for them.
const ORDERED = [...SCENES].sort((a, b) => Number(isBirthdaySceneFree(b.id)) - Number(isBirthdaySceneFree(a.id)));

/**
 * Draws a list of small cards one by one after typing settles, so the page stays smooth.
 * They become ordinary pictures: thirty live canvases are heavy, and some phones leave them blank.
 */
function useSmallCards(jobs, width, height) {
  const root = useRef(null);
  const urls = useRef(new Map());
  useEffect(() => {
    const made = urls.current;
    return () => { made.forEach((url) => URL.revokeObjectURL(url)); made.clear(); };
  }, []);
  useEffect(() => {
    if (!jobs.length) return undefined;
    const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const stage = canvas(STAGE.width, STAGE.height);
    const ctx = stage.getContext('2d', { alpha: false });
    const small = canvas(width, height);
    const out = small.getContext('2d', { alpha: false });
    out.imageSmoothingQuality = 'high';
    let stopped = false;
    let timer;
    const next = (i) => {
      const job = jobs[i];
      drawFrame(ctx, PNG_TIME, job.layout, { style: job.style, seed: 20261211, photoImg: job.photoImg });
      out.drawImage(stage, ...job.crop, 0, 0, width, height);
      small.toBlob((blob) => {
        if (stopped) return;
        const target = root.current?.querySelector(`img[data-small="${job.id}"]`);
        if (target && blob) {
          const before = urls.current.get(job.id);
          const url = URL.createObjectURL(blob);
          urls.current.set(job.id, url);
          target.src = url;
          target.dataset.ready = '1';
          if (before) URL.revokeObjectURL(before);
        }
        if (i + 1 < jobs.length) timer = setTimeout(next, 4, i + 1);
      }, 'image/jpeg', 0.9);
    };
    timer = setTimeout(next, 220, 0);
    return () => { stopped = true; clearTimeout(timer); };
  }, [jobs, width, height]);
  return root;
}

// A see-through dot, so a card that is not drawn yet shows its plain colour and no broken picture.
const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export function DesignPicker({ layout, paletteId, frameId, photoImg, sceneId, language, isClub, disabled, onPick, onLocked }) {
  const jobs = useMemo(() => (layout ? ORDERED.map((s) => ({
    id: s.id, layout, photoImg, style: resolveStyle({ sceneId: s.id, paletteId, frameId }), crop: [0, 0, STAGE.width, STAGE.height],
  })) : []), [layout, paletteId, frameId, photoImg]);
  const root = useSmallCards(jobs, 216, 384);
  return (
    <div className="bs-scenes" role="radiogroup" aria-label="Card design" ref={root}>
      {ORDERED.map((s) => {
        const locked = !isClub && !isBirthdaySceneFree(s.id);
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={sceneId === s.id}
            data-scene={s.id}
            className={`bs-scene ${sceneId === s.id ? 'is-active' : ''}`}
            onClick={() => (locked ? onLocked(s) : onPick(s.id))}
            disabled={disabled}
          >
            <img data-small={s.id} src={EMPTY} width="216" height="384" alt="" draggable="false" />
            {locked && <em className="bs-vip-pill">VIP</em>}
            <span className="bs-scene-name">{language === 'my' ? s.label.my : s.label.en}</span>
          </button>
        );
      })}
    </div>
  );
}

export function PaperPicker({ value, fontsReady, sceneId, paletteId, photoImg, frameId, disabled, onPick }) {
  const jobs = useMemo(() => {
    if (!fontsReady || !value) return [];
    const ctx = document.createElement('canvas').getContext('2d');
    const model = buildModel(value);
    return FRAMES.map((f) => {
      const style = resolveStyle({ sceneId, paletteId, frameId: f.id });
      return { id: f.id, style, photoImg, layout: computeLayout(ctx, model, style, Boolean(photoImg)), crop: [10, 762, 700, 334] };
    });
  }, [fontsReady, value, sceneId, paletteId, photoImg]);
  const root = useSmallCards(jobs, 280, 134);
  return (
    <div className="bs-frames" role="radiogroup" aria-label="Card paper" ref={root}>
      {FRAMES.map((f) => (
        <button
          key={f.id}
          type="button"
          role="radio"
          aria-checked={frameId === f.id}
          data-frame={f.id}
          className={`bs-frame-pill ${frameId === f.id ? 'is-active' : ''}`}
          onClick={() => onPick(f.id)}
          disabled={disabled}
        >
          <img data-small={f.id} src={EMPTY} width="280" height="134" alt="" draggable="false" />
          <span>{f.label}</span>
        </button>
      ))}
    </div>
  );
}
