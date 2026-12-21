import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BRUSH_TOOLS, drawPoint, readDrawing, replayDrawing, saveDrawing } from './drawing.js';
import {
  ArrowLeft, Check, Download, Eraser, Image as ImageIcon, Maximize2, Minimize2, Pencil, RotateCcw, Save, Share2, Sparkles, Trash2,
} from 'lucide-react';
import { PICTURES } from './catalog.js';
import ScratchFactsCard from './ScratchFactsCard.jsx';
import TraceGuide from './TraceGuide.jsx';
import InAppBrowserBanner from '../components/InAppBrowserBanner.jsx';
import MobileTabBar from '../components/MobileTabBar.jsx';
import { saveBlobFile, shareBlobFile } from '../services/nativeDownload.js';

const MODES = [
  { id: 'scratch', en: '🌈 Scratch Foil', my: '🌈 ရောင်စုံခြစ်ဆွဲ' },
  { id: 'trace', en: '📷 Trace Photo', my: '📷 ပုံပေါ်ခြစ်ဆွဲ' },
  { id: 'draw', en: '✏️ Free Draw', my: '✏️ လွတ်လပ်စွာဆွဲ' },
];

const FOIL_THEMES = [
  { id: 'rainbow', label: 'Rainbow', stops: ['#ff5c8a', '#ffb703', '#ffe066', '#06d6a0', '#4cc9f0', '#b5179e'] },
  { id: 'galaxy', label: 'Galaxy', stops: ['#38bdf8', '#818cf8', '#c084fc', '#f472b6', '#fde047'] },
  { id: 'sunset', label: 'Sunset', stops: ['#ff595e', '#ff924c', '#ffca3a', '#f72585'] },
  { id: 'neon', label: 'Neon', stops: ['#00f5d4', '#00bbf9', '#fee440', '#f15bb5'] },
];

const BRUSH_COLORS = [
  '#1b1340', '#64748b', '#92400e', '#ef476f', '#fb7185',
  '#ff6b35', '#ff9f1c', '#ffd166', '#a3e635', '#06d6a0',
  '#10b981', '#0ea5e9', '#118ab2', '#6366f1', '#7209b7',
  '#c084fc', '#f472b6', '#fde68a', '#fbcfe8', '#ffffff',
];

const CANVAS_W = 900;
const CANVAS_H = 680;

const DRAFT = 'trendy-drawing-v1:';

