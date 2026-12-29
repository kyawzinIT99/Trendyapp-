import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { tally, tallyOnce } from '../report.js';
import {
  Award, Brush, Camera, Check, ChevronLeft, ChevronRight, Copy, Dices, Download, Eraser, Film,
  FlipHorizontal2, Hand, Image as ImageIcon, LayoutGrid, Maximize2, Minimize2, PaintBucket, Pipette,
  Rainbow, Redo2, RotateCcw, Send, Share2, Sparkles, SprayCan, Undo2, UserRound, X, Zap, ZoomIn, ZoomOut,
} from 'lucide-react';
import { PICTURES, THEMES } from './catalog.js';
import ClubGateBanner from '../components/ClubGateBanner.jsx';
import ScratchFactsCard from './ScratchFactsCard.jsx';
import TimeLapseModal from './TimeLapseModal.jsx';
import ArtistGalleryModal from './ArtistGalleryModal.jsx';
import PhotoSheetModal from './PhotoSheetModal.jsx';
import { tId } from './idPhotoWords.js';
import { canvasBlob } from './photoSheet.js';
import { pickRandomChallenge, recordArtistEvent } from './artistProgress.js';
import { isPictureFree } from '../services/clubAccess.js';
import { shareBlobFile } from '../services/nativeDownload.js';
import { takePhoto } from '../services/takePhoto.js';
import { readStudioLang, tStudio } from '../services/studioLocale.js';
import { buildServiceTelegramUrl, submitServiceTelegramAlert } from './paidPacks.js';
import { loadArtImage } from './pageRenderer.js';
import { pictureCard } from './painted.js';
import { loadImageFile, photoToColoringImage } from './photoToColoring.js';
import { buildRegionMask, fill, initPaint, paintedImage, replay, replayStrokeInRegion, stroke } from './paint.js';
import { softContext } from './softContext.js';
import './art-joy.css';

// Loaded only when somebody opens the visa and job photo tool.
const IdPhotoModal = lazy(() => import('./IdPhotoModal.jsx'));

