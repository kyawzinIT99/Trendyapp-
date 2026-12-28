import { useEffect, useMemo, useRef } from 'react';
import { isBirthdaySceneFree } from '../services/clubAccess.js';
import { STAGE, buildModel } from './template.js';
import { FRAMES, SCENES, resolveStyle } from './themes.js';
import { PNG_TIME, computeLayout, drawFrame } from './renderer.js';

// Free designs come first, so nobody has to hunt for them.
const ORDERED = [...SCENES].sort((a, b) => Number(isBirthdaySceneFree(b.id)) - Number(isBirthdaySceneFree(a.id)));

/** Draws a list of small cards one by one after typing settles, so the page stays smooth. */
function useSmallCards(jobs) {
  const root = useRef(null);
  useEffect(() => {
    if (!jobs.length) return undefined;
    const stage = document.createElement('canvas');
    stage.width = STAGE.width;
    stage.height = STAGE.height;
    const ctx = stage.getContext('2d', { alpha: false });
    let i = 0;
    let timer;
    const next = () => {
      const job = jobs[i];
      i += 1;
      const target = root.current?.querySelector(`canvas[data-small="${job.id}"]`);
      if (target) {
        drawFrame(ctx, PNG_TIME, job.layout, { style: job.style, seed: 20261211, photoImg: job.photoImg });
        const out = target.getContext('2d');
        out.imageSmoothingQuality = 'high';
        out.drawImage(stage, ...job.crop, 0, 0, target.width, target.height);
        target.dataset.ready = '1';
      }
      if (i < jobs.length) timer = setTimeout(next, 8);
    };
    timer = setTimeout(next, 220);
    return () => clearTimeout(timer);
  }, [jobs]);
  return root;
}

export function DesignPicker({ layout, paletteId, frameId, photoImg, sceneId, language, isClub, disabled, onPick, onLocked }) {
  const jobs = useMemo(() => (layout ? ORDERED.map((s) => ({
    id: s.id, layout, photoImg, style: resolveStyle({ sceneId: s.id, paletteId, frameId }), crop: [0, 0, STAGE.width, STAGE.height],
  })) : []), [layout, paletteId, frameId, photoImg]);
  const root = useSmallCards(jobs);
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
            <canvas data-small={s.id} width="216" height="384" aria-hidden="true" />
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
  const root = useSmallCards(jobs);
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
          <canvas data-small={f.id} width="280" height="134" aria-hidden="true" />
          <span>{f.label}</span>
        </button>
      ))}
    </div>
  );
}