async function identifyPhoto(file) {
  // Match the same file after a reload without retaining its name or contents.
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return 'photo:' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

function readSetting(name, valid, fallback) {
  try {
    const saved = localStorage.getItem(DRAFT + name);
    if (valid(saved)) return saved;
  } catch { /* Private browsing can block storage. */ }
  return fallback;
}

export default function DrawStudio() {
  const params = new URLSearchParams(location.search);
  const lang = params.get('lang') === 'my' ? 'my' : 'en';
  const my = lang === 'my';

  const [mode, setMode] = useState(() => readSetting('mode', id => MODES.some(m => m.id === id), 'scratch'));
  const [foilTheme, setFoilTheme] = useState(() => readSetting('foil', id => FOIL_THEMES.some(t => t.id === id), 'rainbow'));
  const [color, setColor] = useState('#1b1340');
  const [brush, setBrush] = useState('crayon');
  const [size, setSize] = useState(16);
  const [erasing, setErasing] = useState(false);
  const [traceOpacity, setTraceOpacity] = useState(0.4);
  const [traceArtId, setTraceArtId] = useState(() =>
    readSetting('trace', id => id === 'photo' || PICTURES.some(p => p.artId === id), PICTURES[0].artId));
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [photoId, setPhotoId] = useState(() =>
    readSetting('photoId', id => /^photo:[a-f0-9]{64}$/.test(id), 'photo'));
  const [photoPending, setPhotoPending] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [guideImage, setGuideImage] = useState(null);
  const uploadId = useRef(0);
  const [showOverlayPhoto, setShowOverlayPhoto] = useState(true);
  const [unsaved, setUnsaved] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const savedTimerRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [cursorPt, setCursorPt] = useState(null); // { x, y } in % for desktop preview ring

  const canvasRef = useRef(null);
  const activeStroke = useRef(null);
  const drafts = useRef(new Map());
  const fileInputRef = useRef(null);
  const tracingPhoto = traceArtId === 'photo';
  const needsGuide = mode === 'trace' && showOverlayPhoto;
  const draftKey = DRAFT + (mode === 'trace' ? 'trace:' + (tracingPhoto ? photoId : traceArtId) : mode);

  useLayoutEffect(() => {
    setGuideImage(null);
  }, [draftKey, needsGuide, uploadedUrl]);

  useLayoutEffect(() => {
    if (!drafts.current.has(draftKey)) {
      drafts.current.set(draftKey, { strokes: readDrawing(draftKey), cleared: null, unsaved: false });
    }
    const draft = drafts.current.get(draftKey);
    replayDrawing(canvasRef.current, mode, draft.strokes);
    setSavedToast(false);
    setUnsaved(draft.unsaved);
    setCursorPt(null);
  }, [draftKey, mode]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT + 'mode', mode);
      localStorage.setItem(DRAFT + 'foil', foilTheme);
      localStorage.setItem(DRAFT + 'trace', traceArtId);
      localStorage.setItem(DRAFT + 'photoId', photoId);
    } catch { /* The draft save itself reports storage failures. */ }
  }, [mode, foilTheme, traceArtId, photoId]);

  const persist = useCallback(() => {
    const draft = drafts.current.get(draftKey);
    draft.unsaved = !saveDrawing(draftKey, draft.strokes);
    setUnsaved(draft.unsaved);
  }, [draftKey]);

  const finishStroke = useCallback((e) => {
    const active = activeStroke.current;
    if (!active || (e?.pointerId != null && e.pointerId !== active.id)) return;
    activeStroke.current = null;
    drafts.current.get(draftKey).strokes.push(active.stroke);
    persist();
  }, [draftKey, persist]);

  useEffect(() => {
    window.addEventListener('pagehide', finishStroke);
    return () => window.removeEventListener('pagehide', finishStroke);
  }, [finishStroke]);

  useEffect(() => () => {
    if (uploadedUrl) URL.revokeObjectURL(uploadedUrl);
  }, [uploadedUrl]);

  useEffect(() => () => {
    uploadId.current++;
    clearTimeout(savedTimerRef.current);
  }, []);

  function getPoint(e) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  const handleUndo = useCallback(() => {
    finishStroke();
    const draft = drafts.current.get(draftKey);
    if (draft.strokes.length) draft.strokes.pop();
    else if (draft.cleared) {
      draft.strokes = draft.cleared;
      draft.cleared = null;
    } else return;
    replayDrawing(canvasRef.current, mode, draft.strokes);
    persist();
  }, [draftKey, mode, persist, finishStroke]);

  function clearDrawing() {
    finishStroke();
    const draft = drafts.current.get(draftKey);
    if (!draft.strokes.length) return;
    draft.cleared = draft.strokes;
    draft.strokes = [];
    replayDrawing(canvasRef.current, mode, draft.strokes);
    persist();
  }

  useEffect(() => {
    function onKeyDown(e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') setExpanded(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === 'e') {
        setErasing(true);
      } else if (e.key.toLowerCase() === 'b') {
        setErasing(false);
      } else if (e.key === '[') {
        setSize((s) => Math.max(3, s - 4));
      } else if (e.key === ']') {
        setSize((s) => Math.min(54, s + 4));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo]);

  function appendPoint(e) {
    const { stroke } = activeStroke.current;
    const { x, y } = getPoint(e);
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1;
    const width = Math.max(2, size * (0.45 + pressure * 0.75));
    stroke.points.push(Math.round(x), Math.round(y), Math.round(width * 10) / 10);
    drawPoint(canvasRef.current.getContext('2d'), mode, stroke, stroke.points.length - 3);
  }

  function handlePointerDown(e) {
    if (activeStroke.current || !e.isPrimary || e.button !== 0) return;
    activeStroke.current = { id: e.pointerId, stroke: { color, brush, erase: erasing, points: [] } };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    appendPoint(e);
  }

  function handlePointerMove(e) {
    const canvas = canvasRef.current;
    if (canvas && e.pointerType === 'mouse') {
      const rect = canvas.getBoundingClientRect();
      setCursorPt({
        x: ((e.clientX - rect.left) / rect.width) * 100,
        y: ((e.clientY - rect.top) / rect.height) * 100,
      });
    }
    if (activeStroke.current?.id === e.pointerId) appendPoint(e);
  }

  function handleManualSave() {
    const draft = drafts.current.get(draftKey);
    if (!draft) return;
    const ok = saveDrawing(draftKey, draft.strokes);
    draft.unsaved = !ok;
    setUnsaved(!ok);
    if (ok) {
      setSavedToast(true);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setSavedToast(false), 2000);
    }
  }

  async function handleUploadPhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const request = ++uploadId.current;
    setPhotoPending(true);
    setPhotoError(false);
    const url = URL.createObjectURL(file);
    let id;
    try {
      const image = new Image();
      image.src = url;
      [id] = await Promise.all([identifyPhoto(file), image.decode()]);
    } catch {
      URL.revokeObjectURL(url);
      if (request === uploadId.current) {
        setPhotoPending(false);
        setPhotoError(true);
      }
      return;
    }
    if (request !== uploadId.current) {
      URL.revokeObjectURL(url);
      return;
    }
    finishStroke();
    setPhotoPending(false);
    setPhotoId(id);
    setTraceArtId('photo');
    setUploadedUrl(url);
    setMode('trace');
    setShowOverlayPhoto(true);
    setTraceOpacity(1);
  }

  function exportDrawingBlob(cb) {
    if (photoPending || (needsGuide && !guideImage?.naturalWidth)) return;
    const out = document.createElement('canvas');
    out.width = CANVAS_W;
    out.height = CANVAS_H;
    const octx = out.getContext('2d');

    if (mode === 'scratch') {
      const theme = FOIL_THEMES.find((t) => t.id === foilTheme) || FOIL_THEMES[0];
      const grad = octx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
      theme.stops.forEach((c, i) => grad.addColorStop(i / (theme.stops.length - 1), c));
      octx.fillStyle = grad;
      octx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else {
      octx.fillStyle = '#ffffff';
      octx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      if (needsGuide) {
        const { naturalWidth: w, naturalHeight: h } = guideImage;
        const scale = Math.min(CANVAS_W / w, CANVAS_H / h);
        const dw = w * scale;
        const dh = h * scale;
        octx.save();
        octx.globalAlpha = traceOpacity;
        octx.drawImage(guideImage, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
        octx.restore();
      }
    }

    if (canvasRef.current) octx.drawImage(canvasRef.current, 0, 0);

    out.toBlob((blob) => {
      if (!blob) {
        setPhotoError(true);
        return;
      }
      cb(blob);
    }, 'image/png');
  }

  function handleDownload() {
    exportDrawingBlob(async (blob) => {
      const res = await saveBlobFile(blob, `trendy-drawing-${mode}.png`);
      if (res?.ok) {
        setSavedToast(true);
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        savedTimerRef.current = setTimeout(() => setSavedToast(false), 2600);
      }
    });
  }

  function handleShare() {
    exportDrawingBlob(async (blob) => {
      const filename = `trendy-drawing-${mode}.png`;
      const title = my ? 'Trendy Studio တွင် ဆွဲထားသောပုံ' : 'My drawing from Trendy Studio';
      const res = await shareBlobFile(blob, filename, title);
      if (!res?.ok && !res?.cancelled) {
        const savedRes = await saveBlobFile(blob, filename);
        if (savedRes?.ok) {
          setSavedToast(true);
          if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
          savedTimerRef.current = setTimeout(() => setSavedToast(false), 2600);
        }
      }
    });
  }

  const activeFoil = FOIL_THEMES.find((t) => t.id === foilTheme) || FOIL_THEMES[0];
  const foilCss = `linear-gradient(135deg, ${activeFoil.stops.join(', ')})`;
  const currentPic = PICTURES.find((p) => p.artId === traceArtId) || PICTURES[0];

  return (
    <div className={`draw-studio ${expanded ? 'is-expanded' : ''}`} lang={lang}>
      <InAppBrowserBanner lang={lang} />
      <header className="draw-header">
        <a href={(import.meta.env.VITE_MOBILE_APP === '1' ? './index.html' : './') + (my ? '?lang=my' : '')} className="draw-back">
          <ArrowLeft size={18} /> {my ? 'ပင်မ' : 'Home'}
        </a>
        <div>
          <h1>{my ? '✏️ ပုံဆွဲနှင့် ရောင်စုံခြစ်ခန်း' : '✏️ Drawing & Scratchboard'}</h1>
          <p>{my ? 'ခြစ်ဆွဲ · ပုံပေါ်ခြစ် · လွတ်လပ်စွာဆွဲ' : 'Scratch Rainbow Foil · Trace Any Photo · Free Draw'}</p>
        </div>
        <div className="draw-header-actions">
          <button
            type="button"
            className="draw-back draw-expand-btn"
            aria-pressed={expanded}
            onClick={() => { setExpanded(v => !v); setCursorPt(null); }}
            aria-label={expanded ? 'Exit full canvas' : 'Expand canvas'}
          >
            {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button type="button" className="draw-dl-btn" onClick={handleShare}
            disabled={photoPending || (needsGuide && !guideImage)}
            data-testid="draw-share-btn"
            aria-label="Share drawing">
            <Share2 size={16} /> {my ? 'မျှဝေ' : 'Share'}
          </button>
          <button type="button" className="draw-dl-btn" onClick={handleDownload}
            disabled={photoPending || (needsGuide && !guideImage)}>
            <Download size={16} /> {my ? 'PNG သိမ်း' : 'Save PNG'}
          </button>
        </div>
      </header>

      <main className="draw-main">
        <div className="draw-modes" role="tablist" aria-label="Drawing mode">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              disabled={photoPending}
              aria-selected={mode === m.id}
              className={mode === m.id ? 'is-active' : ''}
              onClick={() => { finishStroke(); setMode(m.id); setErasing(false); }}
            >
              {my ? m.my : m.en}
            </button>
          ))}
        </div>

        <div className="draw-workspace">
          <div className="draw-stage-wrap">
            <div
              className="draw-stage"
              style={{
                background: mode === 'scratch' ? foilCss : '#ffffff',
              }}
            >
              {needsGuide && !tracingPhoto && (
                <TraceGuide key={traceArtId} artId={traceArtId} opacity={traceOpacity} my={my}
                  onLoad={e => setGuideImage(e.currentTarget)} />
              )}
              {needsGuide && tracingPhoto && uploadedUrl && (
                <img
                  key={uploadedUrl}
                  onLoad={e => setGuideImage(e.currentTarget)}
                  src={uploadedUrl}
                  alt=""
                  className="draw-trace-bg"
                  style={{ opacity: traceOpacity }}
                  draggable={false}
                />
              )}
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="draw-canvas"
                data-testid="draw-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                onLostPointerCapture={finishStroke}
                onPointerLeave={() => setCursorPt(null)}
              />
              {cursorPt && (
                <span
                  aria-hidden="true"
                  className="draw-cursor-ring"
                  style={{
                    left: `${cursorPt.x}%`,
                    top: `${cursorPt.y}%`,
                    width: `${Math.max(8, size * 0.9)}px`,
                    height: `${Math.max(8, size * 0.9)}px`,
                  }}
                />
              )}
            </div>
          </div>

          <div className="draw-controls">
          {mode === 'scratch' ? (
            <div className="draw-row">
              {FOIL_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`draw-foil-chip ${foilTheme === t.id ? 'is-active' : ''}`}
                  style={{ background: `linear-gradient(135deg, ${t.stops.join(', ')})` }}
                  onClick={() => { setFoilTheme(t.id); setErasing(false); }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="draw-row draw-brushes" role="radiogroup" aria-label="Brush style">
                {BRUSH_TOOLS.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    role="radio"
                    aria-checked={!erasing && brush === tool.id}
                    className={`draw-brush-btn ${!erasing && brush === tool.id ? 'is-active' : ''}`}
                    onClick={() => { setBrush(tool.id); setErasing(false); }}
                    data-testid={`draw-brush-${tool.id}`}
                  >
                    <span aria-hidden="true">{tool.icon}</span> {my ? tool.my : tool.en}
                  </button>
                ))}
              </div>
              <div className="draw-row draw-swatches">
              {BRUSH_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Color ${hex}`}
                  className={`draw-swatch ${!erasing && color === hex ? 'is-active' : ''}`}
                  style={{ background: hex }}
                  onClick={() => { setColor(hex); setErasing(false); }}
                />
              ))}
              <label className="draw-color-picker" title="Custom color">
                +
                <input
                  type="color"
                  value={color}
                  onChange={(e) => { setColor(e.target.value); setErasing(false); }}
                />
              </label>
              </div>
            </>
          )}

          {mode === 'trace' && (
            <div className="draw-trace-bar">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleUploadPhoto}
              />
              <button type="button" className="draw-tool-btn" onClick={() => fileInputRef.current?.click()}>
                <ImageIcon size={16} /> {my ? 'ကိုယ်ပိုင်ဓာတ်ပုံ ရွေးမယ်' : 'Upload My Photo'}
              </button>
              <select
                value={traceArtId}
                disabled={photoPending}
                onChange={(e) => { finishStroke(); setTraceArtId(e.target.value); setShowOverlayPhoto(true); }}
                aria-label="Pick Trendy picture to trace"
              >
                {(uploadedUrl || traceArtId === 'photo') && (
                  <option value="photo">{my ? 'ကိုယ်ပိုင်ဓာတ်ပုံ' : 'My photo'}</option>
                )}
                {PICTURES.map((p) => (
                  <option key={p.artId} value={p.artId}>{my ? p.my : p.en}</option>
                ))}
              </select>
              <label className="draw-range">
                {my ? 'ပုံထင်ရှားမှု' : 'Photo'}
                <input
                  type="range"
                  min="0.15"
                  max="1"
                  step="0.05"
                  value={traceOpacity}
                  onChange={(e) => setTraceOpacity(Number(e.target.value))}
                />
                <span>{Math.round(traceOpacity * 100)}%</span>
              </label>
              <button
                type="button"
                className={`draw-tool-btn ${showOverlayPhoto && traceOpacity === 0.4 ? 'is-active' : ''}`}
                onClick={() => { setShowOverlayPhoto(true); setTraceOpacity(0.4); }}
              >
                {my ? 'မူကြမ်း 40%' : 'Trace 40%'}
              </button>
              <button
                type="button"
                className={`draw-tool-btn ${showOverlayPhoto && traceOpacity === 1 ? 'is-active' : ''}`}
                onClick={() => { setShowOverlayPhoto(true); setTraceOpacity(1); }}
              >
                {my ? 'အရောင်အပြည့် 100%' : 'Full 100%'}
              </button>
              <button type="button" className="draw-tool-btn" onClick={() => setShowOverlayPhoto((v) => !v)}>
                {showOverlayPhoto ? (my ? 'ပုံဖျောက်' : 'Hide Photo') : (my ? 'ပုံပြ' : 'Show Photo')}
              </button>
            </div>
          )}

          <div className="draw-row draw-actions">
            <button
              type="button"
              className={`draw-tool-btn ${!erasing ? 'is-active' : ''}`}
              onClick={() => setErasing(false)}
            >
              {mode === 'scratch' ? <Sparkles size={16} /> : <Pencil size={16} />}
              {mode === 'scratch' ? (my ? 'ခြစ်တံ' : 'Scratch') : (my ? 'ခဲတံ' : 'Draw')}
            </button>
            <button
              type="button"
              className={`draw-tool-btn ${erasing ? 'is-active' : ''}`}
              onClick={() => setErasing(true)}
            >
              <Eraser size={16} /> {my ? 'ဖျက်' : 'Erase'}
            </button>
            <label className="draw-range">
              {my ? 'အရွယ်' : 'Size'}
              <input
                type="range"
                min="3"
                max="54"
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
              />
              <span>{size}</span>
            </label>
            <button type="button" className="draw-tool-btn" onClick={handleUndo}>
              <RotateCcw size={16} /> {my ? 'နောက်ပြန်' : 'Undo'}
            </button>
            <button type="button" className="draw-tool-btn" onClick={clearDrawing}>
              <Trash2 size={16} /> {my ? 'ရှင်း' : 'Clear'}
            </button>
            <button
              type="button"
              className={`draw-tool-btn ${savedToast ? 'is-active' : ''}`}
              onClick={handleManualSave}
              data-testid="draw-save-btn"
            >
              {savedToast ? <Check size={16} /> : <Save size={16} />}
              {savedToast ? (my ? 'သိမ်းပြီး' : 'Saved!') : (my ? 'သိမ်းမယ်' : 'Save')}
            </button>
            <button
              type="button"
              className="draw-tool-btn is-active"
              onClick={handleShare}
              disabled={photoPending || (needsGuide && !guideImage)}
            >
              <Share2 size={16} /> {my ? 'Social မျှဝေ' : 'Share'}
            </button>
          </div>

          {!unsaved && (
            <p className="draw-autosave-note" role="status" style={{ margin: '4px 0 0', fontSize: 12, fontWeight: 600, color: '#0e6f53' }}>
              ✓ {savedToast
                ? (my ? 'ဤစက်တွင် သိမ်းဆည်းပြီးပါပြီ။' : 'Saved on this device!')
                : (my ? 'အလိုအလျောက် သိမ်းဆည်းပေးနေသည် · PNG ဖြင့်လည်း ဒေါင်းလုဒ်လုပ်နိုင်သည်' : 'Auto-saved on this device · Tap Save PNG to download')}
            </p>
          )}
          {unsaved && <p role="status">{my ? 'ပုံကို မသိမ်းနိုင်ပါ။ PNG ဒေါင်းလုဒ်လုပ်ပါ။' : 'Not saved on this device. Download a PNG before leaving.'}</p>}
          {mode === 'trace' && photoError && <p role="alert">{my ? 'ဓာတ်ပုံဖွင့်မရပါ။ အခြားပုံ ရွေးပါ။' : 'Could not open this photo. Choose another image.'}</p>}
          {mode === 'trace' && tracingPhoto && !uploadedUrl && <p role="status">{my ? 'ကိုယ်ပိုင်ဓာတ်ပုံကို ပြန်ရွေးပါ။' : 'Tracing restored. Choose the original photo again to see it underneath.'}</p>}
          <ScratchFactsCard
            artId={traceArtId}
            title={my ? currentPic?.my : currentPic?.en}
            language={lang}
          />
          <p className="draw-shortcut-hint">
            Desktop: <b>⌘/Ctrl+Z</b> Undo · <b>B</b> Draw · <b>E</b> Erase · <b>[ / ]</b> Size · Tablet Pen pressure supported
          </p>
        </div>
        </div>
      </main>
      <MobileTabBar active="draw" lang={lang} basePrefix="./" />
    </div>
  );
}