const CONFETTI_COLORS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#f362aa', '#a855f7'];
const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${(i * 3.6 + 1.5).toFixed(1)}%`,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  drift: `${((i % 7) - 3) * 28}px`,
  dur: `${(1.8 + (i % 5) * 0.22).toFixed(2)}s`,
  delay: `${((i % 6) * 0.06).toFixed(2)}s`,
}));

const PALETTES = {
  Bright: {
    Red: '#ef4444', Orange: '#ff8938', Yellow: '#ffcf33', Lime: '#99d344',
    Green: '#1cab70', Aqua: '#20c9c4', Sky: '#60c7fa', Blue: '#3478ef',
    Violet: '#8656e8', Pink: '#f362aa', Peach: '#ffc3a0', Coral: '#ff666a',
    Brown: '#975331', Gray: '#8294ab', Black: '#202332', White: '#ffffff',
  },
  Pastel: {
    Rose: '#ffb6c8', Apricot: '#ffc899', Butter: '#ffed9c', Pear: '#d9ef99',
    Mint: '#9beac4', Ice: '#a4f1ee', Powder: '#bce5fe', Periwinkle: '#acbdff',
    Lilac: '#cbb4fa', Orchid: '#efb7f7', Blush: '#ffd9eb', Cream: '#fff3d7',
    Oat: '#e6d6bd', Mist: '#dce3f1', Sage: '#bbd2b9', Lavender: '#e5dfff',
  },
  Earth: {
    Sand: '#efce94', Ochre: '#d69b3c', Copper: '#bf672e', Clay: '#ba483a',
    Olive: '#929641', Moss: '#587743', Forest: '#1b5137', Lagoon: '#007f80',
    Porcelain: '#ffe5d2', Honey: '#e9a774', Caramel: '#c47b4c', Sienna: '#944427',
    Umber: '#733e30', Cocoa: '#48251e', Stone: '#92867b', Slate: '#485967',
  },
  Jewel: {
    Ruby: '#bd003b', Tangerine: '#f65900', Amber: '#ffb400', Chartreuse: '#b5ef00',
    Emerald: '#00a15d', Jade: '#00664f', Turquoise: '#00dfdb', Azure: '#008dee',
    Sapphire: '#0049c2', Midnight: '#172657', Indigo: '#4030ae', Amethyst: '#7233bf',
    Grape: '#552165', Magenta: '#c0009c', Fuchsia: '#ff0087', Plum: '#84174b',
  },
  Cyber: {
    'Laser Cyan': '#00f0ff', 'Plasma Pink': '#ff2a9d', 'Hyper Lime': '#7cff00', 'Volt Yellow': '#ffe600',
    'Holo Violet': '#9d4edd', 'Ultra Blue': '#2962ff', 'Neon Coral': '#ff4d4d', 'Matrix Mint': '#00f59b',
    'Solar Flare': '#ff7b00', 'Quantum Indigo': '#5b2eff', Starlight: '#d8e6ff', 'Chrome Silver': '#a9b7c9',
    'Pulse Magenta': '#e100ff', 'Ion Teal': '#00b8d4', 'Warp Purple': '#6a00f4', 'Deep Space': '#0d1536',
  },
};
const colors = Object.values(PALETTES).flatMap(Object.entries);
const ZOOM_STEPS = [1, 1.75, 2.5, 3.5, 4];

const BRUSH_MODES = [
  { id: 'solid', text: 'Solid', label: 'Classic brush', icon: Brush },
  { id: 'neon', text: 'Neon', label: 'Neon glow brush', icon: Zap },
  { id: 'rainbow', text: 'Rainbow', label: 'Rainbow brush', icon: Rainbow },
  { id: 'sparkle', text: 'Sparkle', label: 'Sparkle brush', icon: Sparkles },
  { id: 'spray', text: 'Spray', label: 'Airbrush spray', icon: SprayCan },
];

const GALLERY_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'future', label: 'Future' },
  { id: 'toys', label: 'Toys' },
  { id: 'stories', label: 'Stories' },
  { id: 'places', label: 'Places' },
];

function ink(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(value => parseInt(value, 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 145 ? '#151923' : '#fff';
}

function Tool({ label, icon: Icon, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      <Icon size={21} aria-hidden="true" />
    </button>
  );
}

export default function PaintStudio({ artId, onSelect, actions, onChange, download, saved, story, language, isClub = false, customPhoto = null, onCustomPhoto = null, onClearCustomPhoto = null }) {
  const uiLang = readStudioLang(language === 'my' ? 'my' : 'en');
  const tr = (k, v) => tStudio(uiLang, k, v);
  const canvas = useRef(null);
  const sheet = useRef(null);
  const layer = useRef(null);
  const active = useRef(null);
  const pointers = useRef(new Map());
  const strip = useRef(null);
  const gallery = useRef(null);
  const photoInputRef = useRef(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [tool, setTool] = useState('Fill');
  const [brushMode, setBrushMode] = useState('solid');
  const [mirror, setMirror] = useState(false);
  const [stayInside, setStayInside] = useState(true);
  const [palette, setPalette] = useState('Bright');
  const [color, setColor] = useState(PALETTES.Bright.Sky);
  const [picking, setPicking] = useState(false);
  const [panning, setPanning] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [expanded, setExpanded] = useState(false);
  const [galleryFilter, setGalleryFilter] = useState('all');
  const [size, setSize] = useState(34);
  const [redo, setRedo] = useState([]);
  const [loaded, setLoaded] = useState(null);
  const [error, setError] = useState('');
  const [vipPrompt, setVipPrompt] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [replayOpen, setReplayOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [duplicateOf, setDuplicateOf] = useState(null);
  const [idOpen, setIdOpen] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
  const [toast, setToast] = useState('');

  function choosePicture(pic) {
    if (!pic) return;
    if (!isClub && !isPictureFree(pic.artId)) {
      setVipPrompt(pic.en);
      if (gallery.current?.open) gallery.current.close();
      return;
    }
    setVipPrompt('');
    onSelect(pic);
  }
  const isCustomPhoto = artId === 'custom-photo' && Boolean(customPhoto?.img);
  const sequence = story?.some((pic) => pic.artId === artId) ? story : PICTURES;
  const index = sequence.findIndex((item) => item.artId === artId);
  const item = isCustomPhoto
    ? { artId: 'custom-photo', en: customPhoto.name || tr('photo_trace'), my: tr('photo_trace') }
    : (sequence[index] || PICTURES[0]);
  const ready = isCustomPhoto ? (loaded?.id === 'custom-photo' && loaded.img === customPhoto.img) : (loaded?.id === artId && !!loaded.img);
  const cyberActive = brushMode !== 'solid' || mirror;

  async function handlePhotoFile(file) {
    if (!file || !onCustomPhoto) return;
    setPhotoBusy(true);
    setError('');
    try {
      const sourceImg = await loadImageFile(file);
      const style = 'lines';
      const detail = 52;
      const outlineImg = await photoToColoringImage(sourceImg, { style, detail });
      const cleanName = String(file.name || 'My Photo').replace(/\.[^.]+$/, '').slice(0, 28) || 'My Photo';
      onCustomPhoto({ sourceImg, img: outlineImg, style, detail, name: cleanName });
      setStayInside(true);
    } catch (err) {
      setError(err?.message || 'Could not load that photo.');
    } finally {
      setPhotoBusy(false);
    }
  }

  async function updatePhotoSettings(nextStyle, nextDetail) {
    if (!customPhoto?.sourceImg || !onCustomPhoto) return;
    setPhotoBusy(true);
    try {
      const outlineImg = await photoToColoringImage(customPhoto.sourceImg, { style: nextStyle, detail: nextDetail });
      onCustomPhoto({ ...customPhoto, style: nextStyle, detail: nextDetail, img: outlineImg });
      setStayInside(nextStyle !== 'ghost');
    } catch (err) {
      setError(err?.message || 'Could not update outline.');
    } finally {
      setPhotoBusy(false);
    }
  }

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return PICTURES;
    if (galleryFilter === 'future') return THEMES.find((t) => t.id === 'future-worlds')?.pages || [];
    if (galleryFilter === 'toys') return THEMES.find((t) => t.id === 'toys-cartoons')?.pages || [];
    if (galleryFilter === 'places') return THEMES.find((t) => t.id === 'places-buildings')?.pages || [];
    const seen = new Set();
    return THEMES
      .filter((t) => t.id.startsWith('story-'))
      .flatMap((t) => t.pages)
      .filter((pic) => !seen.has(pic.artId) && seen.add(pic.artId));
  }, [galleryFilter]);

  useEffect(() => {
    let cancelled = false;
    setRedo([]);
    setError('');
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPanning(false);
    pointers.current.clear();
    active.current = null;
    layer.current = null;
    const row = strip.current;
    const selected = row.querySelector('[aria-pressed=true]');
    if (selected) row.scrollLeft = selected.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2;
    if (artId === 'custom-photo' && customPhoto?.img) {
      const surface = initPaint(canvas.current, customPhoto.img);
      replay(surface, actions);
      layer.current = surface;
      setLoaded({ id: 'custom-photo', img: customPhoto.img });
      return () => { cancelled = true; };
    }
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
  }, [artId, customPhoto?.img]);

  useEffect(() => {
    if (!expanded) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  function clampPan(x, y, nextZoom) {
    const w = sheet.current?.clientWidth || 360;
    const h = sheet.current?.clientHeight || 360;
    const maxX = ((nextZoom - 1) * w) / 2;
    const maxY = ((nextZoom - 1) * h) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }

  function applyZoom(nextZoom, nextPan = pan) {
    const clamped = Math.max(1, Math.min(4, nextZoom));
    setZoom(clamped);
    if (clamped <= 1.01) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setPanning(false);
    } else {
      setPan(clampPan(nextPan.x, nextPan.y, clamped));
    }
  }

  function zoomIn() {
    const next = ZOOM_STEPS.find((step) => step > zoom + 0.05) || 4;
    applyZoom(next);
  }

  function zoomOut() {
    const next = [...ZOOM_STEPS].reverse().find((step) => step < zoom - 0.05) || 1;
    applyZoom(next);
  }

  function resetView() {
    applyZoom(1, { x: 0, y: 0 });
  }

  function point(event) {
    const { width, height } = canvas.current;
    const box = canvas.current.getBoundingClientRect();
    return [
      Math.max(0, Math.min(width - 1, Math.floor((event.clientX - box.left) * width / box.width))),
      Math.max(0, Math.min(height - 1, Math.floor((event.clientY - box.top) * height / box.height))),
    ];
  }

  function commit(action) {
    tallyOnce('color.start', artId);
    setRedo([]);
    onChange([...actions, action]);
  }

  function begin(event) {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      if (active.current?.kind === 'stroke' && layer.current) {
        replay(layer.current, actions);
      }
      const [p1, p2] = Array.from(pointers.current.values());
      active.current = {
        kind: 'pinch',
        d0: Math.max(12, Math.hypot(p1.x - p2.x, p1.y - p2.y)),
        mx0: (p1.x + p2.x) / 2,
        my0: (p1.y + p2.y) / 2,
        zoom0: zoom,
        pan0: pan,
      };
      return;
    }
    if (pointers.current.size > 2) return;
    if (!ready || !layer.current || active.current || !event.isPrimary || event.button !== 0) return;
    if (panning && zoom > 1) {
      try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* Non-fatal on synthetic/canceled pointers. */ }
      active.current = { kind: 'pan', id: event.pointerId, x0: event.clientX, y0: event.clientY, pan0: pan };
      return;
    }
    const [x, y] = point(event);
    const { ctx, outline } = layer.current;
    if (picking) {
      const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
      const luminosity = outline[(y * ctx.canvas.width + x) * 4] / 255;
      const sample = '#' + [r, g, b].map(c => Math.round(c * luminosity).toString(16).padStart(2, '0')).join('');
      choose(sample);
      const match = Object.keys(PALETTES).find(key => Object.values(PALETTES[key]).includes(sample));
      if (match) setPalette(match);
      return;
    }
    if (tool === 'Fill') {
      const action = { color, x, y };
      if (fill(ctx, outline, action)) commit(action);
      return;
    }
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* Non-fatal on synthetic/canceled pointers. */ }
    const mode = tool === 'Eraser' ? 'solid' : brushMode;
    const useInside = stayInside && !mirror && tool === 'Brush';
    const action = {
      points: [x, y],
      size,
      color: tool === 'Eraser' ? '#ffffff' : color,
      ...(mode !== 'solid' ? { mode } : {}),
      ...(mirror ? { mirror: true } : {}),
      ...(useInside ? { inside: true } : {}),
    };
    if (useInside) {
      const maskCanvas = buildRegionMask(outline, ctx.canvas.width, ctx.canvas.height, x, y);
      const baseCanvas = document.createElement('canvas');
      baseCanvas.width = ctx.canvas.width;
      baseCanvas.height = ctx.canvas.height;
      softContext(baseCanvas).drawImage(ctx.canvas, 0, 0);
      const scratchCanvas = document.createElement('canvas');
      scratchCanvas.width = ctx.canvas.width;
      scratchCanvas.height = ctx.canvas.height;
      active.current = { kind: 'stroke', id: event.pointerId, action, maskCanvas, baseCanvas, scratchCanvas };
      replayStrokeInRegion(ctx, outline, action, maskCanvas, baseCanvas, scratchCanvas, 0);
      return;
    }
    active.current = { kind: 'stroke', id: event.pointerId, action };
    stroke(ctx, action);
  }

  function move(event) {
    if (pointers.current.has(event.pointerId)) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (active.current?.kind === 'pinch' && pointers.current.size >= 2) {
      const [p1, p2] = Array.from(pointers.current.values());
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const nextZoom = Math.min(4, Math.max(1, active.current.zoom0 * (d / active.current.d0)));
      const nextPan = clampPan(
        active.current.pan0.x + (mx - active.current.mx0),
        active.current.pan0.y + (my - active.current.my0),
        nextZoom,
      );
      setZoom(nextZoom);
      setPan(nextZoom <= 1.01 ? { x: 0, y: 0 } : nextPan);
      return;
    }
    if (active.current?.kind === 'pan' && active.current.id === event.pointerId) {
      setPan(clampPan(
        active.current.pan0.x + (event.clientX - active.current.x0),
        active.current.pan0.y + (event.clientY - active.current.y0),
        zoom,
      ));
      return;
    }
    if (active.current?.kind !== 'stroke' || active.current.id !== event.pointerId) return;
    const { action, maskCanvas, baseCanvas, scratchCanvas } = active.current;
    const [x, y] = point(event);
    if (action.points.at(-2) === x && action.points.at(-1) === y) return;
    action.points.push(x, y);
    if (action.inside) {
      replayStrokeInRegion(layer.current.ctx, layer.current.outline, action, maskCanvas, baseCanvas, scratchCanvas, action.points.length - 4);
    } else {
      stroke(layer.current.ctx, action, action.points.length - 4);
    }
  }

  function finish(event) {
    pointers.current.delete(event.pointerId);
    if (active.current?.kind === 'pinch') {
      if (pointers.current.size < 2) active.current = null;
      return;
    }
    if (active.current?.kind === 'pan' && active.current.id === event.pointerId) {
      active.current = null;
      return;
    }
    if (active.current?.kind !== 'stroke' || active.current.id !== event.pointerId) return;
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
    setPicking(false);
    setPanning(false);
    setColor(value);
    if (tool === 'Eraser') setTool('Brush');
  }

  function chooseBrushEffect(modeId) {
    setPicking(false);
    setPanning(false);
    setBrushMode(modeId);
    setTool('Brush');
  }

  function triggerCelebration(msg) {
    setConfettiKey((k) => k + 1);
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? '' : cur));
    }, 2600);
  }

  function spinChallenge() {
    const next = pickRandomChallenge(challenge?.id || '');
    setChallenge(next);
    setColor(next.colors[0]);
    if (tool === 'Eraser') setTool('Brush');
    recordArtistEvent('challenge');
    triggerCelebration(language === 'my' ? `🎲 ${next.my} (၃ ရောင် စိန်ခေါ်မှု!)` : `🎲 ${next.name} — 3-Color Challenge!`);
  }

  function renderPngBlob(cb) {
    if (!loaded?.img) return;
    const result = paintedImage(loaded.img, actions);
    const out = document.createElement('canvas');
    out.width = result.naturalWidth || result.width;
    out.height = result.naturalHeight || result.height;
    softContext(out).drawImage(result, 0, 0);
    let blob;
    try {
      blob = canvasBlob(out, 'image/png');
    } catch {
      setError('PNG export failed. Please try again.');
      return;
    }
    cb(blob);
  }

  function savePng() {
    renderPngBlob((blob) => {
      download(blob, artId + '.png');
      const next = recordArtistEvent('save');
      setJustSaved(true);
      triggerCelebration(
        language === 'my'
          ? `🎉 ပုံသိမ်းပြီး! (${next.savedCount} ခု)`
          : `🎉 Masterpiece saved! (${next.savedCount} total)`,
      );
      window.setTimeout(() => setJustSaved(false), 2200);
    });
  }

  function sharePng() {
    renderPngBlob(async (blob) => {
      const filename = artId + '.png';
      const title = language === 'my' ? `${item.my} · Trendy Studio` : `${item.en} · Painted on Trendy Studio`;
      const res = await shareBlobFile(blob, filename, title);
      if (res?.ok) {
        tally('color.save');
        recordArtistEvent('save');
        triggerCelebration(language === 'my' ? '🚀 မျှဝေရန် အဆင်သင့်ပါ!' : '🚀 Shared your masterpiece!');
      } else if (!res?.cancelled) {
        download(blob, filename);
        triggerCelebration(language === 'my' ? '📥 PNG သိမ်းပြီး — Social မှာတင်နိုင်ပါပြီ!' : '📥 Saved PNG — ready to share!');
      }
    });
  }

  const zoomLabel = `${Number(zoom.toFixed(2))}×`;

  const accessibleIndices = useMemo(() => (
    sequence
      .map((pic, i) => (isClub || isPictureFree(pic.artId) ? i : -1))
      .filter((i) => i >= 0)
  ), [sequence, isClub]);
  const accessiblePos = accessibleIndices.indexOf(index);
  function stepPicture(dir) {
    if (!accessibleIndices.length) return;
    const nextPos = accessiblePos >= 0
      ? (accessiblePos + dir + accessibleIndices.length) % accessibleIndices.length
      : 0;
    choosePicture(sequence[accessibleIndices[nextPos]]);
  }

  return (
    <section className={`paint ${expanded ? 'is-expanded' : ''}`} aria-label="Live coloring">
      <div className="paint-heading">
        <Tool label="Previous picture" icon={ChevronLeft} disabled={accessibleIndices.length <= 1} onClick={() => stepPicture(-1)} />
        <div>
          <strong>{item.en}</strong>
          <small>
            {isClub
              ? `${index + 1} / ${sequence.length}`
              : `${Math.max(1, accessiblePos + 1)} / ${accessibleIndices.length} free (${sequence.length} total)`}
            {' · '}{item.my}
          </small>
          {item.story && <span className="paint-story">{language === 'both'
            ? item.story.my + ' ' + item.story.en : item.story[language]}</span>}
        </div>
        <Tool label="Next picture" icon={ChevronRight} disabled={accessibleIndices.length <= 1} onClick={() => stepPicture(1)} />
      </div>
      <div className="paint-sheet-slot">
        <div
          className={`paint-sheet ${cyberActive ? 'is-cyber' : ''} ${zoom > 1 ? 'is-zoomed' : ''} ${panning ? 'is-panning' : ''}`}
          ref={sheet}
          onWheel={(event) => {
            if (!event.ctrlKey && !event.metaKey) return;
            event.preventDefault();
            applyZoom(zoom * (event.deltaY < 0 ? 1.15 : 0.87));
          }}
        >
          <div
            className="paint-stage"
            style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})` }}
          >
            <canvas ref={canvas} aria-label={item.en} onPointerDown={begin} onPointerMove={move}
              onPointerUp={finish} onLostPointerCapture={finish} onPointerCancel={finish}
              onContextMenu={(event) => event.preventDefault()} />
            {ready ? <img src={loaded.img.src} alt="" draggable="false" />
              : <div className="cs-loading">{error || 'Loading picture…'}</div>}
            {mirror && <span className="paint-mirror-axis" aria-hidden="true" />}
          </div>
        </div>
      </div>
      <div className="paint-viewbar" role="group" aria-label="Picture zoom and view">
        <div className="paint-view-group">
          <Tool label="Zoom out" icon={ZoomOut} disabled={zoom <= 1} onClick={zoomOut} />
          <button type="button" className="paint-zoom-readout" aria-label="Reset zoom" disabled={zoom <= 1} onClick={resetView}>
            {zoomLabel}
          </button>
          <Tool label="Zoom in" icon={ZoomIn} disabled={zoom >= 4} onClick={zoomIn} />
          <button type="button" aria-label="Move picture" disabled={zoom <= 1} aria-pressed={panning}
            onClick={() => setPanning((p) => !p)}>
            <Hand size={16} aria-hidden="true" />
            <span>{language === 'my' ? 'ရွှေ့' : 'Move'}</span>
          </button>
        </div>
        <div className="paint-view-group">
          {expanded && (
            <a
              className="paint-exit-home"
              href={(import.meta.env.VITE_MOBILE_APP === '1' ? './index.html' : './') + '?lang=' + readStudioLang(language)}
              aria-label="Back to Home"
            >
              ← {tStudio(readStudioLang(language), 'home')}
            </a>
          )}
          <button
            type="button"
            className={`paint-save-btn ${justSaved ? 'is-saved' : ''}`}
            aria-label="Save painting"
            disabled={!ready}
            onClick={savePng}
            data-testid="paint-save-top-btn"
          >
            {justSaved ? <Check size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
            <span>{justSaved ? tStudio(readStudioLang(language), 'saved') : tStudio(readStudioLang(language), 'save')}</span>
          </button>
          <button
            type="button"
            className="paint-save-btn"
            aria-label="Share painting"
            disabled={!ready}
            onClick={sharePng}
            data-testid="paint-share-top-btn"
          >
            <Share2 size={16} aria-hidden="true" />
            <span>{tStudio(readStudioLang(language), 'share')}</span>
          </button>
          <button type="button" className="paint-expand-btn"
            aria-label={expanded ? 'Exit expanded view' : 'Expand picture'}
            aria-pressed={expanded}
            onClick={() => setExpanded((e) => !e)}>
            {expanded ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
            <span>{language === 'my' ? (expanded ? 'ပြီးပြီ' : 'ချဲ့မယ်') : (expanded ? 'Done' : 'Expand')}</span>
          </button>
        </div>
      </div>
      <div className="paint-tools">
        <div className="paint-toolbar" role="group" aria-label="Painting tools">
          {Object.entries({ Fill: PaintBucket, Brush, Eraser }).map(([label, icon]) => (
            <Tool key={label} label={label} icon={icon} aria-pressed={!picking && !panning && tool === label}
              onClick={() => { setPicking(false); setPanning(false); setTool(label); }} />
          ))}
          <Tool label="Pick color from drawing" icon={Pipette} aria-pressed={picking}
            onClick={() => { setPanning(false); setPicking(!picking); }} />
          <Tool label="Undo" icon={Undo2} disabled={!ready || !actions.length}
            onClick={() => restore(actions.slice(0, -1), [...redo, actions.at(-1)])} />
          <Tool label="Redo" icon={Redo2} disabled={!ready || !redo.length}
            onClick={() => restore([...actions, redo.at(-1)], redo.slice(0, -1))} />
          <Tool label="Clear picture" icon={RotateCcw} disabled={!ready || !actions.length} onClick={() => {
            if (window.confirm('Clear all colors from this picture?')) restore([], [...actions].reverse());
          }} />
        </div>
        <div className="paint-fx" role="group" aria-label="Brush effects">
          {BRUSH_MODES.map(({ id, text, label, icon: Icon }) => (
            <button key={id} type="button" title={label} aria-label={label}
              aria-pressed={!picking && !panning && tool === 'Brush' && brushMode === id}
              onClick={() => chooseBrushEffect(id)}>
              <Icon size={16} aria-hidden="true" />
              <span>{text}</span>
            </button>
          ))}
          <button type="button" title="Mirror symmetry" aria-label="Mirror symmetry"
            aria-pressed={mirror} onClick={() => setMirror((m) => !m)}>
            <FlipHorizontal2 size={16} aria-hidden="true" />
            <span>Mirror</span>
          </button>
          <button
            type="button"
            title="Keep brush strokes inside the starting shape"
            aria-label="Stay inside lines"
            aria-pressed={stayInside}
            onClick={() => setStayInside((v) => !v)}
            data-testid="paint-stay-inside"
          >
            <span>{stayInside ? '🔒 Inside Lines' : '🔓 Free Brush'}</span>
          </button>
        </div>
        <div className="joy-quick-row" role="group" aria-label="Creative extras">
          {onCustomPhoto && (
            <>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handlePhotoFile(file);
                }}
              />
              <button
                type="button"
                className={`joy-pill-btn ${isCustomPhoto ? 'is-active' : ''}`}
                disabled={photoBusy}
                onClick={() => photoInputRef.current?.click()}
                data-testid="paint-my-photo-btn"
              >
                <ImageIcon size={16} aria-hidden="true" />
                <span>{photoBusy ? '…' : tr('photo_trace')}</span>
              </button>
              <button
                type="button"
                className="joy-pill-btn"
                disabled={photoBusy}
                onClick={() => takePhoto((file) => void handlePhotoFile(file))}
                data-testid="paint-take-photo-btn"
              >
                <Camera size={16} aria-hidden="true" />
                <span>{tr('cam_take')}</span>
              </button>
            </>
          )}
          <button
            type="button"
            className="joy-pill-btn"
            disabled={!ready}
            onClick={() => setDuplicateOf(actions.length ? paintedImage(loaded.img, actions) : (isCustomPhoto && customPhoto.sourceImg) || loaded.img)}
            data-testid="paint-duplicate-btn"
          >
            <Copy size={16} aria-hidden="true" />
            <span>{tr('dup')}</span>
          </button>
          <button type="button" className="joy-pill-btn" onClick={() => setIdOpen(true)} data-testid="paint-id-btn"><UserRound size={16} aria-hidden="true" /><span>{tId(uiLang, 'button')}</span></button>
          <button
            type="button"
            className={`joy-pill-btn ${challenge ? 'is-active' : ''}`}
            onClick={spinChallenge}
          >
            <Dices size={16} aria-hidden="true" />
            <span>{tStudio(readStudioLang(language), 'spin_3')}</span>
          </button>
          <button
            type="button"
            className="joy-pill-btn"
            disabled={!ready || !actions.length}
            onClick={() => setReplayOpen(true)}
          >
            <Film size={16} aria-hidden="true" />
            <span>{tStudio(readStudioLang(language), 'timelapse')}</span>
          </button>
          <button
            type="button"
            className="joy-pill-btn"
            onClick={() => setGalleryOpen(true)}
          >
            <Award size={16} aria-hidden="true" />
            <span>{tStudio(readStudioLang(language), 'my_badges')}</span>
          </button>
        </div>
        {isCustomPhoto && customPhoto.style !== 'page' && (
          <div className="joy-photo-bar" role="region" aria-label="Custom photo outline controls">
            <div className="joy-photo-head">
              <div className="joy-photo-title">
                <strong>{customPhoto.name || tr('photo_trace')}</strong>
                <small>{tr('photo_privacy')}</small>
              </div>
              <div className="joy-photo-head-actions">
                <button type="button" className="joy-photo-action" disabled={photoBusy} onClick={() => photoInputRef.current?.click()}>
                  {tr('photo_change')}
                </button>
                {onClearCustomPhoto && (
                  <button type="button" className="joy-photo-action is-icon" aria-label="Close photo" onClick={onClearCustomPhoto}>
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
            <div className="joy-photo-modes" role="group" aria-label="Outline style">
              {[
                { id: 'lines', label: tr('photo_lines') },
                { id: 'sketch', label: tr('photo_sketch') },
                { id: 'ghost', label: tr('photo_ghost') },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={customPhoto.style === opt.id}
                  className={`joy-photo-pill ${customPhoto.style === opt.id ? 'is-active' : ''}`}
                  disabled={photoBusy}
                  onClick={() => void updatePhotoSettings(opt.id, customPhoto.detail)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {customPhoto.style !== 'ghost' && (
              <label className="joy-photo-slider">
                <span>{tr('photo_detail')}</span>
                <input
                  type="range"
                  min="15"
                  max="85"
                  value={customPhoto.detail}
                  disabled={photoBusy}
                  onChange={(e) => void updatePhotoSettings(customPhoto.style, Number(e.target.value))}
                />
                <output>{customPhoto.detail}</output>
              </label>
            )}
          </div>
        )}
        {challenge && (
          <div className="joy-challenge-bar" role="region" aria-label="3-Color Challenge palette">
            <div className="joy-challenge-meta">
              <strong>🎲 {language === 'my' ? challenge.my : challenge.name}</strong>
              <small>{language === 'my' ? 'ဒီ ၃ ရောင်တည်းနဲ့ ပြီးအောင် ခြယ်ကြည့်မယ်!' : 'Try finishing this picture with only these 3 colors!'}</small>
            </div>
            <div className="joy-challenge-swatches">
              {challenge.colors.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={`joy-challenge-swatch ${color === hex ? 'is-selected' : ''}`}
                  style={{ background: hex, color: ink(hex) }}
                  onClick={() => choose(hex)}
                  aria-label={`Use challenge color ${hex}`}
                >
                  {color === hex && <Check size={14} strokeWidth={3} />}
                </button>
              ))}
            </div>
            <div className="joy-challenge-actions">
              <button type="button" className="joy-mini-btn" onClick={spinChallenge}>
                {language === 'my' ? 'ပြန်လှည့်' : 'Spin'}
              </button>
              <button type="button" className="joy-mini-btn" onClick={() => setChallenge(null)}>
                {language === 'my' ? 'ပိတ်' : 'Clear'}
              </button>
            </div>
          </div>
        )}
        <div className="paint-palettes" role="group" aria-label="Color palettes">
          {Object.entries(PALETTES).map(([name, shades]) => (
            <button key={name} type="button" aria-pressed={palette === name} onClick={() => setPalette(name)}>
              <span aria-hidden="true">{Object.values(shades).slice(0, 10).filter((_, i) => i % 2 === 0)
                .map(hex => <i key={hex} style={{ background: hex }} />)}</span>
              {name}
            </button>
          ))}
        </div>
        <div className="paint-swatches" role="group" aria-label="Colors">
          {Object.entries(PALETTES[palette]).map(([label, hex]) => (
            <button key={label} type="button" title={label} aria-label={label} aria-pressed={color === hex}
              style={{ background: hex, color: ink(hex) }} onClick={() => choose(hex)}>
              {color === hex && <Check size={17} strokeWidth={3} />}
            </button>
          ))}
        </div>
        <div className="paint-settings">
          <label className="paint-custom" title="Custom color">
            <i style={{ background: color }} />
            <span>{colors.find(([, hex]) => hex === color)?.[0] || color.toUpperCase()}</span>
            <input type="color" aria-label="Custom color" value={color} onChange={(e) => choose(e.target.value)} />
          </label>
          {picking ? <span role="status">Pick from picture</span> : tool !== 'Fill' && <label className="paint-size">
            {tool} size
            <input type="range" min="3" max="130" value={size} onChange={(e) => setSize(Number(e.target.value))} />
            <output>{size}</output>
          </label>}
        </div>
        <div className="joy-quick-row">
          <button type="button" className="cs-btn cs-btn-primary" style={{ flex: '1 1 160px' }} disabled={!ready} onClick={savePng}>
            {justSaved ? <Check size={18} /> : <Download size={18} />}{' '}
            {justSaved
              ? (language === 'my' ? 'ပုံသိမ်းပြီး!' : 'Saved PNG!')
              : (language === 'my' ? 'PNG သိမ်းမယ်' : 'Save PNG')}
          </button>
          <button type="button" className="joy-pill-btn is-active" style={{ flex: '1 1 150px', minHeight: 46 }} disabled={!ready} onClick={sharePng} data-testid="paint-share-btn">
            <Share2 size={18} />
            <span>{tStudio(readStudioLang(language), 'share_social')}</span>
          </button>
        </div>
        <ScratchFactsCard artId={artId} title={item.en} language={language} />
        {vipPrompt && !isClub && (
          <ClubGateBanner
            featureLabel={`${vipPrompt} (50+ VIP Scenes)`}
            lang={language === 'my' ? 'my' : 'en'}
            plansHref={import.meta.env.VITE_MOBILE_APP === '1' ? './index.html#vip-unlock' : './#vip-unlock'}
            onClose={() => setVipPrompt('')}
          />
        )}
        {import.meta.env.VITE_MOBILE_APP !== '1' && (
          <a
            className="cs-btn cs-btn-telegram"
            href={buildServiceTelegramUrl({
              serviceType: 'painting',
              itemId: artId,
              itemTitle: item.en,
              itemDetail: 'Paint Live Scene',
              lang: language === 'my' ? 'my' : 'en',
            })}
            target="_blank"
            rel="noreferrer"
            onClick={() => submitServiceTelegramAlert({
              serviceType: 'painting',
              itemId: artId,
              itemTitle: item.en,
              itemDetail: 'Paint Live Scene',
              lang: language === 'my' ? 'my' : 'en',
            })}
          >
            <Send size={16} />
            {language === 'my' ? 'Telegram မှ မေး/မှာမည် · Painting' : 'Ask / Order on Telegram (Painting)'}
          </a>
        )}
        {!saved && <small role="alert">Storage unavailable. Download before leaving this page.</small>}
        {error && ready && <small role="alert">{error}</small>}
      </div>
      <div className="paint-browser">
        <Tool label="Browse pictures" icon={LayoutGrid} onClick={() => gallery.current.showModal()} />
      <div className="paint-strip" ref={strip} aria-label="Choose a picture">
        {sequence.map((pic) => (
          <button type="button" key={pic.artId} title={pic.en} aria-pressed={artId === pic.artId} onClick={() => choosePicture(pic)}>
            <img src={pictureCard(pic.artId)} alt={pic.en} loading="lazy" fetchPriority="low" />
            {!isClub && !isPictureFree(pic.artId) && <span className="paint-vip-pill">VIP</span>}
          </button>
        ))}
      </div>
      </div>
      <dialog className="paint-gallery" ref={gallery} aria-label="Picture library">
        <div className="gallery-top">
          <strong>{filteredGallery.length} pictures</strong>
          <Tool label="Close gallery" icon={X} onClick={() => gallery.current.close()} />
        </div>
        <div className="gallery-filters" role="group" aria-label="Gallery categories">
          {GALLERY_FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={galleryFilter === f.id}
              onClick={() => setGalleryFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="gallery-grid">
          {filteredGallery.map((pic) => (
            <button type="button" key={pic.artId} aria-pressed={pic.artId === artId}
              onClick={() => { choosePicture(pic); if (isClub || isPictureFree(pic.artId)) gallery.current.close(); }}>
              <img src={pictureCard(pic.artId)} alt="" loading="lazy" />
              {!isClub && !isPictureFree(pic.artId) && <span className="paint-vip-pill">VIP</span>}
              {pic.en}
            </button>
          ))}
        </div>
      </dialog>
      <TimeLapseModal
        open={replayOpen}
        img={loaded?.img}
        actions={actions}
        title={item.en}
        artId={artId}
        language={language}
        onClose={() => setReplayOpen(false)}
        onSaveBlob={(blob, filename) => {
          download(blob, filename);
          recordArtistEvent('save');
          triggerCelebration(language === 'my' ? '🎬 ဗီဒီယို သိမ်းပြီးပါပြီ!' : '🎬 Time-lapse video saved!');
        }}
      />
      <ArtistGalleryModal
        open={galleryOpen}
        language={language}
        onClose={() => setGalleryOpen(false)}
        onSelectPicture={(pic) => choosePicture(pic)}
      />
      {idOpen && <Suspense fallback={null}><IdPhotoModal lang={uiLang} onClose={() => setIdOpen(false)} /></Suspense>}
      {duplicateOf && (
        <PhotoSheetModal
          picture={duplicateOf}
          lang={uiLang}
          onClose={() => setDuplicateOf(null)}
          onPaint={onCustomPhoto ? (page, name) => {
            setDuplicateOf(null);
            onCustomPhoto({ sourceImg: page, img: page, style: 'page', detail: 52, name });
          } : null}
        />
      )}
      {confettiKey > 0 && toast && (
        <div key={confettiKey} className="joy-confetti" aria-hidden="true">
          {CONFETTI_PIECES.map((p) => (
            <span
              key={p.id}
              className="joy-confetti-piece"
              style={{
                left: p.left,
                background: p.color,
                '--drift': p.drift,
                '--dur': p.dur,
                '--delay': p.delay,
              }}
            />
          ))}
        </div>
      )}
      {toast && (
        <div className="joy-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </section>
  );
}
