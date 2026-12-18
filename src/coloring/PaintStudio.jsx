import { useEffect, useRef, useState } from 'react';
import {
  Brush, Check, ChevronLeft, ChevronRight, Download, Eraser, PaintBucket,
  Pipette, Redo2, RotateCcw, Undo2, LayoutGrid, X,
} from 'lucide-react';
import { PICTURES } from './catalog.js';
import { artThumbnail, loadArtImage } from './pageRenderer.js';
import { fill, initPaint, paintedImage, replay, stroke } from './paint.js';

const COLORS = {
  Red: '#ef4444', Orange: '#ff8938', Yellow: '#ffcf33', Lime: '#99d344',
  Green: '#1cab70', Aqua: '#20c9c4', Sky: '#60c7fa', Blue: '#3478ef',
  Violet: '#8656e8', Pink: '#f362aa', Peach: '#ffc3a0', Brown: '#975331',
  Gray: '#8294ab', Black: '#202332', White: '#ffffff',
};

function Tool({ label, icon: Icon, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      <Icon size={21} aria-hidden="true" />
    </button>
  );
}

export default function PaintStudio({ artId, onSelect, actions, onChange, download, saved, story, language }) {
  const canvas = useRef(null);
  const layer = useRef(null);
  const active = useRef(null);
  const strip = useRef(null);
  const gallery = useRef(null);
  const [tool, setTool] = useState('Fill');
  const [color, setColor] = useState(COLORS.Sky);
  const [size, setSize] = useState(34);
  const [redo, setRedo] = useState([]);
  const [loaded, setLoaded] = useState(null);
  const [error, setError] = useState('');
  const sequence = story?.some((pic) => pic.artId === artId) ? story : PICTURES;
  const index = sequence.findIndex((item) => item.artId === artId);
  const item = sequence[index];
  const ready = loaded?.id === artId && !!loaded.img;

  useEffect(() => {
    let cancelled = false;
    setRedo([]);
    setError('');
    active.current = null;
    layer.current = null;
    const row = strip.current;
    const selected = row.querySelector('[aria-pressed=true]');
    if (selected) row.scrollLeft = selected.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2;
    loadArtImage(artId).then((img) => {
      if (cancelled) return;
      if (img) {
        const surface = initPaint(canvas.current, img);
        replay(surface, actions);
        layer.current = surface;
      } else setError('Picture unavailable. Refresh to retry.');
      setLoaded({ id: artId, img });
    });
    return () => { cancelled = true; };
    // Live strokes are applied directly. Replay only on picture change or undo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artId]);

  function point(event) {
    const { width, height } = canvas.current;
    const box = canvas.current.getBoundingClientRect();
    return [
      Math.max(0, Math.min(width - 1, Math.floor((event.clientX - box.left) * width / box.width))),
      Math.max(0, Math.min(height - 1, Math.floor((event.clientY - box.top) * height / box.height))),
    ];
  }

  function commit(action) {
    setRedo([]);
    onChange([...actions, action]);
  }

  function begin(event) {
    if (!ready || !layer.current || active.current || !event.isPrimary || event.button !== 0) return;
    const [x, y] = point(event);
    const { ctx, outline } = layer.current;
    if (tool === 'Fill') {
      const action = { color, x, y };
      if (fill(ctx, outline, action)) commit(action);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const action = { points: [x, y], size, color: tool === 'Eraser' ? '#ffffff' : color };
    active.current = { id: event.pointerId, action };
    stroke(ctx, action);
  }

  function move(event) {
    if (active.current?.id !== event.pointerId) return;
    const { action } = active.current;
    const [x, y] = point(event);
    if (action.points.at(-2) === x && action.points.at(-1) === y) return;
    action.points.push(x, y);
    stroke(layer.current.ctx, action, action.points.length - 4);
  }

  function finish(event) {
    if (active.current?.id !== event.pointerId) return;
    const { action } = active.current;
    active.current = null;
    commit(action);
  }

  function restore(next, stack) {
    if (active.current || !layer.current) return;
    replay(layer.current, next);
    setRedo(stack);
    onChange(next);
  }

  function choose(value) {
    setColor(value);
    if (tool === 'Eraser') setTool('Brush');
  }

  function savePng() {
    const result = paintedImage(loaded.img, actions);
    // A clean picture is an Image; encode both cases through a canvas.
    const out = document.createElement('canvas');
    out.width = result.naturalWidth || result.width;
    out.height = result.naturalHeight || result.height;
    out.getContext('2d').drawImage(result, 0, 0);
    out.toBlob((blob) => {
      if (blob) download(blob, artId + '.png');
      else setError('PNG export failed. Please try again.');
    }, 'image/png');
  }

  return (
    <section className="paint" aria-label="Live coloring">
      <div className="paint-heading">
        <Tool label="Previous picture" icon={ChevronLeft} disabled={!index} onClick={() => onSelect(sequence[index - 1])} />
        <div>
          <strong>{item.en}</strong>
          <small>{index + 1} / {sequence.length} · {item.my}</small>
          {item.story && <span className="paint-story">{language === 'both'
            ? item.story.my + ' ' + item.story.en : item.story[language]}</span>}
        </div>
        <Tool label="Next picture" icon={ChevronRight} disabled={index === sequence.length - 1} onClick={() => onSelect(sequence[index + 1])} />
      </div>
      <div className="paint-sheet">
        <canvas ref={canvas} aria-label={item.en} onPointerDown={begin} onPointerMove={move}
          onPointerUp={finish} onLostPointerCapture={finish} onPointerCancel={finish}
          onContextMenu={(event) => event.preventDefault()} />
        {ready ? <img src={loaded.img.src} alt="" draggable="false" />
          : <div className="cs-loading">{error || 'Loading picture…'}</div>}
      </div>
      <div className="paint-tools">
        <div className="paint-toolbar" role="group" aria-label="Painting tools">
          {Object.entries({ Fill: PaintBucket, Brush, Eraser }).map(([label, icon]) => (
            <Tool key={label} label={label} icon={icon} aria-pressed={tool === label} onClick={() => setTool(label)} />
          ))}
          <span />
          <Tool label="Undo" icon={Undo2} disabled={!ready || !actions.length}
            onClick={() => restore(actions.slice(0, -1), [...redo, actions.at(-1)])} />
          <Tool label="Redo" icon={Redo2} disabled={!ready || !redo.length}
            onClick={() => restore([...actions, redo.at(-1)], redo.slice(0, -1))} />
          <Tool label="Clear picture" icon={RotateCcw} disabled={!ready || !actions.length} onClick={() => {
            if (window.confirm('Clear all colors from this picture?')) restore([], [...actions].reverse());
          }} />
        </div>
        <div className="paint-swatches" role="group" aria-label="Colors">
          {Object.entries(COLORS).map(([label, hex]) => (
            <button key={label} type="button" title={label} aria-label={label} aria-pressed={color === hex}
              style={{ background: hex }} onClick={() => choose(hex)}>
              {color === hex && <Check size={17} strokeWidth={3} />}
            </button>
          ))}
          <label title="Custom color" style={{ background: color }}>
            <Pipette size={18} />
            <input type="color" aria-label="Custom color" value={color} onChange={(e) => choose(e.target.value)} />
          </label>
        </div>
        {tool !== 'Fill' && <label className="paint-size">
          {tool} size
          <input type="range" min="3" max="130" value={size} onChange={(e) => setSize(Number(e.target.value))} />
          <output>{size}</output>
        </label>}
        <button type="button" className="cs-btn cs-btn-primary" disabled={!ready} onClick={savePng}>
          <Download size={18} /> Download PNG
        </button>
        {!saved && <small role="alert">Storage unavailable. Download before leaving this page.</small>}
        {error && ready && <small role="alert">{error}</small>}
      </div>
      <div className="paint-browser">
        <Tool label="Browse pictures" icon={LayoutGrid} onClick={() => gallery.current.showModal()} />
      <div className="paint-strip" ref={strip} aria-label="Choose a picture">
        {sequence.map((pic) => (
          <button type="button" key={pic.artId} title={pic.en} aria-pressed={artId === pic.artId} onClick={() => onSelect(pic)}>
            <img src={artThumbnail(pic.artId)} alt={pic.en} loading="lazy" fetchPriority="low" />
          </button>
        ))}
      </div>
      </div>
      <dialog className="paint-gallery" ref={gallery} aria-label="Picture library">
        <div className="gallery-top">
          <strong>{PICTURES.length} pictures</strong>
          <Tool label="Close gallery" icon={X} onClick={() => gallery.current.close()} />
        </div>
        <div className="gallery-grid">
          {PICTURES.map((pic) => (
            <button type="button" key={pic.artId} aria-pressed={pic.artId === artId}
              onClick={() => { onSelect(pic); gallery.current.close(); }}>
              <img src={artThumbnail(pic.artId)} alt="" loading="lazy" />
              {pic.en}
            </button>
          ))}
        </div>
      </dialog>
    </section>
  );
}
