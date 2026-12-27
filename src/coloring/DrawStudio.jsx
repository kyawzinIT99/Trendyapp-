import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import BuyPanel from '../shop/BuyPanel.jsx';
import { TEST_CHECKOUT } from '../shop/checkout.js';
import { adoptBoard, BRUSH_TOOLS, isLineStroke, paintPoint, readDrawing, replayDrawing, saveDrawing } from './drawing.js';
import {
  BLEND_MODES,
  CANVAS_PRESETS,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_PHOTO_TRANSFORM,
  FILTER_PRESETS,
  FONT_OPTIONS,
  SHAPE_TOOLS,
  applyAdjustmentsToImageData,
  blurPixels,
  buildCssFilter,
  clampTransform,
  computeAutoEnhance,
  drawBackground,
  drawVignette,
  fitImageRect,
  getBlendInfo,
  getCanvasSize,
  getCssBottomFadeMask,
  hitTestPhotoLayer,
  hitTestTextLayer,
  isDefaultAdjustments,
  renderDesignObjects,
  renderPhotoLayer,
  rgbToHex,
} from './photoEditor.js';
import {
  DEFAULT_PRO_COLOR,
  HSL_BANDS,
  MASK_OPTIONS,
  applyCmykSoftProof,
  applyCutoutBrushSpot,
  applyHealingSpot,
  applyHslMixer,
  applyLevelsAndCurves,
  encodePsdBuffer,
  getCssClipPath,
  hasActiveHsl,
  magicWandErasePixels,
  removeBackgroundPixels,
  renderCmykSeparationCanvas,
} from './proPhotoEngine.js';
import { runAiBackgroundRemoval } from './aiBgRemoval.js';
import { photoToColoringImage } from './photoToColoring.js';
import {
  ArrowLeft,
  Bandage,
  Check,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileCode2,
  FlipHorizontal2,
  FlipVertical2,
  Camera,
  Image as ImageIcon,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  Palette,
  Pencil,
  Pipette,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Scissors,
  Shapes,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Wand2,
} from 'lucide-react';
import { PICTURES } from './catalog.js';
import ScratchFactsCard from './ScratchFactsCard.jsx';
import TraceGuide from './TraceGuide.jsx';
import PhotoSheetModal from './PhotoSheetModal.jsx';
import { canvasBlob, trimWhite } from './photoSheet.js';
import MobileTabBar from '../components/MobileTabBar.jsx';
import { readStudioLang, tStudio } from '../services/studioLocale.js';
import { takePhoto } from '../services/takePhoto.js';
import { saveBlobFile, shareBlobFile } from '../services/nativeDownload.js';
import { tally, tallyOnce } from '../report.js';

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

const BG_SWATCHES = [
  { id: '#ffffff', label: 'White' },
  { id: '#fff8ee', label: 'Cream' },
  { id: '#0f1021', label: 'Night' },
  { id: '#f0fdf4', label: 'Mint' },
  { id: '#fef2f2', label: 'Blush' },
  { id: 'transparent', label: 'PNG Clear' },
];

const ADJUST_SLIDERS = [
  { key: 'brightness', en: 'Brightness', my: 'အလင်း', min: 20, max: 200, unit: '%' },
  { key: 'contrast', en: 'Contrast', my: 'ကွဲပြားမှု', min: 20, max: 220, unit: '%' },
  { key: 'saturate', en: 'Saturation', my: 'အရောင်စိုပြေ', min: 0, max: 250, unit: '%' },
  { key: 'warmth', en: 'Warmth', my: 'နွေး/အေး', min: -100, max: 100, unit: '' },
  { key: 'hue', en: 'Hue Shift', my: 'အရောင်ပြောင်း', min: -180, max: 180, unit: '°' },
  { key: 'blur', en: 'Blur', my: 'မှုန်ဝါး', min: 0, max: 12, step: 0.5, unit: 'px' },
  { key: 'grayscale', en: 'B&W', my: 'အဖြူအမည်း', min: 0, max: 100, unit: '%' },
  { key: 'sepia', en: 'Sepia', my: 'ရှေးဟောင်း', min: 0, max: 100, unit: '%' },
  { key: 'invert', en: 'Invert', my: 'အရောင်ပြောင်းပြန်', min: 0, max: 100, unit: '%' },
];

const DEFAULT_CANVAS_RATIO = '4x3';
const DRAFT = 'trendy-drawing-v1:';

function nextId(prefix = 'obj') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

async function identifyPhoto(file) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return 'photo:' + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function isDarkColor(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return false;
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return red * 0.3 + green * 0.59 + blue * 0.11 < 128;
}

function readSetting(name, valid, fallback) {
  try {
    const saved = localStorage.getItem(DRAFT + name);
    if (valid(saved)) return saved;
  } catch { /* Private browsing can block storage. */ }
  return fallback;
}

function readDraftMeta(draftKey) {
  try {
    const raw = localStorage.getItem(`${draftKey}:meta`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveDraftMeta(draftKey, meta) {
  try {
    // Never store raw photo objects / DOM Image nodes in localStorage.
    const cleanObjects = Array.isArray(meta.objects)
      ? meta.objects.filter((o) => o && o.type !== 'photo')
      : [];
    const safeMeta = { ...meta, objects: cleanObjects };
    const hasContent =
      cleanObjects.length > 0 ||
      safeMeta.bgColor !== '#ffffff' ||
      safeMeta.drawOpacity !== 1 ||
      safeMeta.drawBlend !== 'normal' ||
      safeMeta.drawVisible === false ||
      safeMeta.photoBlend !== 'normal' ||
      safeMeta.activePreset !== 'original' ||
      (safeMeta.photoMask && safeMeta.photoMask !== 'none') ||
      Boolean(safeMeta.photoAboveInk) ||
      (safeMeta.canvasRatio && safeMeta.canvasRatio !== DEFAULT_CANVAS_RATIO) ||
      Number(safeMeta.photoShadow || 0) > 0 ||
      Number(safeMeta.photoBottomFade || 0) > 0 ||
      Number(safeMeta.vignette || 0) > 0 ||
      (safeMeta.photoAdjust && !isDefaultAdjustments(safeMeta.photoAdjust)) ||
      Boolean(safeMeta.proColor?.cmykProof) ||
      Number(safeMeta.proColor?.blackPoint || 0) !== 0 ||
      Number(safeMeta.proColor?.midtone ?? 1) !== 1 ||
      Number(safeMeta.proColor?.whitePoint ?? 255) !== 255 ||
      Number(safeMeta.proColor?.curveShadows || 0) !== 0 ||
      Number(safeMeta.proColor?.curveHighlights || 0) !== 0 ||
      hasActiveHsl(safeMeta.proColor?.hsl);
    if (hasContent) {
      localStorage.setItem(`${draftKey}:meta`, JSON.stringify(safeMeta));
    } else {
      localStorage.removeItem(`${draftKey}:meta`);
    }
    return true;
  } catch {
    return false;
  }
}

export default function DrawStudio() {
  const params = new URLSearchParams(location.search);
  const lang = params.get('lang') === 'my' ? 'my' : 'en';
  const my = lang === 'my';

  const [mode, setMode] = useState(() => readSetting('mode', (id) => MODES.some((m) => m.id === id), 'scratch'));
  const [foilTheme, setFoilTheme] = useState(() => readSetting('foil', (id) => FOIL_THEMES.some((t) => t.id === id), 'rainbow'));
  const [bgColor, setBgColor] = useState('#ffffff');
  const [canvasRatio, setCanvasRatio] = useState(DEFAULT_CANVAS_RATIO);
  const { w: CANVAS_W, h: CANVAS_H } = useMemo(() => getCanvasSize(canvasRatio), [canvasRatio]);
  const [photoShadow, setPhotoShadow] = useState(0);
  const [photoBottomFade, setPhotoBottomFade] = useState(0);
  const [vignette, setVignette] = useState(0);

  // Active tool & inspector tab
  const [tool, setTool] = useState('brush'); // brush | erase | movePhoto | shape | text | eyedropper
  const [activeTab, setActiveTab] = useState('brush'); // brush | photo | adjust | design | layers

  // Brush state
  const [color, setColor] = useState('#1b1340');
  const [brush, setBrush] = useState('crayon');
  const [size, setSize] = useState(16);
  const [brushOpacity, setBrushOpacity] = useState(1);

  // Layer states
  const [drawVisible, setDrawVisible] = useState(true);
  const [drawOpacity, setDrawOpacity] = useState(1);
  const [drawBlend, setDrawBlend] = useState('normal');
  const [drawLocked, setDrawLocked] = useState(false);

  // Photo layer state (non-destructive edits!)
  const [traceArtId, setTraceArtId] = useState(() =>
    readSetting('trace', (id) => id === 'photo' || PICTURES.some((p) => p.artId === id), PICTURES[0].artId));
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [photoId, setPhotoId] = useState(() =>
    readSetting('photoId', (id) => /^photo:[a-f0-9]{64}$/.test(id), 'photo'));
  const [photoPending, setPhotoPending] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [guideImage, setGuideImage] = useState(null);
  const [edgeCache, setEdgeCache] = useState({ src: null, style: null, img: null });
  const [edgeBusy, setEdgeBusy] = useState(false);
  const [showOverlayPhoto, setShowOverlayPhoto] = useState(true);
  const [photoLocked, setPhotoLocked] = useState(false);
  const [photoAboveInk, setPhotoAboveInk] = useState(false);
  const [traceOpacity, setTraceOpacity] = useState(0.5);
  const [photoBlend, setPhotoBlend] = useState('normal');
  const [photoTransform, setPhotoTransform] = useState(() => ({ ...DEFAULT_PHOTO_TRANSFORM }));
  const [photoAdjust, setPhotoAdjust] = useState(() => ({ ...DEFAULT_ADJUSTMENTS }));
  const [activePreset, setActivePreset] = useState('original');
  const [photoMask, setPhotoMask] = useState('none');
  const [bgTolerance, setBgTolerance] = useState(38);
  const [bgSoftness, setBgSoftness] = useState(22);
  const [cutoutBrushSize, setCutoutBrushSize] = useState(34);
  const [cutoutCache, setCutoutCache] = useState({ src: null, img: null });
  const [cutoutBusy, setCutoutBusy] = useState(false);
  const [proColor, setProColor] = useState(() => ({
    ...DEFAULT_PRO_COLOR,
    hsl: Object.fromEntries(HSL_BANDS.map((b) => [b.id, { hue: 0, sat: 0 }])),
  }));
  const [activeHslBand, setActiveHslBand] = useState('red');
  const [proPreviewUrl, setProPreviewUrl] = useState('');
  const [duplicate, setDuplicate] = useState(null);

  // Design objects (editable shapes & text layers)
  const [objects, setObjects] = useState([]);
  const [selectedObjId, setSelectedObjId] = useState(null);
  const [shapeKind, setShapeKind] = useState('rect');
  const [shapeFillOn, setShapeFillOn] = useState(false);
  const [shapeFill, setShapeFill] = useState('#ffd166');
  const [shapeStrokeWidth, setShapeStrokeWidth] = useState(5);
  const [shapeOpacity, setShapeOpacity] = useState(1);
  const [draftShape, setDraftShape] = useState(null);

  // UI & history status
  const [unsaved, setUnsaved] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [cursorPt, setCursorPt] = useState(null);
  const [canRedo, setCanRedo] = useState(false);
  const [editingTextId, setEditingTextId] = useState(null);

  const canvasRef = useRef(null);
  const underlayRef = useRef(null);
  const overlayRef = useRef(null);
  const photoImgRef = useRef(null);
  const origPhotoImgRef = useRef(null);
  const activeStroke = useRef(null);
  const dragRef = useRef(null); // movePhoto | shape | moveText
  const lastTapRef = useRef({ id: null, at: 0 });
  const editInputRef = useRef(null);
  const drafts = useRef(new Map());
  const fileInputRef = useRef(null);
  const extraPhotoInputRef = useRef(null);
  const uploadId = useRef(0);
  const savedTimerRef = useRef(null);
  const noteTimerRef = useRef(null);
  const cutoutWorkRef = useRef(null);
  const cutoutDirtyRef = useRef(false);
  const cutoutBusyStrokeRef = useRef(false);

  const erasing = tool === 'erase';
  const tracingPhoto = traceArtId === 'photo';
  const hasPhoto = (mode === 'trace' || Boolean(uploadedUrl)) && showOverlayPhoto;
  const draftKey = DRAFT + (mode === 'trace' ? 'trace:' + (tracingPhoto ? photoId : traceArtId) : mode);

  const flashNote = useCallback((msg) => {
    setStatusNote(msg);
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
    noteTimerRef.current = setTimeout(() => setStatusNote(''), 2400);
  }, []);

  const flashSaved = useCallback(() => {
    setSavedToast(true);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSavedToast(false), 2200);
  }, []);

  // Resolve edge-converted photo (Sketch / Line Art) and smart cutout photo (non-destructive)
  const presetObj = FILTER_PRESETS.find((p) => p.id === activePreset) || FILTER_PRESETS[0];
  const needsEdge = Boolean(presetObj.edgeStyle && guideImage?.naturalWidth);
  const activeCutout = cutoutCache.src === guideImage && cutoutCache.img ? cutoutCache.img : null;
  const effectiveGuide = needsEdge && edgeCache.src === guideImage && edgeCache.style === presetObj.edgeStyle
    ? edgeCache.img
    : (activeCutout || guideImage);
  // Over a line picture the paint is see-through to the black lines, as in the Colouring Studio.
  // Photos, and dark or inverted boards where that would hide the paint, are left alone.
  const lineArtBelow = mode !== 'scratch' && hasPhoto && !photoAboveInk
    && (needsEdge || (mode === 'trace' && !tracingPhoto))
    && photoBlend === 'normal' && !photoAdjust.invert && !isDarkColor(bgColor);
  const inkBlend = lineArtBelow && drawBlend === 'normal' ? 'multiply' : drawBlend;
  // Saving now would leave the tracing picture out of the PNG.
  const guideMissing = mode === 'trace' && hasPhoto && !tracingPhoto && !guideImage;

  // Compute live preview URL when Pro Color (Levels/Curves/HSL/CMYK) is active
  const hasProColorActive = useMemo(() => (
    Number(proColor.blackPoint || 0) !== 0 ||
    Number(proColor.midtone ?? 1) !== 1 ||
    Number(proColor.whitePoint ?? 255) !== 255 ||
    Number(proColor.curveShadows || 0) !== 0 ||
    Number(proColor.curveHighlights || 0) !== 0 ||
    Boolean(proColor.cmykProof) ||
    hasActiveHsl(proColor.hsl)
  ), [proColor]);

  // CSS filters cannot match the saved picture for warmth and blur, so those use the pixel preview too.
  const needsPixelPreview = hasProColorActive || Number(photoAdjust.warmth) !== 0 || Number(photoAdjust.blur) > 0;
  const photoFit = photoTransform.fit;

  // Live WYSIWYG pixel preview when Pro Color (Levels/Curves/HSL/CMYK), warmth or blur is active.
  // Applies photoAdjust FIRST, then Levels/Curves -> HSL -> CMYK (exact same order as export!).
  useEffect(() => {
    if (!needsPixelPreview || !effectiveGuide?.naturalWidth) {
      setProPreviewUrl('');
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      try {
        const maxSide = 720;
        const scale = Math.min(1, maxSide / Math.max(effectiveGuide.naturalWidth, effectiveGuide.naturalHeight));
        const cw = Math.max(16, Math.round(effectiveGuide.naturalWidth * scale));
        const ch = Math.max(16, Math.round(effectiveGuide.naturalHeight * scale));
        const off = document.createElement('canvas');
        off.width = cw;
        off.height = ch;
        const ctx = off.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(effectiveGuide, 0, 0, cw, ch);
        const imgData = ctx.getImageData(0, 0, cw, ch);
        const shown = fitImageRect(effectiveGuide.naturalWidth, effectiveGuide.naturalHeight, CANVAS_W, CANVAS_H, photoFit);
        blurPixels(imgData.data, cw, ch, Number(photoAdjust.blur) * (cw / shown.w));
        if (!isDefaultAdjustments(photoAdjust)) applyAdjustmentsToImageData(imgData.data, photoAdjust);
        applyLevelsAndCurves(imgData.data, proColor);
        applyHslMixer(imgData.data, proColor.hsl);
        if (proColor.cmykProof) applyCmykSoftProof(imgData.data);
        ctx.putImageData(imgData, 0, 0);
        if (!cancelled) setProPreviewUrl(off.toDataURL('image/png'));
      } catch {
        if (!cancelled) setProPreviewUrl('');
      }
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [needsPixelPreview, effectiveGuide, photoAdjust, photoFit, proColor, CANVAS_W, CANVAS_H]);

  useEffect(() => {
    if (!needsEdge || !guideImage?.naturalWidth) return undefined;
    if (edgeCache.src === guideImage && edgeCache.style === presetObj.edgeStyle) return undefined;
    let cancelled = false;
    setEdgeBusy(true);
    photoToColoringImage(guideImage, { style: presetObj.edgeStyle, detail: 56, maxSide: 960 })
      .then((converted) => {
        if (!cancelled) setEdgeCache({ src: guideImage, style: presetObj.edgeStyle, img: converted });
      })
      .catch(() => {
        if (!cancelled) flashNote(my ? 'ပုံပြောင်းမရပါ' : 'Could not apply sketch effect');
      })
      .finally(() => {
        if (!cancelled) setEdgeBusy(false);
      });
    return () => { cancelled = true; };
  }, [needsEdge, guideImage, presetObj.edgeStyle, edgeCache.src, edgeCache.style, flashNote, my]);

  useLayoutEffect(() => {
    const live = photoImgRef.current;
    if (live?.complete && live.naturalWidth > 0 && tracingPhoto && uploadedUrl) {
      setGuideImage((prev) => prev || live);
      return;
    }
    setGuideImage(null);
  }, [draftKey, uploadedUrl, tracingPhoto]);

  // Safety sync: if a photo <img> is already decoded in the DOM (e.g. after switching modes),
  // never leave guideImage null!
  useEffect(() => {
    if (guideImage?.naturalWidth) return;
    const live = photoImgRef.current;
    if (live?.complete && live.naturalWidth > 0 && !proPreviewUrl && !activeCutout && !needsEdge) {
      setGuideImage(live);
    }
  }, [draftKey, mode, hasPhoto, uploadedUrl, guideImage, proPreviewUrl, activeCutout, needsEdge]);

  const metaLoadedKeyRef = useRef(null);

  useLayoutEffect(() => {
    if (!drafts.current.has(draftKey)) {
      drafts.current.set(draftKey, {
        strokes: readDrawing(draftKey),
        redo: [],
        history: [],
        cleared: null,
        unsaved: false,
      });
    }
    const draft = drafts.current.get(draftKey);
    replayDrawing(canvasRef.current, mode, draft.strokes);
    if (metaLoadedKeyRef.current !== draftKey) {
      metaLoadedKeyRef.current = draftKey;
      const meta = readDraftMeta(draftKey);
      if (meta) {
        if (Array.isArray(meta.objects)) setObjects(meta.objects);
        if (typeof meta.bgColor === 'string') setBgColor(meta.bgColor);
        if (typeof meta.drawVisible === 'boolean') setDrawVisible(meta.drawVisible);
        if (Number.isFinite(meta.drawOpacity)) setDrawOpacity(meta.drawOpacity);
        if (typeof meta.drawBlend === 'string') setDrawBlend(meta.drawBlend);
        if (typeof meta.drawLocked === 'boolean') setDrawLocked(meta.drawLocked);
        if (meta.photoTransform && typeof meta.photoTransform === 'object') {
          setPhotoTransform(clampTransform(meta.photoTransform));
        }
        if (meta.photoAdjust && typeof meta.photoAdjust === 'object') {
          setPhotoAdjust({ ...DEFAULT_ADJUSTMENTS, ...meta.photoAdjust });
        }
        if (typeof meta.activePreset === 'string') setActivePreset(meta.activePreset);
        if (Number.isFinite(meta.traceOpacity)) setTraceOpacity(meta.traceOpacity);
        if (typeof meta.photoBlend === 'string') setPhotoBlend(meta.photoBlend);
        if (typeof meta.photoLocked === 'boolean') setPhotoLocked(meta.photoLocked);
        if (typeof meta.photoAboveInk === 'boolean') setPhotoAboveInk(meta.photoAboveInk);
        if (typeof meta.photoMask === 'string') setPhotoMask(meta.photoMask);
        if (typeof meta.canvasRatio === 'string' && CANVAS_PRESETS.some((p) => p.id === meta.canvasRatio)) {
          setCanvasRatio(meta.canvasRatio);
        }
        if (Number.isFinite(meta.photoShadow)) setPhotoShadow(meta.photoShadow);
        if (Number.isFinite(meta.photoBottomFade)) setPhotoBottomFade(meta.photoBottomFade);
        if (Number.isFinite(meta.vignette)) setVignette(meta.vignette);
        if (meta.proColor && typeof meta.proColor === 'object') {
          setProColor({
            ...DEFAULT_PRO_COLOR,
            ...meta.proColor,
            hsl: {
              ...Object.fromEntries(HSL_BANDS.map((b) => [b.id, { hue: 0, sat: 0 }])),
              ...(meta.proColor.hsl || {}),
            },
          });
        }
      } else {
        // Fresh draft with no saved metadata: never leak old photo's layers/selection/bg!
        setObjects([]);
        setSelectedObjId(null);
        setBgColor('#ffffff');
        setDrawVisible(true);
        setDrawOpacity(1);
        setDrawBlend('normal');
        setDrawLocked(false);
        setPhotoTransform({ ...DEFAULT_PHOTO_TRANSFORM });
        setPhotoAdjust({ ...DEFAULT_ADJUSTMENTS });
        setActivePreset('original');
        setTraceOpacity(mode === 'trace' ? 1 : 0.5);
        setPhotoBlend('normal');
        setPhotoLocked(false);
        setPhotoAboveInk(false);
        setPhotoMask('none');
        setCanvasRatio(DEFAULT_CANVAS_RATIO);
        setPhotoShadow(0);
        setPhotoBottomFade(0);
        setVignette(0);
        setProColor({
          ...DEFAULT_PRO_COLOR,
          hsl: Object.fromEntries(HSL_BANDS.map((b) => [b.id, { hue: 0, sat: 0 }])),
        });
      }
    }
    setCanRedo(draft.redo.length > 0);
    setSavedToast(false);
    setUnsaved(draft.unsaved);
    setCursorPt(null);
  }, [draftKey, mode, canvasRatio]);

  // Auto-persist non-stroke metadata (shapes, text, filters, transform, layers, bg)
  useEffect(() => {
    if (metaLoadedKeyRef.current !== draftKey) return;
    saveDraftMeta(draftKey, {
      objects,
      bgColor,
      canvasRatio,
      photoShadow,
      photoBottomFade,
      vignette,
      drawVisible,
      drawOpacity,
      drawBlend,
      drawLocked,
      photoTransform,
      photoAdjust,
      activePreset,
      traceOpacity,
      photoBlend,
      photoLocked,
      photoAboveInk,
      photoMask,
      proColor,
    });
  }, [
    draftKey, objects, bgColor, canvasRatio, photoShadow, photoBottomFade, vignette, drawVisible, drawOpacity, drawBlend, drawLocked,
    photoTransform, photoAdjust, activePreset, traceOpacity, photoBlend, photoLocked,
    photoAboveInk, photoMask, proColor,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT + 'mode', mode);
      localStorage.setItem(DRAFT + 'foil', foilTheme);
      localStorage.setItem(DRAFT + 'trace', traceArtId);
      localStorage.setItem(DRAFT + 'photoId', photoId);
    } catch { /* Non-fatal. */ }
  }, [mode, foilTheme, traceArtId, photoId]);

  // Paint live Shapes, Text & Extra Photo layers across Underlay (behind main) & Overlay (above main)
  useEffect(() => {
    const behindObjects = objects.filter((o) => o.behindMain);
    const frontObjects = objects.filter((o) => !o.behindMain);
    const un = underlayRef.current;
    if (un) {
      const uctx = un.getContext('2d');
      uctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      renderDesignObjects(uctx, behindObjects, {
        selectedId: null,
        showSelection: false,
      });
    }
    const ov = overlayRef.current;
    if (!ov) return;
    const ctx = ov.getContext('2d');
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    renderDesignObjects(ctx, frontObjects, {
      draftShape,
      selectedId: tool === 'text' ? selectedObjId : null,
      showSelection: true,
    });
  }, [objects, draftShape, selectedObjId, tool, CANVAS_W, CANVAS_H]);

  const persist = useCallback(() => {
    const draft = drafts.current.get(draftKey);
    if (!draft) return;
    draft.unsaved = !saveDrawing(draftKey, draft.strokes);
    setUnsaved(draft.unsaved);
    setCanRedo(draft.redo.length > 0);
  }, [draftKey]);

  const finishInteraction = useCallback((e) => {
    const active = activeStroke.current;
    if (active && (e?.pointerId == null || e.pointerId === active.id)) {
      activeStroke.current = null;
      const draft = drafts.current.get(draftKey);
      if (draft) {
        draft.strokes.push(active.stroke);
        draft.history.push({ kind: 'stroke' });
        draft.redo = [];
        persist();
      }
    }
    const drag = dragRef.current;
    if (drag && (e?.pointerId == null || e.pointerId === drag.id)) {
      dragRef.current = null;
      if (drag.type === 'cutoutBrush' && cutoutDirtyRef.current && drag.ws) {
        cutoutDirtyRef.current = false;
        commitCutoutWorkspace(drag.ws, drag.mode === 'erase');
        return;
      }
      if (drag.type === 'shape' && drag.shape) {
        const dx = Math.abs(drag.shape.x2 - drag.shape.x1);
        const dy = Math.abs(drag.shape.y2 - drag.shape.y1);
        if (dx > 5 || dy > 5) {
          const added = { ...drag.shape, id: nextId('shape'), type: 'shape', visible: true, locked: false };
          setObjects((prev) => [...prev, added]);
          setSelectedObjId(added.id);
          const draft = drafts.current.get(draftKey);
          if (draft) {
            draft.history.push({ kind: 'object', id: added.id });
            draft.redo = [];
            setCanRedo(false);
          }
        }
        setDraftShape(null);
      }
    }
  }, [draftKey, persist]);

  useEffect(() => {
    window.addEventListener('pagehide', finishInteraction);
    return () => window.removeEventListener('pagehide', finishInteraction);
  }, [finishInteraction]);

  useEffect(() => () => {
    if (uploadedUrl) URL.revokeObjectURL(uploadedUrl);
  }, [uploadedUrl]);

  useEffect(() => () => {
    uploadId.current += 1;
    clearTimeout(savedTimerRef.current);
    clearTimeout(noteTimerRef.current);
  }, []);

  function getPoint(e) {
    const rect = overlayRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  const handleUndo = useCallback(() => {
    finishInteraction();
    const draft = drafts.current.get(draftKey);
    if (!draft) return;
    const last = draft.history.pop();
    if (last?.kind === 'heal') {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx && last.before) {
        ctx.putImageData(last.before, 0, 0);
        adoptBoard(canvasRef.current, mode);
        draft.redo.push({ kind: 'heal', before: last.before, after: last.after });
        setCanRedo(true);
        flashNote(my ? 'ပြင်ထားသည်ကို နောက်ပြန်ပြီး' : 'Undid spot heal');
        return;
      }
    }
    if (last?.kind === 'clear') {
      draft.strokes = last.strokes || [];
      setObjects(last.objects || []);
      setSelectedObjId(null);
      replayDrawing(canvasRef.current, mode, draft.strokes);
      persist();
      flashNote(my ? 'ရှင်းလင်းထားသည်ကို ပြန်ဖော်ပြီး' : 'Restored cleared artwork');
      return;
    }
    if (last?.kind === 'flatten') {
      draft.strokes = last.strokes;
      setObjects(last.objects);
      setShowOverlayPhoto(last.showOverlayPhoto);
      setSelectedObjId(null);
      replayDrawing(canvasRef.current, mode, draft.strokes);
      persist();
      flashNote(my ? 'ပေါင်းထားသည်ကို ပြန်ဖြည်ပြီး' : 'Un-flattened layers');
      return;
    }
    if (last?.kind === 'object') {
      const removed = objects.find((o) => o.id === last.id);
      if (removed) {
        setObjects((prev) => prev.filter((o) => o.id !== last.id));
        if (selectedObjId === last.id) setSelectedObjId(null);
        draft.redo.push({ kind: 'object', item: removed });
        setCanRedo(true);
        return;
      }
    }
    if (draft.strokes.length) {
      draft.redo.push({ kind: 'stroke', stroke: draft.strokes.pop() });
    } else if (draft.cleared) {
      draft.strokes = draft.cleared;
      draft.cleared = null;
    } else if (objects.length) {
      const popped = objects[objects.length - 1];
      setObjects((prev) => prev.slice(0, -1));
      if (selectedObjId === popped.id) setSelectedObjId(null);
      draft.redo.push({ kind: 'object', item: popped });
      setCanRedo(true);
      return;
    } else {
      return;
    }
    replayDrawing(canvasRef.current, mode, draft.strokes);
    persist();
  }, [draftKey, mode, persist, finishInteraction, objects, selectedObjId, flashNote, my]);

  const handleRedo = useCallback(() => {
    finishInteraction();
    const draft = drafts.current.get(draftKey);
    if (!draft || !draft.redo.length) return;
    const entry = draft.redo.pop();
    if (entry?.kind === 'heal' && entry.after) {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.putImageData(entry.after, 0, 0);
        adoptBoard(canvasRef.current, mode);
        draft.history.push({ kind: 'heal', before: entry.before, after: entry.after });
        setCanRedo(draft.redo.length > 0);
        return;
      }
    }
    if (entry?.kind === 'object' && entry.item) {
      setObjects((prev) => [...prev, entry.item]);
      setSelectedObjId(entry.item.id);
      draft.history.push({ kind: 'object', id: entry.item.id });
      setCanRedo(draft.redo.length > 0);
      return;
    }
    const stroke = entry?.kind === 'stroke' ? entry.stroke : entry;
    if (!stroke) return;
    draft.strokes.push(stroke);
    draft.history.push({ kind: 'stroke' });
    replayDrawing(canvasRef.current, mode, draft.strokes);
    persist();
  }, [draftKey, mode, persist, finishInteraction]);

  function clearDrawing() {
    finishInteraction();
    const draft = drafts.current.get(draftKey);
    const hadStrokes = Boolean(draft?.strokes.length);
    const hadObjects = objects.length > 0;
    if (!hadStrokes && !hadObjects) return;
    if (draft) {
      draft.history.push({
        kind: 'clear',
        strokes: hadStrokes ? [...draft.strokes] : [],
        objects: hadObjects ? objects.map((o) => ({ ...o })) : [],
      });
      draft.cleared = hadStrokes ? [...draft.strokes] : null;
      draft.strokes = [];
      draft.redo = [];
      setCanRedo(false);
    }
    if (hadStrokes) {
      replayDrawing(canvasRef.current, mode, []);
      persist();
    }
    if (hadObjects) {
      setObjects([]);
      setSelectedObjId(null);
    }
    flashNote(my ? '✓ ရှင်းလင်းပြီး (Undo ဖြင့် ပြန်ဖော်နိုင်)' : '✓ Cleared canvas (tap Undo to restore)');
  }

  const addTextLayer = useCallback((x = CANVAS_W / 2, y = CANVAS_H / 2) => {
    const item = {
      id: nextId('text'),
      type: 'text',
      text: my ? 'စာရိုက်ထည့်ပါ' : 'Double-tap to edit',
      x,
      y,
      fontSize: 48,
      font: my ? 'myanmar' : 'rounded',
      bold: true,
      color: color === '#ffffff' ? '#1b1340' : color,
      outline: '#ffffff',
      bg: '',
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
    };
    setObjects((prev) => [...prev, item]);
    setSelectedObjId(item.id);
    setTool('text');
    setActiveTab('design');
    setEditingTextId(item.id);
    const draft = drafts.current.get(draftKey);
    if (draft) {
      draft.history.push({ kind: 'object', id: item.id });
      draft.redo = [];
      setCanRedo(false);
    }
  }, [color, my, draftKey]);

  useEffect(() => {
    if (!editingTextId) return;
    const t = setTimeout(() => {
      const el = editInputRef.current;
      if (el) {
        el.focus();
        el.select();
      }
    }, 30);
    return () => clearTimeout(t);
  }, [editingTextId]);

  const updateSelectedObj = useCallback((patch) => {
    if (!selectedObjId) return;
    setObjects((prev) => prev.map((o) => (o.id === selectedObjId ? { ...o, ...patch } : o)));
  }, [selectedObjId]);

  const removeObj = useCallback((id) => {
    setObjects((prev) => prev.filter((o) => o.id !== id));
    if (selectedObjId === id) setSelectedObjId(null);
  }, [selectedObjId]);

  const duplicateObj = useCallback((id) => {
    setObjects((prev) => {
      const idx = prev.findIndex((o) => o.id === id);
      if (idx === -1) return prev;
      const src = prev[idx];
      let copy;
      if (src.type === 'text') {
        copy = { ...src, id: nextId('text'), x: src.x + 28, y: src.y + 28 };
      } else if (src.type === 'photo') {
        copy = { ...src, id: nextId('photo'), x: src.x + 28, y: src.y + 28, _img: src._img, _origImg: src._origImg };
      } else {
        copy = { ...src, id: nextId('shape'), x1: src.x1 + 24, y1: src.y1 + 24, x2: src.x2 + 24, y2: src.y2 + 24 };
      }
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      setSelectedObjId(copy.id);
      const draft = drafts.current.get(draftKey);
      if (draft) {
        draft.history.push({ kind: 'object', id: copy.id });
        draft.redo = [];
        setCanRedo(false);
      }
      return next;
    });
  }, [draftKey]);

  const moveObjLayer = useCallback((id, dir) => {
    setObjects((prev) => {
      const idx = prev.findIndex((o) => o.id === id);
      if (idx === -1) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      if (dir === 'front') {
        next.push({ ...item, behindMain: false });
      } else if (dir === 'back') {
        const frontCount = prev.filter((o) => !o.behindMain).length;
        const shouldGoBehind = item.behindMain || frontCount <= 1 || idx === 0;
        next.unshift({ ...item, behindMain: shouldGoBehind });
      } else if (dir === 'behind') {
        next.unshift({ ...item, behindMain: true });
      } else if (dir === 'above') {
        next.push({ ...item, behindMain: false });
      } else {
        const target = Math.max(0, Math.min(next.length, idx + dir));
        next.splice(target, 0, item);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') setExpanded(false);
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === 'b') {
        setTool('brush');
      } else if (e.key.toLowerCase() === 'e') {
        setTool('erase');
      } else if (e.key.toLowerCase() === 'v') {
        setTool('movePhoto');
        setActiveTab('photo');
      } else if (e.key.toLowerCase() === 'u') {
        setTool('shape');
        setActiveTab('design');
      } else if (e.key.toLowerCase() === 't') {
        addTextLayer();
      } else if (e.key.toLowerCase() === 'i') {
        setTool('eyedropper');
      } else if (e.key === '[') {
        setSize((s) => Math.max(3, s - 4));
      } else if (e.key === ']') {
        setSize((s) => Math.min(64, s + 4));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, addTextLayer]);

  function renderCompositeCanvas(includeSelection = false) {
    const out = document.createElement('canvas');
    out.width = CANVAS_W;
    out.height = CANVAS_H;
    const octx = out.getContext('2d');

    drawBackground(octx, CANVAS_W, CANVAS_H, {
      mode,
      foilTheme,
      foilThemes: FOIL_THEMES,
      bgColor,
    });

    const behindObjects = objects.filter((o) => o.behindMain);
    const frontObjects = objects.filter((o) => !o.behindMain);
    if (behindObjects.length) {
      renderDesignObjects(octx, behindObjects, {
        selectedId: null,
        showSelection: false,
      });
    }

    const paintPhoto = () => {
      const imgToDraw = effectiveGuide?.naturalWidth
        ? effectiveGuide
        : (photoImgRef.current?.complete && photoImgRef.current?.naturalWidth > 0 ? photoImgRef.current : null);
      if (hasPhoto && imgToDraw) {
        renderPhotoLayer(octx, imgToDraw, CANVAS_W, CANVAS_H, {
          transform: photoTransform,
          opacity: traceOpacity,
          adjustments: photoAdjust,
          blendMode: photoBlend,
          mask: photoMask,
          proColor,
          shadowBlur: photoShadow,
          bottomFade: photoBottomFade,
        });
      }
    };
    const paintInk = () => {
      if (drawVisible && canvasRef.current) {
        octx.save();
        octx.globalAlpha = drawOpacity;
        octx.globalCompositeOperation = getBlendInfo(inkBlend).canvas;
        octx.drawImage(canvasRef.current, 0, 0);
        octx.restore();
      }
    };
    if (photoAboveInk) {
      paintInk();
      paintPhoto();
    } else {
      paintPhoto();
      paintInk();
    }

    renderDesignObjects(octx, frontObjects, {
      selectedId: includeSelection ? selectedObjId : null,
      showSelection: includeSelection,
    });
    if (vignette > 0) {
      drawVignette(octx, CANVAS_W, CANVAS_H, vignette);
    }
    return out;
  }

  function appendPoint(e) {
    const { stroke } = activeStroke.current;
    const { x, y } = getPoint(e);
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1;
    const width = Math.max(2, size * (0.45 + pressure * 0.75));
    stroke.points.push(Math.round(x), Math.round(y), Math.round(width * 10) / 10);
    paintPoint(canvasRef.current, mode, stroke, stroke.points.length - 3);
  }

  function safeCapture(target, pointerId) {
    try {
      target?.setPointerCapture?.(pointerId);
    } catch { /* Ignore synthetic or already-released pointers. */ }
  }

  function handlePointerDown(e) {
    if (!e.isPrimary || e.button !== 0) return;
    tallyOnce('draw.start', mode);
    const pt = getPoint(e);

    if (tool === 'eyedropper') {
      const comp = renderCompositeCanvas(false);
      const px = Math.min(CANVAS_W - 1, Math.max(0, Math.round(pt.x)));
      const py = Math.min(CANVAS_H - 1, Math.max(0, Math.round(pt.y)));
      const [r, g, b, a] = comp.getContext('2d').getImageData(px, py, 1, 1).data;
      if (a > 0) {
        const hex = rgbToHex(r, g, b);
        setColor(hex);
        setTool('brush');
        flashNote(`${my ? 'အရောင်ရွေးပြီး' : 'Picked'} ${hex.toUpperCase()}`);
      }
      return;
    }

    if (tool === 'heal') {
      if (!canvasRef.current) return;
      const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true });
      const before = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      const healed = applyHealingSpot(ctx, pt.x, pt.y, Math.max(12, size * 1.4));
      if (healed) {
        adoptBoard(canvasRef.current, mode);
        const after = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
        const draft = drafts.current.get(draftKey);
        if (draft) {
          draft.history.push({ kind: 'heal', before, after });
          draft.redo = [];
          setCanRedo(false);
        }
      }
      flashNote(healed ? (my ? '✨ အစက်အပြောက် ပြင်ပြီး (Undo ရ)' : '✨ Spot healed (tap Undo to revert)') : (my ? 'ပထမ ပုံ/ဆေး ရှိရန် လိုအပ်ပါသည်' : 'Heal works on drawn/flattened pixels — tap Flatten first to retouch a photo'));
      return;
    }

    if (tool === 'wand') {
      const ws = ensureCutoutWorkspace();
      if (!ws) {
        flashNote(my ? 'ဓာတ်ပုံ အရင်တင်ပါ' : 'Upload a photo first to use Magic Wand');
        return;
      }
      const mapped = mapCanvasPointToPhoto(pt, ws);
      if (!mapped) {
        flashNote(my ? 'ဓာတ်ပုံပေါ်တွင် တိုက်ရိုက်နှိပ်ပါ' : 'Tap directly on the photo area you want to erase');
        return;
      }
      const cur = ws.workCtx.getImageData(0, 0, ws.cw, ws.ch);
      const { data: nextData, removedCount, removedPercent } = magicWandErasePixels(
        cur.data,
        ws.cw,
        ws.ch,
        mapped.px,
        mapped.py,
        { tolerance: bgTolerance, feather: true },
      );
      if (removedCount === 0) {
        flashNote(my ? 'ဖျက်ရန် နေရာ မတွေ့ပါ' : 'Already transparent here — tap a leftover background spot');
        return;
      }
      ws.workCtx.putImageData(new ImageData(nextData, ws.cw, ws.ch), 0, 0);
      commitCutoutWorkspace(ws, true);
      flashNote(my ? `🪄 နေရာ ${removedPercent}% ဖယ်ရှားပြီး` : `🪄 Erased ${removedPercent}% connected background pocket`);
      return;
    }

    if (tool === 'bgErase' || tool === 'bgRestore') {
      const ws = ensureCutoutWorkspace();
      if (!ws) {
        flashNote(my ? 'ဓာတ်ပုံ အရင်တင်ပါ' : 'Upload a photo first to edit cutout edges');
        return;
      }
      const mapped = mapCanvasPointToPhoto(pt, ws);
      dragRef.current = {
        id: e.pointerId,
        type: 'cutoutBrush',
        mode: tool === 'bgRestore' ? 'restore' : 'erase',
        ws,
      };
      safeCapture(e.currentTarget, e.pointerId);
      if (mapped) {
        const radiusPx = Math.max(6, Math.round(cutoutBrushSize * mapped.scaleRatio));
        const cur = ws.workCtx.getImageData(0, 0, ws.cw, ws.ch);
        if (applyCutoutBrushSpot(cur.data, ws.origData, ws.cw, ws.ch, mapped.px, mapped.py, radiusPx, dragRef.current.mode)) {
          ws.workCtx.putImageData(cur, 0, 0);
          cutoutDirtyRef.current = true;
          scheduleCutoutPreviewCommit(ws);
        }
      }
      return;
    }

    if (tool === 'movePhoto') {
      const hitExtra = hitTestPhotoLayer(objects, pt.x, pt.y);
      if (hitExtra) {
        setSelectedObjId(hitExtra.id);
        setActiveTab('photo');
        dragRef.current = {
          id: e.pointerId,
          type: 'moveText',
          objId: hitExtra.id,
          startX: pt.x,
          startY: pt.y,
          origX: hitExtra.x,
          origY: hitExtra.y,
        };
        safeCapture(e.currentTarget, e.pointerId);
        return;
      }
      if (!hasPhoto) {
        flashNote(my ? 'ပထမ ဓာတ်ပုံ တင်ပါ' : 'Upload a photo first to move it');
        return;
      }
      if (photoLocked) {
        flashNote(my ? 'ဓာတ်ပုံကို Lock ချထားပါသည်' : 'Photo layer is locked');
        return;
      }
      setSelectedObjId(null);
      dragRef.current = {
        id: e.pointerId,
        type: 'movePhoto',
        startX: pt.x,
        startY: pt.y,
        origX: photoTransform.x,
        origY: photoTransform.y,
      };
      safeCapture(e.currentTarget, e.pointerId);
      return;
    }

    if (tool === 'text') {
      const ctx = overlayRef.current.getContext('2d');
      const hit = hitTestTextLayer(ctx, objects, pt.x, pt.y);
      if (hit) {
        const now = Date.now();
        const isDoubleTap = lastTapRef.current.id === hit.id && (now - lastTapRef.current.at) < 380;
        lastTapRef.current = { id: hit.id, at: now };
        setSelectedObjId(hit.id);
        setActiveTab('design');
        if (isDoubleTap) {
          lastTapRef.current = { id: null, at: 0 };
          setEditingTextId(hit.id);
          return;
        }
        dragRef.current = {
          id: e.pointerId,
          type: 'moveText',
          objId: hit.id,
          startX: pt.x,
          startY: pt.y,
          origX: hit.x,
          origY: hit.y,
        };
        safeCapture(e.currentTarget, e.pointerId);
      } else {
        lastTapRef.current = { id: null, at: 0 };
        setSelectedObjId(null);
      }
      return;
    }

    if (tool === 'shape') {
      const next = {
        kind: shapeKind,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
        stroke: color,
        fill: shapeFillOn ? shapeFill : '',
        strokeWidth: shapeStrokeWidth,
        opacity: shapeOpacity,
      };
      dragRef.current = { id: e.pointerId, type: 'shape', shape: next };
      setDraftShape(next);
      safeCapture(e.currentTarget, e.pointerId);
      return;
    }

    if (drawLocked || !drawVisible) {
      flashNote(drawLocked ? (my ? 'ပုံဆွဲအလွှာကို Lock ချထားပါသည်' : 'Draw layer is locked') : (my ? 'ပုံဆွဲအလွှာကို ပြန်ဖွင့်ပါ' : 'Show Draw layer first'));
      return;
    }

    if (activeStroke.current) return;
    activeStroke.current = {
      id: e.pointerId,
      stroke: {
        color, brush, opacity: brushOpacity, erase: erasing, points: [],
        ...(isLineStroke(mode, { brush, size, erase: erasing }) ? { line: true } : {}),
      },
    };
    safeCapture(e.currentTarget, e.pointerId);
    appendPoint(e);
  }

  function handlePointerMove(e) {
    const pt = getPoint(e);
    if (e.pointerType === 'mouse' && (tool === 'brush' || tool === 'erase' || tool === 'bgErase' || tool === 'bgRestore')) {
      setCursorPt({ x: (pt.x / CANVAS_W) * 100, y: (pt.y / CANVAS_H) * 100 });
    } else if (cursorPt) {
      setCursorPt(null);
    }

    const drag = dragRef.current;
    if (drag?.id === e.pointerId) {
      if (drag.type === 'cutoutBrush') {
        const mapped = mapCanvasPointToPhoto(pt, drag.ws);
        if (mapped) {
          const radiusPx = Math.max(6, Math.round(cutoutBrushSize * mapped.scaleRatio));
          const cur = drag.ws.workCtx.getImageData(0, 0, drag.ws.cw, drag.ws.ch);
          if (applyCutoutBrushSpot(cur.data, drag.ws.origData, drag.ws.cw, drag.ws.ch, mapped.px, mapped.py, radiusPx, drag.mode)) {
            drag.ws.workCtx.putImageData(cur, 0, 0);
            cutoutDirtyRef.current = true;
            scheduleCutoutPreviewCommit(drag.ws);
          }
        }
        return;
      }
      if (drag.type === 'movePhoto') {
        const dx = pt.x - drag.startX;
        const dy = pt.y - drag.startY;
        setPhotoTransform((prev) => clampTransform({ ...prev, x: drag.origX + dx, y: drag.origY + dy }));
      } else if (drag.type === 'moveText') {
        const dx = pt.x - drag.startX;
        const dy = pt.y - drag.startY;
        setObjects((prev) => prev.map((o) =>
          o.id === drag.objId ? { ...o, x: Math.round(drag.origX + dx), y: Math.round(drag.origY + dy) } : o));
      } else if (drag.type === 'shape') {
        const updated = { ...drag.shape, x2: pt.x, y2: pt.y };
        drag.shape = updated;
        setDraftShape(updated);
      }
      return;
    }

    if (activeStroke.current?.id === e.pointerId) appendPoint(e);
  }

  function handleCanvasDoubleClick(e) {
    if (tool !== 'text' && tool !== 'movePhoto') return;
    const pt = getPoint(e);
    const ctx = overlayRef.current?.getContext('2d');
    if (!ctx) return;
    const hit = hitTestTextLayer(ctx, objects, pt.x, pt.y);
    if (hit) {
      setSelectedObjId(hit.id);
      setTool('text');
      setActiveTab('design');
      setEditingTextId(hit.id);
    }
  }

  function handleStageWheel(e) {
    if (tool !== 'movePhoto' || !hasPhoto || photoLocked) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setPhotoTransform((prev) => clampTransform({ ...prev, scale: prev.scale + delta }));
  }

  function handleManualSave() {
    finishInteraction();
    const draft = drafts.current.get(draftKey);
    if (!draft) return;
    const okStrokes = saveDrawing(draftKey, draft.strokes);
    const okMeta = saveDraftMeta(draftKey, {
      objects,
      bgColor,
      drawVisible,
      drawOpacity,
      drawBlend,
      drawLocked,
      photoTransform,
      photoAdjust,
      activePreset,
      traceOpacity,
      photoBlend,
      photoLocked,
    });
    const ok = okStrokes && okMeta;
    draft.unsaved = !ok;
    setUnsaved(!ok);
    if (ok) {
      flashSaved();
      tally('draw.save');
      flashNote(my ? '✓ ပုံဆွဲ + စာ + Filter အားလုံး သိမ်းပြီးပါပြီ (Gallery အတွက် Save PNG နှိပ်ပါ)' : '✓ Draft saved (strokes, layers & edits). Tap Save PNG to export.');
    } else {
      flashNote(my ? 'သိမ်းဆည်းမှု မအောင်မြင်ပါ — Save PNG ကို သုံးပါ' : 'Storage full — tap Save PNG to keep your artwork.');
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
    let decodedImage;
    try {
      const image = new Image();
      image.src = url;
      [id] = await Promise.all([identifyPhoto(file), image.decode()]);
      decodedImage = image;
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
    finishInteraction();
    setPhotoPending(false);
    setSelectedObjId(null);
    setObjects((prev) => prev.filter((o) => o.type !== 'photo'));
    setPhotoId(id);
    setTraceArtId('photo');
    setUploadedUrl(url);
    origPhotoImgRef.current = decodedImage;
    setGuideImage(decodedImage);
    setEdgeCache({ src: null, style: null, img: null });
    setCutoutCache({ src: null, img: null });
    cutoutWorkRef.current = null;
    setProPreviewUrl('');
    setPhotoMask('none');
    setBgColor('#ffffff');
    setMode('trace');
    setShowOverlayPhoto(true);
    setTraceOpacity(1);
    setPhotoTransform({ ...DEFAULT_PHOTO_TRANSFORM });
    setPhotoAdjust({ ...DEFAULT_ADJUSTMENTS });
    setActivePreset('original');
    setPhotoBlend('normal');
    setTool('movePhoto');
    setActiveTab('photo');
    flashNote(my ? 'ဓာတ်ပုံ ပြင်ဆင်ရန် အဆင်သင့်ပါပြီ — ဆွဲရွှေ့၊ လှည့်၊ Filter ထည့်နိုင်သည်' : 'Photo ready — drag, rotate, zoom, filter & layer it!');
  }

  async function handleAddExtraPhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      // If no main editable photo is loaded yet, promote this upload so Adjust/Filters/Cutout work immediately!
      if (!guideImage?.naturalWidth && (!uploadedUrl || (mode === 'trace' && tracingPhoto && !uploadedUrl))) {
        const id = await identifyPhoto(file);
        finishInteraction();
        setSelectedObjId(null);
        setPhotoId(id);
        setTraceArtId('photo');
        setUploadedUrl(url);
        origPhotoImgRef.current = img;
        setGuideImage(img);
        setEdgeCache({ src: null, style: null, img: null });
        setCutoutCache({ src: null, img: null });
        cutoutWorkRef.current = null;
        setProPreviewUrl('');
        setPhotoMask('none');
        setBgColor('#ffffff');
        setMode('trace');
        setShowOverlayPhoto(true);
        setTraceOpacity(1);
        setPhotoTransform({ ...DEFAULT_PHOTO_TRANSFORM });
        setTool('movePhoto');
        setActiveTab('photo');
        flashNote(my ? '✓ ဓာတ်ပုံ တင်ပြီး — AI Cutout, Filter & Adjust များကို ချက်ချင်း ပြင်နိုင်ပါပြီ' : '✓ Photo loaded — AI Cutout, Filters, Adjust & Masks ready!');
        return;
      }
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const w = aspect >= 1 ? 300 : Math.round(300 * aspect);
      const h = aspect >= 1 ? Math.round(300 / aspect) : 300;
      const item = {
        id: nextId('photo'),
        type: 'photo',
        name: (file.name || 'Photo').slice(0, 18),
        x: CANVAS_W / 2,
        y: CANVAS_H / 2,
        w,
        h,
        scale: 1,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        blendMode: 'normal',
        mask: 'none',
        visible: true,
        locked: false,
        _img: img,
        _origImg: img,
      };
      setObjects((prev) => [...prev, item]);
      setSelectedObjId(item.id);
      setTool('movePhoto');
      setActiveTab('photo');
      const draft = drafts.current.get(draftKey);
      if (draft) {
        draft.history.push({ kind: 'object', id: item.id });
        draft.redo = [];
        setCanRedo(false);
      }
      flashNote(my ? '✓ ဓာတ်ပုံအလွှာအသစ် ထည့်ပြီး — ဆွဲရွှေ့/လှည့်/Mask ထည့်နိုင်သည်' : '✓ Added extra photo layer — drag, scale, rotate & mask it!');
    } catch {
      URL.revokeObjectURL(url);
      setPhotoError(true);
    }
  }

  function getActiveCutoutTarget() {
    if (selectedObj?.type === 'photo') {
      const origImg = selectedObj._origImg || selectedObj._img;
      const curImg = selectedObj._img || origImg;
      return origImg?.naturalWidth ? { isExtra: true, obj: selectedObj, origImg, curImg, key: `extra:${selectedObj.id}:${origImg.src}` } : null;
    }
    const baseImg = origPhotoImgRef.current || guideImage;
    if (!baseImg?.naturalWidth) return null;
    const curImg = activeCutout || baseImg;
    return { isExtra: false, obj: null, origImg: baseImg, curImg, key: `main:${baseImg.src}` };
  }

  function ensureCutoutWorkspace() {
    const target = getActiveCutoutTarget();
    if (!target) return null;
    const existing = cutoutWorkRef.current;
    if (existing && existing.key === target.key && existing.curSrc === target.curImg.src) {
      return existing;
    }
    const maxSide = 960;
    const natW = target.origImg.naturalWidth;
    const natH = target.origImg.naturalHeight;
    const scale = Math.min(1, maxSide / Math.max(natW, natH));
    const cw = Math.max(16, Math.round(natW * scale));
    const ch = Math.max(16, Math.round(natH * scale));

    const origCanvas = document.createElement('canvas');
    origCanvas.width = cw;
    origCanvas.height = ch;
    const origCtx = origCanvas.getContext('2d', { willReadFrequently: true });
    origCtx.drawImage(target.origImg, 0, 0, cw, ch);
    const origData = origCtx.getImageData(0, 0, cw, ch).data;

    const workCanvas = document.createElement('canvas');
    workCanvas.width = cw;
    workCanvas.height = ch;
    const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    workCtx.drawImage(target.curImg, 0, 0, cw, ch);

    const ws = {
      key: target.key,
      curSrc: target.curImg.src,
      isExtra: target.isExtra,
      objId: target.obj?.id || null,
      origImg: target.origImg,
      workCanvas,
      workCtx,
      origData,
      cw,
      ch,
    };
    cutoutWorkRef.current = ws;
    return ws;
  }

  function mapCanvasPointToPhoto(pt, ws) {
    if (!ws) return null;
    if (ws.isExtra) {
      const obj = objects.find((o) => o.id === ws.objId);
      if (!obj) return null;
      const w = obj.w || 300;
      const h = obj.h || 300;
      const dx = pt.x - obj.x;
      const dy = pt.y - obj.y;
      const rad = -((obj.rotation || 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      const sc = Math.max(0.05, obj.scale || 1);
      const ux = rx / (sc * (obj.flipX ? -1 : 1)) + w / 2;
      const uy = ry / (sc * (obj.flipY ? -1 : 1)) + h / 2;
      if (ux < 0 || ux > w || uy < 0 || uy > h) return null;
      return {
        px: (ux / w) * ws.cw,
        py: (uy / h) * ws.ch,
        scaleRatio: ws.cw / Math.max(1, w * sc),
      };
    }
    const rect = fitImageRect(ws.origImg.naturalWidth, ws.origImg.naturalHeight, CANVAS_W, CANVAS_H, photoTransform.fit);
    const cx = rect.x + rect.w / 2 + photoTransform.x;
    const cy = rect.y + rect.h / 2 + photoTransform.y;
    const dx = pt.x - cx;
    const dy = pt.y - cy;
    const rad = -((photoTransform.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    const sc = Math.max(0.05, photoTransform.scale || 1);
    const ux = rx / (sc * (photoTransform.flipX ? -1 : 1)) + rect.w / 2;
    const uy = ry / (sc * (photoTransform.flipY ? -1 : 1)) + rect.h / 2;
    if (ux < 0 || ux > rect.w || uy < 0 || uy > rect.h) return null;
    return {
      px: (ux / rect.w) * ws.cw,
      py: (uy / rect.h) * ws.ch,
      scaleRatio: ws.cw / Math.max(1, rect.w * sc),
    };
  }

  function commitCutoutWorkspace(ws, revealChecker = false) {
    const dataUrl = ws.workCanvas.toDataURL('image/png');
    const outImg = new Image();
    outImg.onload = () => {
      ws.curSrc = outImg.src;
      if (ws.isExtra && ws.objId) {
        setObjects((prev) => prev.map((o) => (o.id === ws.objId ? { ...o, _img: outImg } : o)));
      } else {
        setCutoutCache({ src: ws.origImg, img: outImg });
      }
      if (revealChecker && bgColor === '#ffffff') setBgColor('transparent');
      cutoutBusyStrokeRef.current = false;
    };
    outImg.onerror = () => {
      cutoutBusyStrokeRef.current = false;
    };
    outImg.src = dataUrl;
  }

  function scheduleCutoutPreviewCommit(ws) {
    if (cutoutBusyStrokeRef.current) return;
    cutoutBusyStrokeRef.current = true;
    requestAnimationFrame(() => commitCutoutWorkspace(ws, false));
  }

  async function handleAiRemoveBg() {
    const baseImg = origPhotoImgRef.current || guideImage;
    const targetImg = selectedObj?.type === 'photo'
      ? (selectedObj._origImg || selectedObj._img)
      : baseImg;
    if (!targetImg?.naturalWidth) {
      flashNote(my ? 'ဓာတ်ပုံ အရင်တင်ပါ' : 'Upload a photo first for AI background removal');
      return;
    }
    setCutoutBusy(true);
    flashNote(my ? 'AI ဖြင့် နောက်ခံဖယ်ရှားနေပါသည်...' : 'Running offline AI cutout…');
    try {
      const { dataUrl, removedPercent } = await runAiBackgroundRemoval(targetImg, {
        maxSide: 960,
        threshold: 0.48,
        softness: bgSoftness / 100,
      });
      const outImg = new Image();
      outImg.onload = () => {
        cutoutWorkRef.current = null;
        if (selectedObj?.type === 'photo') {
          updateSelectedObj({ _img: outImg });
        } else {
          if (needsEdge) setActivePreset('original');
          setCutoutCache({ src: baseImg, img: outImg });
        }
        // Always reveal transparent checkerboard (even if previous bg was Night/#0f1021)
        if (removedPercent > 0) setBgColor('transparent');
        setCutoutBusy(false);
        flashNote(
          removedPercent > 0
            ? (my ? `AI နောက်ခံ ${removedPercent}% ဖယ်ပြီး! လိုရင် Wand/Eraser နဲ့ ထပ်ညှိပါ` : `AI removed ${removedPercent}% background! Fine-tune with Wand or BG Erase.`)
            : (my ? 'လူပုံ မတွေ့ပါ — Solid BG သို့ Wand Erase ကို သုံးပါ' : 'No person detected — try Solid BG or Wand Erase for objects/pets.'),
        );
      };
      outImg.onerror = () => {
        setCutoutBusy(false);
        flashNote(my ? 'AI Cutout ပုံဖတ်မရပါ' : 'Could not render AI cutout result.');
      };
      outImg.src = dataUrl;
    } catch (err) {
      setCutoutBusy(false);
      console.error('AI Remove BG failed:', err);
      flashNote(my ? 'AI Engine မဖွင့်နိုင်ပါ — Solid BG / Wand ကို သုံးပါ' : 'Offline AI model unavailable — try Solid BG or Wand Erase.');
    }
  }

  function handleRestoreCutout() {
    cutoutWorkRef.current = null;
    if (selectedObj?.type === 'photo') {
      updateSelectedObj({ _img: selectedObj._origImg || selectedObj._img, mask: 'none' });
    } else {
      setCutoutCache({ src: null, img: null });
      setPhotoMask('none');
    }
    if (bgColor === 'transparent') setBgColor('#ffffff');
    if (tool === 'wand' || tool === 'bgErase' || tool === 'bgRestore') setTool('brush');
    flashNote(my ? '↺ မူရင်းဓာတ်ပုံ ပြန်ထည့်ပြီး' : '↺ Restored original photo');
  }

  function handleRemoveBg() {
    const baseImg = origPhotoImgRef.current || guideImage;
    const targetImg = selectedObj?.type === 'photo'
      ? (selectedObj._origImg || selectedObj._img)
      : baseImg;
    if (!targetImg?.naturalWidth) {
      flashNote(my ? 'ဓာတ်ပုံ အရင်တင်ပါ' : 'Upload a photo first to remove its background');
      return;
    }
    setCutoutBusy(true);
    setTimeout(() => {
      try {
        const maxSide = 780;
        const scale = Math.min(1, maxSide / Math.max(targetImg.naturalWidth, targetImg.naturalHeight));
        const cw = Math.max(16, Math.round(targetImg.naturalWidth * scale));
        const ch = Math.max(16, Math.round(targetImg.naturalHeight * scale));
        const off = document.createElement('canvas');
        off.width = cw;
        off.height = ch;
        const ctx = off.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(targetImg, 0, 0, cw, ch);
        const src = ctx.getImageData(0, 0, cw, ch);
        const { data: cutout, removedPercent } = removeBackgroundPixels(src.data, cw, ch, {
          tolerance: bgTolerance,
          feather: true,
          returnStats: true,
        });
        ctx.putImageData(new ImageData(cutout, cw, ch), 0, 0);
        const outImg = new Image();
        outImg.onload = () => {
          cutoutWorkRef.current = null;
          if (selectedObj?.type === 'photo') {
            updateSelectedObj({ _img: outImg });
          } else {
            if (needsEdge) setActivePreset('original');
            setCutoutCache({ src: baseImg, img: outImg });
          }
          // Reveal transparent checkerboard automatically so users immediately see the cutout!
          if (removedPercent > 0) {
            setBgColor('transparent');
          }
          setCutoutBusy(false);
          flashNote(
            removedPercent > 0
              ? (my ? `✂️ နောက်ခံ ${removedPercent}% ဖယ်ပြီးပါပြီ (Wand/Erase ဖြင့် ထပ်သန့်စင်နိုင်)` : `✂️ Removed ${removedPercent}% solid background! Clean edges with Wand or BG Erase.`)
              : (my ? 'နောက်ခံ မတွေ့ပါ — Tolerance ကို ၆၀+ တင်ပြီး ပြန်စမ်းပါ' : 'No edge background matched — raise Tolerance (60+) or try AI Cutout.'),
          );
        };
        outImg.src = off.toDataURL('image/png');
      } catch {
        setCutoutBusy(false);
        flashNote(my ? 'နောက်ခံ ဖယ်ရှားမရပါ' : 'Could not remove background on this image.');
      }
    }, 20);
  }

  function handleExportPsd() {
    try {
      const comp = renderCompositeCanvas(false);
      const rgba = comp.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, CANVAS_W, CANVAS_H).data;
      const psdBuf = encodePsdBuffer(rgba, CANVAS_W, CANVAS_H);
      const blob = new Blob([psdBuf], { type: 'application/octet-stream' });
      saveBlobFile(blob, `trendy-studio-${mode}.psd`).then((res) => {
        if (res?.ok) {
          flashSaved();
          tally('draw.save');
          flashNote(my ? '✓ Photoshop .PSD ဖိုင် သိမ်းပြီးပါပြီ' : `✓ Exported valid .PSD (${CANVAS_W}×${CANVAS_H} RGBA)!`);
        } else if (!res?.cancelled) {
          flashNote(res?.error || 'Could not export .PSD file.');
        }
      });
    } catch {
      flashNote('Could not generate .PSD file.');
    }
  }

  async function handleExportCmykPlates() {
    try {
      const comp = renderCompositeCanvas(false);
      const sheet = renderCmykSeparationCanvas(comp);
      const res = await saveBlobFile(canvasBlob(sheet, 'image/png'), `trendy-cmyk-plates-${mode}.png`);
      if (res?.ok) {
        flashSaved();
        tally('draw.save');
        flashNote(my ? '✓ CMYK 4-Plate Print Sheet သိမ်းပြီးပါပြီ' : '✓ Saved CMYK 4-Plate Separation Sheet!');
      } else if (!res?.cancelled) {
        flashNote(res?.error || (my ? 'CMYK သိမ်းမရပါ' : 'Could not save CMYK plates.'));
      }
    } catch {
      flashNote(my ? 'CMYK ဖိုင် ထုတ်မရပါ' : 'Could not generate CMYK plates.');
    }
  }

  function handleAutoEnhance() {
    const baseImg = origPhotoImgRef.current || guideImage;
    if (!baseImg?.naturalWidth) {
      flashNote(my ? 'ဓာတ်ပုံ အရင်တင်ပါ' : 'Upload a photo first to Auto-Enhance');
      return;
    }
    try {
      const off = document.createElement('canvas');
      const maxS = 240;
      const sc = Math.min(1, maxS / Math.max(baseImg.naturalWidth, baseImg.naturalHeight));
      off.width = Math.max(16, Math.round(baseImg.naturalWidth * sc));
      off.height = Math.max(16, Math.round(baseImg.naturalHeight * sc));
      const ctx = off.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(baseImg, 0, 0, off.width, off.height);
      const data = ctx.getImageData(0, 0, off.width, off.height).data;
      const next = computeAutoEnhance(data);
      setActivePreset('auto');
      setPhotoAdjust(next);
      setShowOverlayPhoto(true);
      flashNote(my ? `✨ Auto-Enhance ပြီး (B:${next.brightness}% C:${next.contrast}% S:${next.saturate}%)` : `✨ Auto-Enhanced! (B:${next.brightness}% C:${next.contrast}% S:${next.saturate}%)`);
    } catch {
      flashNote(my ? 'Auto-Enhance မလုပ်နိုင်ပါ' : 'Could not analyze this photo.');
    }
  }

  function applyPreset(preset) {
    setActivePreset(preset.id);
    setPhotoAdjust(preset.edgeStyle ? { ...DEFAULT_ADJUSTMENTS, ...preset.adjust } : { ...DEFAULT_ADJUSTMENTS, ...preset.adjust });
    if (preset.edgeStyle) {
      setShowOverlayPhoto(true);
      // Line Art & Sketch are dark ink on white paper — switch dark/black backgrounds to white so ink is always visible!
      if (bgColor === '#0f1021' || bgColor === '#000000') {
        setBgColor('#ffffff');
      }
      if (photoBlend !== 'normal') {
        setPhotoBlend('normal');
      }
    }
  }

  function flattenPhotoAndArt() {
    if (!canvasRef.current) return;
    if (mode === 'scratch') {
      flashNote(my ? 'Scratch Foil တွင် Flatten မသုံးနိုင်ပါ — Save PNG သုံးပါ' : 'Flatten is for Draw & Trace modes (use Save PNG in Scratch Foil).');
      return;
    }
    const draft = drafts.current.get(draftKey);
    if (draft) {
      draft.history.push({
        kind: 'flatten',
        strokes: [...draft.strokes],
        objects: objects.map((o) => ({ ...o })),
        showOverlayPhoto,
      });
      draft.redo = [];
      setCanRedo(false);
    }
    const comp = renderCompositeCanvas(false);
    const ctx = canvasRef.current.getContext('2d');
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.drawImage(comp, 0, 0);
    adoptBoard(canvasRef.current, mode);
    setShowOverlayPhoto(false);
    setObjects([]);
    setSelectedObjId(null);
    flashNote(my ? '✓ အလွှာအားလုံး ပေါင်းပြီး (Undo ဖြင့် ပြန်ဖြည်နိုင်)' : '✓ Flattened into Draw layer (tap Undo to restore layers)');
  }

  function exportDrawingBlob(cb) {
    if (photoPending || edgeBusy || guideMissing) {
      flashNote(my ? 'ခဏစောင့်ပါ — ပုံပြင်ဆင်နေဆဲပါ' : 'Please wait — still preparing image…');
      return;
    }
    let blob;
    try {
      blob = canvasBlob(renderCompositeCanvas(false), 'image/png');
    } catch {
      setPhotoError(true);
      flashNote(my ? 'PNG ထုတ်မရပါ — ဓာတ်ပုံကို ပြန်ရွေးပါ' : 'Could not export PNG. Try re-uploading the photo.');
      return;
    }
    cb(blob);
  }

  function openDuplicate() {
    finishInteraction();
    let picture = null;
    // An empty board, or a picture still loading, opens the window ready to choose a photo.
    if (!edgeBusy && !guideMissing) {
      try { picture = trimWhite(renderCompositeCanvas(false)); } catch { picture = null; }
    }
    setDuplicate({ picture });
  }

  function handleDownload() {
    exportDrawingBlob(async (blob) => {
      const res = await saveBlobFile(blob, `trendy-studio-${mode}.png`);
      if (res?.ok) {
        flashSaved();
        tally('draw.save');
        if (mode === 'trace' && tracingPhoto && !uploadedUrl) {
          flashNote(my ? '⚠ PNG သိမ်းပြီး (ဓာတ်ပုံမပါပါ — ပြန်တင်ပြီး သိမ်းပါ)' : '⚠ Saved PNG without photo — re-upload your photo first to include it.');
        } else {
          flashNote(
            my
              ? `✓ ${res.location || 'Gallery'} ထဲသို့ PNG သိမ်းပြီးပါပြီ!`
              : `✓ Saved PNG to ${res.location || 'your device'}!`,
          );
        }
      } else if (!res?.cancelled) {
        flashNote(res?.error || (my ? 'PNG သိမ်းမရပါ' : 'Could not save PNG. Try Share instead.'));
      }
    });
  }

  function handleShare() {
    exportDrawingBlob(async (blob) => {
      const filename = `trendy-studio-${mode}.png`;
      const title = my ? 'Trendy Studio တွင် ဖန်တီးထားသောပုံ' : 'My artwork from Trendy Studio';
      const res = await shareBlobFile(blob, filename, title);
      if (res?.ok) tally('draw.save');
      if (!res?.ok && !res?.cancelled) {
        const savedRes = await saveBlobFile(blob, filename);
        if (savedRes?.ok) {
          flashSaved();
          tally('draw.save');
          flashNote(my ? `✓ ${savedRes.location || 'Gallery'} ထဲသို့ PNG သိမ်းပြီးပါပြီ` : `✓ Saved PNG to ${savedRes.location || 'your device'}`);
        } else {
          flashNote(savedRes?.error || (my ? 'Share မရပါ' : 'Could not share or save PNG.'));
        }
      }
    });
  }

  const activeFoil = FOIL_THEMES.find((t) => t.id === foilTheme) || FOIL_THEMES[0];
  const foilCss = `linear-gradient(135deg, ${activeFoil.stops.join(', ')})`;
  const currentPic = PICTURES.find((p) => p.artId === traceArtId) || PICTURES[0];
  const selectedObj = useMemo(() => objects.find((o) => o.id === selectedObjId) || null, [objects, selectedObjId]);

  // Compute exact CSS preview transform for the Photo layer matching renderPhotoLayer()
  const photoCssRect = useMemo(() => {
    const iw = effectiveGuide?.naturalWidth || 0;
    const ih = effectiveGuide?.naturalHeight || 0;
    if (!iw || !ih) return null;
    return fitImageRect(iw, ih, CANVAS_W, CANVAS_H, photoTransform.fit);
  }, [effectiveGuide, photoTransform.fit, CANVAS_W, CANVAS_H]);

  const photoFilterCss = useMemo(() => buildCssFilter(photoAdjust), [photoAdjust]);

  const photoWrapStyle = photoCssRect ? {
    position: 'absolute',
    left: `${(photoCssRect.x / CANVAS_W) * 100}%`,
    top: `${(photoCssRect.y / CANVAS_H) * 100}%`,
    width: `${(photoCssRect.w / CANVAS_W) * 100}%`,
    height: `${(photoCssRect.h / CANVAS_H) * 100}%`,
    transform: `translate(${(photoTransform.x / photoCssRect.w) * 100}%, ${(photoTransform.y / photoCssRect.h) * 100}%) rotate(${photoTransform.rotation}deg) scale(${photoTransform.flipX ? -photoTransform.scale : photoTransform.scale}, ${photoTransform.flipY ? -photoTransform.scale : photoTransform.scale})`,
    transformOrigin: 'center center',
    opacity: traceOpacity,
    mixBlendMode: getBlendInfo(photoBlend).css,
    clipPath: getCssClipPath(photoMask, photoCssRect.w, photoCssRect.h),
    zIndex: photoAboveInk ? 2 : 1,
    pointerEvents: 'none',
    userSelect: 'none',
  } : {
    position: 'absolute',
    inset: 0,
    opacity: traceOpacity,
    mixBlendMode: getBlendInfo(photoBlend).css,
    clipPath: getCssClipPath(photoMask),
    zIndex: photoAboveInk ? 2 : 1,
    pointerEvents: 'none',
    userSelect: 'none',
  };

  const shadowFilterCss = photoShadow > 0
    ? ` drop-shadow(0px ${Math.max(2, Math.round(photoShadow * 0.28))}px ${Math.round(photoShadow * 0.65)}px rgba(15, 23, 42, 0.48))`
    : '';
  // When proPreviewUrl is already baked with photoAdjust + Levels/Curves/HSL/CMYK, do NOT double-apply CSS filter!
  const baseFilter = proPreviewUrl ? '' : (photoFilterCss === 'none' ? '' : photoFilterCss);
  const bottomFadeMask = getCssBottomFadeMask(photoBottomFade);
  const photoImgFilterStyle = {
    filter: (baseFilter + shadowFilterCss).trim() || 'none',
    maskImage: bottomFadeMask,
    WebkitMaskImage: bottomFadeMask,
  };

  const stageBgStyle = mode === 'scratch'
    ? { background: foilCss, aspectRatio: `${CANVAS_W} / ${CANVAS_H}` }
    : bgColor === 'transparent'
      ? { aspectRatio: `${CANVAS_W} / ${CANVAS_H}` }
      : { background: bgColor, aspectRatio: `${CANVAS_W} / ${CANVAS_H}` };

  return (
    <div className={`draw-studio ${expanded ? 'is-expanded' : ''}`} lang={lang}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleUploadPhoto}
      />
      <input
        ref={extraPhotoInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleAddExtraPhoto}
      />

      <header className="draw-header">
        <a href={(import.meta.env.VITE_MOBILE_APP === '1' ? './index.html' : './') + '?lang=' + readStudioLang(lang)} className="draw-back">
          <ArrowLeft size={18} /> {tStudio(readStudioLang(lang), 'home')}
        </a>
        <div>
          <h1>🎨 {tStudio(readStudioLang(lang), 'draw_title')}</h1>
          <p>{my ? 'ပုံဆွဲ · ခြစ်ဆွဲ · ဓာတ်ပုံပြင်ဆင် · အလွှာများ' : 'Draw · Scratch Foil · Pro Photo & Layer Editor'}</p>
        </div>
        <div className="draw-header-actions">
          <button
            type="button"
            className="draw-back draw-expand-btn"
            aria-pressed={expanded}
            onClick={() => { setExpanded((v) => !v); setCursorPt(null); }}
            aria-label={expanded ? 'Exit full canvas' : 'Expand canvas'}
          >
            {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            type="button"
            className="draw-dl-btn"
            onClick={handleShare}
            disabled={photoPending || edgeBusy || guideMissing}
            data-testid="draw-share-btn"
            aria-label="Share drawing"
          >
            <Share2 size={16} /> {tStudio(readStudioLang(lang), 'share')}
          </button>
          <button
            type="button"
            className="draw-dl-btn"
            onClick={handleDownload}
            disabled={photoPending || edgeBusy || guideMissing}
          >
            <Download size={16} /> {tStudio(readStudioLang(lang), 'save_png')}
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
              onClick={() => {
                finishInteraction();
                setMode(m.id);
                if (m.id === 'trace') setActiveTab('photo');
                if (m.id === 'scratch') setActiveTab('brush');
                setTool('brush');
              }}
            >
              {tStudio(readStudioLang(lang), 'mode_' + m.id)}
            </button>
          ))}
        </div>

        <div className="draw-workspace">
          <div className="draw-canvas-column">
            <div className="draw-stage-wrap">
              <div
                className={`draw-stage ${mode !== 'scratch' && bgColor === 'transparent' ? 'is-checker' : ''}`}
                style={stageBgStyle}
                onWheel={handleStageWheel}
              >
                <canvas
                  ref={underlayRef}
                  width={CANVAS_W}
                  height={CANVAS_H}
                  className="draw-canvas draw-canvas-underlay"
                  aria-hidden="true"
                />
                {hasPhoto && !tracingPhoto && (
                  <div style={photoWrapStyle}>
                    {(proPreviewUrl || (needsEdge && effectiveGuide && effectiveGuide !== guideImage) || activeCutout) ? (
                      <img ref={photoImgRef} src={proPreviewUrl || effectiveGuide.src} alt="" className="draw-layer-img" style={photoImgFilterStyle} draggable={false} />
                    ) : (
                      <TraceGuide
                        key={traceArtId}
                        artId={traceArtId}
                        opacity={1}
                        my={my}
                        imgStyle={photoImgFilterStyle}
                        onLoad={(e) => {
                          const src = e.currentTarget.currentSrc || e.currentTarget.src;
                          if (origPhotoImgRef.current?.src === src) {
                            // Back on this board with the same picture: Save and Share need it again.
                            const same = origPhotoImgRef.current;
                            setGuideImage((prev) => prev || same);
                            return;
                          }
                          const clone = new Image();
                          clone.onload = () => {
                            origPhotoImgRef.current = clone;
                            setGuideImage(clone);
                          };
                          clone.src = src;
                        }}
                      />
                    )}
                  </div>
                )}
                {hasPhoto && tracingPhoto && uploadedUrl && (
                  <div style={photoWrapStyle}>
                    <img
                      ref={photoImgRef}
                      onLoad={(e) => {
                        if (e.currentTarget.src === uploadedUrl && origPhotoImgRef.current?.src !== uploadedUrl) {
                          const clone = new Image();
                          clone.onload = () => {
                            origPhotoImgRef.current = clone;
                            setGuideImage(clone);
                          };
                          clone.src = uploadedUrl;
                        }
                      }}
                      src={proPreviewUrl || (activeCutout && !needsEdge ? activeCutout.src : (needsEdge && effectiveGuide && effectiveGuide !== guideImage ? effectiveGuide.src : uploadedUrl))}
                      alt=""
                      className="draw-layer-img"
                      style={photoImgFilterStyle}
                      draggable={false}
                    />
                  </div>
                )}

                <canvas
                  ref={canvasRef}
                  width={CANVAS_W}
                  height={CANVAS_H}
                  className="draw-canvas draw-canvas-ink"
                  style={{
                    opacity: drawVisible ? drawOpacity : 0,
                    mixBlendMode: getBlendInfo(inkBlend).css,
                    zIndex: photoAboveInk ? 1 : 2,
                  }}
                />

                <canvas
                  ref={overlayRef}
                  width={CANVAS_W}
                  height={CANVAS_H}
                  className={`draw-canvas draw-canvas-top tool-${tool}`}
                  data-testid="draw-canvas"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishInteraction}
                  onPointerCancel={finishInteraction}
                  onLostPointerCapture={finishInteraction}
                  onDoubleClick={handleCanvasDoubleClick}
                  onPointerLeave={() => setCursorPt(null)}
                />

                {vignette > 0 && (
                  <div
                    aria-hidden="true"
                    className="draw-vignette-overlay"
                    style={{
                      background: `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 36%, rgba(10,12,24,${((vignette / 100) * 0.72).toFixed(3)}) 100%)`,
                    }}
                  />
                )}

                {editingTextId && (() => {
                  const activeText = objects.find((o) => o.id === editingTextId && o.type === 'text');
                  if (!activeText) return null;
                  return (
                    <div
                      className="draw-inline-text-editor"
                      role="dialog"
                      aria-label={my ? 'စာပြင်ဆင်ရန်' : 'Edit text'}
                      onPointerDown={(ev) => ev.stopPropagation()}
                    >
                      <textarea
                        ref={editInputRef}
                        rows={2}
                        className="draw-inline-textarea"
                        value={activeText.text}
                        placeholder={my ? 'စာရိုက်ထည့်ပါ...' : 'Type your text...'}
                        onChange={(ev) => setObjects((prev) => prev.map((o) =>
                          o.id === editingTextId ? { ...o, text: ev.target.value } : o))}
                        onKeyDown={(ev) => {
                          if (ev.key === 'Escape' || ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter')) {
                            ev.preventDefault();
                            setEditingTextId(null);
                          }
                        }}
                      />
                      <div className="draw-inline-text-actions">
                        <button
                          type="button"
                          className="draw-tool-btn"
                          onClick={() => {
                            removeObj(editingTextId);
                            setEditingTextId(null);
                          }}
                        >
                          <Trash2 size={14} /> {my ? 'ဖျက်' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          className="draw-inline-done"
                          onClick={() => setEditingTextId(null)}
                        >
                          <Check size={14} /> {my ? 'ပြီးပြီ' : 'Done'}
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {cursorPt && (tool === 'brush' || tool === 'erase' || tool === 'bgErase' || tool === 'bgRestore') && (
                  <span
                    aria-hidden="true"
                    className="draw-cursor-ring"
                    style={{
                      left: `${cursorPt.x}%`,
                      top: `${cursorPt.y}%`,
                      width: `${Math.max(10, (tool === 'bgErase' || tool === 'bgRestore' ? cutoutBrushSize * 2 : size) * 0.9)}px`,
                      height: `${Math.max(10, (tool === 'bgErase' || tool === 'bgRestore' ? cutoutBrushSize * 2 : size) * 0.9)}px`,
                      borderColor: tool === 'bgRestore' ? '#22c55e' : tool === 'bgErase' ? '#ef4444' : undefined,
                    }}
                  />
                )}
              </div>
            </div>

            {/* Quick Pro Toolbar */}
            <div className="draw-quickbar" role="toolbar" aria-label="Editor tools">
              <div className="draw-qgroup">
                <button type="button" className={`draw-qbtn ${tool === 'brush' ? 'is-active' : ''}`} onClick={() => { setTool('brush'); setActiveTab('brush'); }} title="Brush (B)">
                  {mode === 'scratch' ? <Sparkles size={15} /> : <Pencil size={15} />}
                  <span>{mode === 'scratch' ? (my ? 'ခြစ်' : 'Scratch') : (my ? 'ခဲတံ' : 'Brush')}</span>
                </button>
                <button type="button" className={`draw-qbtn ${tool === 'erase' ? 'is-active' : ''}`} onClick={() => setTool('erase')} title="Eraser (E)">
                  <Eraser size={15} />
                  <span>{my ? 'ဖျက်' : 'Erase'}</span>
                </button>
                <button type="button" className={`draw-qbtn ${tool === 'movePhoto' ? 'is-active' : ''}`} onClick={() => { setTool('movePhoto'); setActiveTab('photo'); }} title="Move Photo (V)">
                  <Move size={15} />
                  <span>{my ? 'ရွှေ့' : 'Move'}</span>
                </button>
                <button type="button" className={`draw-qbtn ${tool === 'shape' ? 'is-active' : ''}`} onClick={() => { setTool('shape'); setActiveTab('design'); }} title="Shapes (U)">
                  <Shapes size={15} />
                  <span>{my ? 'ပုံ' : 'Shape'}</span>
                </button>
                <button type="button" className={`draw-qbtn ${tool === 'text' ? 'is-active' : ''}`} onClick={() => { setTool('text'); setActiveTab('design'); }} title="Text (T)">
                  <Type size={15} />
                  <span>{my ? 'စာ' : 'Text'}</span>
                </button>
                <button type="button" className={`draw-qbtn ${tool === 'eyedropper' ? 'is-active' : ''}`} onClick={() => setTool('eyedropper')} title="Color Picker (I)">
                  <Pipette size={15} />
                  <span>{my ? 'ကူး' : 'Pick'}</span>
                </button>
                <button type="button" className={`draw-qbtn ${tool === 'heal' ? 'is-active' : ''}`} onClick={() => setTool('heal')} title="Spot Healing Brush">
                  <Bandage size={15} />
                  <span>{my ? 'ပြင်' : 'Heal'}</span>
                </button>
              </div>
              <span className="draw-qsep" aria-hidden="true" />
              <div className="draw-qgroup draw-qactions">
                <button type="button" className="draw-qbtn" onClick={handleUndo} title="Undo (Ctrl+Z)">
                  <RotateCcw size={15} />
                  <span>{my ? 'နောက်ပြန်' : 'Undo'}</span>
                </button>
                <button type="button" className="draw-qbtn" onClick={handleRedo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
                  <Redo2 size={15} />
                  <span>{my ? 'ရှေ့ပြန်' : 'Redo'}</span>
                </button>
                <button type="button" className="draw-qbtn" onClick={clearDrawing} title="Clear">
                  <Trash2 size={15} />
                  <span>{my ? 'ရှင်း' : 'Clear'}</span>
                </button>
                <button type="button" className={`draw-qbtn ${savedToast ? 'is-active' : ''}`} onClick={handleManualSave} data-testid="draw-save-btn" title="Save draft">
                  {savedToast ? <Check size={15} /> : <Save size={15} />}
                  <span>{savedToast ? (my ? 'သိမ်းပြီး' : 'Saved') : (my ? 'သိမ်း' : 'Save')}</span>
                </button>
              </div>
            </div>

            {statusNote && <p className="draw-status-pill" role="status">{statusNote}</p>}
            {edgeBusy && <p className="draw-status-pill" role="status">{my ? 'ပုံ Filter ပြောင်းနေသည်...' : 'Applying on-device art filter…'}</p>}
            {unsaved && <p role="alert" className="draw-status-warn">{my ? 'ပုံကို မသိမ်းနိုင်ပါ။ PNG ဒေါင်းလုဒ်လုပ်ပါ။' : 'Not saved on this device. Download a PNG before leaving.'}</p>}
            {photoError && <p role="alert" className="draw-status-warn">{my ? 'ဓာတ်ပုံဖွင့်မရပါ။ အခြားပုံ ရွေးပါ။' : 'Could not open this photo. Choose another image.'}</p>}
            {mode === 'trace' && tracingPhoto && !uploadedUrl && (
              <p role="status" className="draw-autosave-note">{my ? 'ကိုယ်ပိုင်ဓာတ်ပုံကို ပြန်ရွေးပါ။' : 'Tracing draft restored. Upload the photo again to see it underneath.'}</p>
            )}
          </div>

          {/* Right/Bottom Tabbed Pro Inspector */}
          <aside className="draw-inspector" aria-label="Design inspector">
            <div className="draw-inspector-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={activeTab === 'brush'} className={activeTab === 'brush' ? 'is-active' : ''} onClick={() => setActiveTab('brush')}>
                <Palette size={15} /> {my ? 'စုတ်တံ' : 'Brush'}
              </button>
              <button type="button" role="tab" aria-selected={activeTab === 'photo'} className={activeTab === 'photo' ? 'is-active' : ''} onClick={() => setActiveTab('photo')}>
                <ImageIcon size={15} /> {my ? 'ဓာတ်ပုံ' : 'Photo'}
              </button>
              <button type="button" role="tab" aria-selected={activeTab === 'adjust'} className={activeTab === 'adjust' ? 'is-active' : ''} onClick={() => setActiveTab('adjust')}>
                <SlidersHorizontal size={15} /> {my ? 'Filter' : 'Adjust'}
              </button>
              <button type="button" role="tab" aria-selected={activeTab === 'design'} className={activeTab === 'design' ? 'is-active' : ''} onClick={() => setActiveTab('design')}>
                <Shapes size={15} /> {my ? 'စာ/ပုံ' : 'Design'}
              </button>
              <button type="button" role="tab" aria-selected={activeTab === 'layers'} className={activeTab === 'layers' ? 'is-active' : ''} onClick={() => setActiveTab('layers')}>
                <Layers size={15} /> {my ? 'အလွှာ' : 'Layers'}
              </button>
            </div>

            <div className="draw-inspector-body">
              {/* TAB 1: BRUSH / FOIL */}
              {activeTab === 'brush' && (
                <div className="draw-panel">
                  {mode === 'scratch' ? (
                    <>
                      <p className="draw-panel-label">{my ? 'သက်တံအရောင်ပြား' : 'Foil Theme'}</p>
                      <div className="draw-row">
                        {FOIL_THEMES.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            className={`draw-foil-chip ${foilTheme === t.id ? 'is-active' : ''}`}
                            style={{ background: `linear-gradient(135deg, ${t.stops.join(', ')})` }}
                            onClick={() => { setFoilTheme(t.id); setTool('brush'); }}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="draw-row draw-brushes" role="radiogroup" aria-label="Brush style">
                        {BRUSH_TOOLS.map((bt) => (
                          <button
                            key={bt.id}
                            type="button"
                            role="radio"
                            aria-checked={!erasing && brush === bt.id}
                            className={`draw-brush-btn ${!erasing && brush === bt.id ? 'is-active' : ''}`}
                            onClick={() => { setBrush(bt.id); setTool('brush'); }}
                            data-testid={`draw-brush-${bt.id}`}
                          >
                            <span aria-hidden="true">{bt.icon}</span> {my ? bt.my : bt.en}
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
                            onClick={() => { setColor(hex); setTool('brush'); }}
                          />
                        ))}
                        <label className="draw-color-picker" title="Custom color">
                          +
                          <input
                            type="color"
                            value={color}
                            onChange={(e) => { setColor(e.target.value); setTool('brush'); }}
                          />
                        </label>
                      </div>
                    </>
                  )}

                  <label className="draw-slider-row">
                    <span>{my ? 'အရွယ်အစား' : 'Brush Size'}</span>
                    <input type="range" min="3" max="64" value={size} onChange={(e) => setSize(Number(e.target.value))} />
                    <b>{size}px</b>
                  </label>
                  <label className="draw-slider-row">
                    <span>{my ? 'ထင်ရှားမှု' : 'Opacity'}</span>
                    <input type="range" min="0.1" max="1" step="0.05" value={brushOpacity} onChange={(e) => setBrushOpacity(Number(e.target.value))} />
                    <b>{Math.round(brushOpacity * 100)}%</b>
                  </label>

                  <div className="draw-panel-divider" />
                  <button type="button" className="draw-primary-wide" onClick={() => fileInputRef.current?.click()}>
                    <ImageIcon size={16} /> {my ? 'ဓာတ်ပုံတင်ပြီး ပြင်ဆင်မယ်' : 'Upload & Edit Photo'}
                  </button>
                </div>
              )}

              {/* TAB 2: PHOTO TRANSFORM */}
              {activeTab === 'photo' && (
                <div className="draw-panel">
                  <div className="draw-btn-grid">
                    <button type="button" className="draw-primary-wide" onClick={() => fileInputRef.current?.click()}>
                      <ImageIcon size={16} /> {my ? 'ဓာတ်ပုံ တင်မယ်' : 'Upload Photo'}
                    </button>
                    <button
                      type="button"
                      className="draw-primary-wide"
                      disabled={photoPending}
                      onClick={() => takePhoto((file) => void handleUploadPhoto({ target: { files: [file] } }))}
                      data-testid="draw-take-photo-btn"
                    >
                      <Camera size={16} /> {tStudio(readStudioLang(lang), 'cam_take')}
                    </button>
                    <button type="button" className="draw-primary-wide" disabled={photoPending} onClick={openDuplicate} data-testid="draw-duplicate-btn">
                      <Copy size={16} /> {tStudio(readStudioLang(lang), 'dup_title')}
                    </button>
                  </div>
                  <select
                    className="draw-select"
                    value={traceArtId}
                    disabled={photoPending}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__upload__') {
                        fileInputRef.current?.click();
                        return;
                      }
                      finishInteraction();
                      setSelectedObjId(null);
                      origPhotoImgRef.current = null;
                      cutoutWorkRef.current = null;
                      setCutoutCache({ src: null, img: null });
                      setEdgeCache({ src: null, style: null, img: null });
                      setProPreviewUrl('');
                      setGuideImage(null);
                      setActivePreset('original');
                      setPhotoMask('none');
                      setTraceArtId(val);
                      setMode('trace');
                      setShowOverlayPhoto(true);
                      setPhotoTransform({ ...DEFAULT_PHOTO_TRANSFORM });
                    }}
                    aria-label="Pick Trendy picture"
                  >
                    {(uploadedUrl || traceArtId === 'photo') && (
                      <option value="photo">{my ? 'ကိုယ်ပိုင်ဓာတ်ပုံ' : 'My uploaded photo'}</option>
                    )}
                    <option value="__upload__">{my ? '+ ကိုယ်ပိုင်ဓာတ်ပုံ ရွေးမယ်…' : '+ Upload my own photo…'}</option>
                    {PICTURES.map((p) => (
                      <option key={p.artId} value={p.artId}>{my ? p.my : p.en}</option>
                    ))}
                  </select>

                  <div className="draw-btn-grid cols-3">
                    <button type="button" className={`draw-tool-btn ${tool === 'movePhoto' ? 'is-active' : ''}`} onClick={() => setTool('movePhoto')}>
                      <Move size={14} /> {my ? 'ဆွဲရွှေ့' : 'Move'}
                    </button>
                    <button type="button" className={`draw-tool-btn ${photoTransform.fit === 'contain' ? 'is-active' : ''}`} onClick={() => setPhotoTransform((p) => ({ ...p, fit: 'contain', x: 0, y: 0, scale: 1 }))}>
                      {my ? 'အပြည့်ပြ' : 'Fit'}
                    </button>
                    <button type="button" className={`draw-tool-btn ${photoTransform.fit === 'cover' ? 'is-active' : ''}`} onClick={() => setPhotoTransform((p) => ({ ...p, fit: 'cover', x: 0, y: 0, scale: 1 }))}>
                      {my ? 'ဘောင်ပြည့်' : 'Fill'}
                    </button>
                  </div>

                  <div className="draw-btn-grid cols-4">
                    <button type="button" className="draw-tool-btn" onClick={() => setPhotoTransform((p) => clampTransform({ ...p, rotation: p.rotation - 90 < -180 ? p.rotation + 270 : p.rotation - 90 }))} title="Rotate -90°">
                      <RotateCcw size={14} /> -90°
                    </button>
                    <button type="button" className="draw-tool-btn" onClick={() => setPhotoTransform((p) => clampTransform({ ...p, rotation: p.rotation + 90 > 180 ? p.rotation - 270 : p.rotation + 90 }))} title="Rotate +90°">
                      <RotateCw size={14} /> +90°
                    </button>
                    <button type="button" className={`draw-tool-btn ${photoTransform.flipX ? 'is-active' : ''}`} onClick={() => setPhotoTransform((p) => ({ ...p, flipX: !p.flipX }))} title="Flip horizontal">
                      <FlipHorizontal2 size={14} />
                    </button>
                    <button type="button" className={`draw-tool-btn ${photoTransform.flipY ? 'is-active' : ''}`} onClick={() => setPhotoTransform((p) => ({ ...p, flipY: !p.flipY }))} title="Flip vertical">
                      <FlipVertical2 size={14} />
                    </button>
                  </div>

                  <label className="draw-slider-row">
                    <span>{my ? 'အကြီး/သေး' : 'Zoom'}</span>
                    <input type="range" min="0.2" max="4" step="0.05" value={photoTransform.scale} onChange={(e) => setPhotoTransform((p) => clampTransform({ ...p, scale: Number(e.target.value) }))} />
                    <b>{Math.round(photoTransform.scale * 100)}%</b>
                  </label>
                  <label className="draw-slider-row">
                    <span>{my ? 'လှည့်ရန်' : 'Rotate'}</span>
                    <input type="range" min="-180" max="180" step="1" value={photoTransform.rotation} onChange={(e) => setPhotoTransform((p) => clampTransform({ ...p, rotation: Number(e.target.value) }))} />
                    <b>{Math.round(photoTransform.rotation)}°</b>
                  </label>
                  <label className="draw-slider-row">
                    <span>{my ? 'ထင်ရှားမှု' : 'Opacity'}</span>
                    <input type="range" min="0.05" max="1" step="0.05" value={traceOpacity} onChange={(e) => setTraceOpacity(Number(e.target.value))} />
                    <b>{Math.round(traceOpacity * 100)}%</b>
                  </label>

                  <div className="draw-inline-row">
                    <span>{my ? 'Blend Mode' : 'Blend'}</span>
                    <select className="draw-select" value={photoBlend} onChange={(e) => setPhotoBlend(e.target.value)}>
                      {BLEND_MODES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                    </select>
                  </div>

                  <label className="draw-slider-row">
                    <span>{my ? 'အရိပ် (Shadow)' : 'Drop Shadow'}</span>
                    <input
                      type="range"
                      min="0"
                      max="40"
                      value={selectedObj?.type === 'photo' ? (selectedObj.shadowBlur || 0) : photoShadow}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (selectedObj?.type === 'photo') updateSelectedObj({ shadowBlur: v });
                        else setPhotoShadow(v);
                      }}
                    />
                    <b>{selectedObj?.type === 'photo' ? (selectedObj.shadowBlur || 0) : photoShadow}px</b>
                  </label>

                  <label className="draw-slider-row">
                    <span>{my ? 'အောက်ခြေမှိန်' : 'Bottom Fade'}</span>
                    <input
                      type="range"
                      min="0"
                      max="60"
                      value={selectedObj?.type === 'photo' ? (selectedObj.bottomFade || 0) : photoBottomFade}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (selectedObj?.type === 'photo') updateSelectedObj({ bottomFade: v });
                        else setPhotoBottomFade(v);
                      }}
                    />
                    <b>{selectedObj?.type === 'photo' ? (selectedObj.bottomFade || 0) : photoBottomFade}%</b>
                  </label>

                  <div className="draw-btn-grid cols-3">
                    <button type="button" className="draw-tool-btn" onClick={() => setShowOverlayPhoto((v) => !v)}>
                      {showOverlayPhoto ? <EyeOff size={14} /> : <Eye size={14} />}
                      {showOverlayPhoto ? (my ? 'ဖျောက်' : 'Hide') : (my ? 'ပြ' : 'Show')}
                    </button>
                    <button type="button" className="draw-tool-btn" onClick={() => { cutoutWorkRef.current = null; setPhotoTransform({ ...DEFAULT_PHOTO_TRANSFORM }); setTraceOpacity(1); setPhotoMask('none'); setPhotoShadow(0); setPhotoBottomFade(0); setCutoutCache({ src: null, img: null }); }}>
                      {my ? 'ပြန်စ' : 'Reset'}
                    </button>
                    {uploadedUrl && (
                      <button
                        type="button"
                        className="draw-tool-btn"
                        onClick={() => {
                          cutoutWorkRef.current = null;
                          origPhotoImgRef.current = null;
                          setGuideImage(null);
                          setSelectedObjId(null);
                          setUploadedUrl('');
                          setTraceArtId(PICTURES[0].artId);
                          setActivePreset('original');
                          setCutoutCache({ src: null, img: null });
                          setProPreviewUrl('');
                          setPhotoMask('none');
                          if (bgColor === 'transparent') setBgColor('#ffffff');
                        }}
                      >
                        {my ? 'ပုံဖယ်' : 'Remove'}
                      </button>
                    )}
                  </div>

                  <div className="draw-panel-divider" />
                  <p className="draw-panel-label">
                    {my ? 'AI နောက်ခံဖယ်ရှား (Offline Cutout)' : 'AI Background Removal'}
                    {selectedObj?.type === 'photo'
                      ? ` · ${selectedObj.name}`
                      : (my ? ' · ပင်မပုံ' : ' · Main Photo')}
                  </p>
                  <button type="button" className="draw-primary-wide draw-ai-cutout-btn" disabled={cutoutBusy} onClick={handleAiRemoveBg}>
                    <Sparkles size={15} /> {cutoutBusy ? (my ? 'ဖယ်ရှားနေသည်…' : 'Cutting…') : (my ? 'AI လူပုံ နောက်ခံဖယ် (Offline)' : 'AI Person Cutout (Offline)')}
                  </button>
                  <label className="draw-slider-row">
                    <span>{my ? 'အစွန်းနူးညံ့' : 'Edge Soft'}</span>
                    <input type="range" min="5" max="60" value={bgSoftness} onChange={(e) => setBgSoftness(Number(e.target.value))} />
                    <b>{bgSoftness}%</b>
                  </label>
                  <label className="draw-slider-row">
                    <span>{my ? 'Sensitivity' : 'Tolerance'}</span>
                    <input type="range" min="10" max="110" value={bgTolerance} onChange={(e) => setBgTolerance(Number(e.target.value))} />
                    <b>{bgTolerance}</b>
                  </label>
                  <div className="draw-btn-grid cols-2">
                    <button type="button" className="draw-tool-btn" disabled={cutoutBusy} onClick={handleRemoveBg}>
                      <Scissors size={14} /> {my ? 'အဖြူ/တစ်ရောင် BG' : 'Solid / White BG'}
                    </button>
                    <button type="button" className="draw-tool-btn" onClick={handleRestoreCutout}>
                      <RotateCcw size={14} /> {my ? 'မူရင်းပြန်ထား' : 'Restore Original'}
                    </button>
                  </div>
                  <p className="draw-panel-label">{my ? 'လက်ဖြင့် အစွန်းသန့်စင် (Touch-up)' : 'Clean Up Stains & Edges'}</p>
                  <div className="draw-btn-grid cols-3">
                    <button type="button" className={`draw-tool-btn ${tool === 'wand' ? 'is-active' : ''}`} onClick={() => setTool('wand')}>
                      <Wand2 size={14} /> {my ? 'Wand' : 'Wand'}
                    </button>
                    <button type="button" className={`draw-tool-btn ${tool === 'bgErase' ? 'is-active' : ''}`} onClick={() => setTool('bgErase')}>
                      <Eraser size={14} /> {my ? 'BG ဖျက်' : 'BG Erase'}
                    </button>
                    <button type="button" className={`draw-tool-btn ${tool === 'bgRestore' ? 'is-active' : ''}`} onClick={() => setTool('bgRestore')}>
                      <RotateCcw size={14} /> {my ? 'ပြန်ဖော်' : 'Restore'}
                    </button>
                  </div>
                  {(tool === 'bgErase' || tool === 'bgRestore') && (
                    <label className="draw-slider-row">
                      <span>{my ? 'စုတ်တံအရွယ်' : 'Cutout Brush'}</span>
                      <input type="range" min="10" max="90" value={cutoutBrushSize} onChange={(e) => setCutoutBrushSize(Number(e.target.value))} />
                      <b>{cutoutBrushSize}px</b>
                    </label>
                  )}
                  <div className="draw-btn-grid cols-2">
                    <button type="button" className="draw-tool-btn" onClick={() => extraPhotoInputRef.current?.click()}>
                      <ImageIcon size={14} /> {my ? '+ ပုံထပ်တင်' : '+ Add Photo Layer'}
                    </button>
                    <button type="button" className="draw-tool-btn" onClick={() => setBgColor((c) => (c === 'transparent' ? '#ffffff' : 'transparent'))}>
                      {bgColor === 'transparent' ? (my ? 'အဖြူနောက်ခံ' : 'White BG') : (my ? 'အကွက်ကျားပြ' : 'Show Checker')}
                    </button>
                  </div>
                  <p className="draw-panel-note">
                    {my
                      ? '💡 သဘာဝနောက်ခံ (သစ်ပင်/အခန်း/ဆိုင်) အတွက် ✨ AI Cutout သုံးပါ။ အစွန်းကျန်လျှင် Wand သို့ BG Erase / Restore ဖြင့် ချောအောင် ညှိနိုင်သည်။'
                      : '💡 Use AI Person Cutout for natural photos (trees, rooms, cafés). Fine-tune hair or stains with Wand, BG Erase & Restore. Solid/White BG works best on flat studio backdrops.'}
                  </p>

                  <p className="draw-panel-label">{my ? 'Layer Mask (ပုံဖြတ်ဘောင်)' : 'Clipping Mask'}</p>
                  <div className="draw-preset-grid">
                    {MASK_OPTIONS.map((m) => {
                      const activeMask = selectedObj?.type === 'photo' ? (selectedObj.mask || 'none') : photoMask;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className={`draw-preset-chip ${activeMask === m.id ? 'is-active' : ''}`}
                          onClick={() => {
                            if (selectedObj?.type === 'photo') updateSelectedObj({ mask: m.id });
                            else setPhotoMask(m.id);
                          }}
                        >
                          {my ? m.my : m.en}
                        </button>
                      );
                    })}
                  </div>

                  {selectedObj?.type === 'photo' && (
                    <>
                      <div className="draw-panel-divider" />
                      <p className="draw-panel-label">{my ? 'ရွေးထားသော ဓာတ်ပုံအလွှာ' : `Selected Photo · ${selectedObj.name}`}</p>
                      <label className="draw-slider-row">
                        <span>{my ? 'အကြီး/သေး' : 'Scale'}</span>
                        <input type="range" min="0.2" max="3" step="0.05" value={selectedObj.scale || 1} onChange={(e) => updateSelectedObj({ scale: Number(e.target.value) })} />
                        <b>{Math.round((selectedObj.scale || 1) * 100)}%</b>
                      </label>
                      <label className="draw-slider-row">
                        <span>{my ? 'လှည့်' : 'Rotate'}</span>
                        <input type="range" min="-180" max="180" value={selectedObj.rotation || 0} onChange={(e) => updateSelectedObj({ rotation: Number(e.target.value) })} />
                        <b>{selectedObj.rotation || 0}°</b>
                      </label>
                      <label className="draw-slider-row">
                        <span>{my ? 'ထင်ရှားမှု' : 'Opacity'}</span>
                        <input type="range" min="0.05" max="1" step="0.05" value={selectedObj.opacity ?? 1} onChange={(e) => updateSelectedObj({ opacity: Number(e.target.value) })} />
                        <b>{Math.round((selectedObj.opacity ?? 1) * 100)}%</b>
                      </label>
                      <div className="draw-inline-row">
                        <span>{my ? 'Blend' : 'Blend'}</span>
                        <select className="draw-select" value={selectedObj.blendMode || 'normal'} onChange={(e) => updateSelectedObj({ blendMode: e.target.value })}>
                          {BLEND_MODES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                        </select>
                      </div>
                      <div className="draw-btn-grid cols-4">
                        <button type="button" className={`draw-tool-btn ${selectedObj.flipX ? 'is-active' : ''}`} onClick={() => updateSelectedObj({ flipX: !selectedObj.flipX })} title="Flip horizontal">
                          <FlipHorizontal2 size={14} />
                        </button>
                        <button type="button" className={`draw-tool-btn ${selectedObj.flipY ? 'is-active' : ''}`} onClick={() => updateSelectedObj({ flipY: !selectedObj.flipY })} title="Flip vertical">
                          <FlipVertical2 size={14} />
                        </button>
                        <button type="button" className="draw-tool-btn" onClick={() => updateSelectedObj({ _img: selectedObj._origImg || selectedObj._img, mask: 'none' })} title="Restore original photo">
                          <RotateCcw size={14} />
                        </button>
                        <button type="button" className="draw-tool-btn" onClick={() => removeObj(selectedObj.id)} title="Delete layer">
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="draw-btn-grid cols-2">
                        <button
                          type="button"
                          className={`draw-tool-btn ${selectedObj.behindMain ? 'is-active' : ''}`}
                          onClick={() => moveObjLayer(selectedObj.id, selectedObj.behindMain ? 'above' : 'behind')}
                        >
                          <Layers size={14} /> {selectedObj.behindMain ? (my ? 'အပေါ်သို့ပို့' : 'Bring Above') : (my ? 'နောက်ခံသို့ပို့' : 'Send Behind')}
                        </button>
                        <button
                          type="button"
                          className="draw-tool-btn"
                          onClick={() => {
                            const rect = fitImageRect(selectedObj.w || 300, selectedObj.h || 300, CANVAS_W, CANVAS_H, 'cover');
                            const fillScale = Math.max(rect.w / Math.max(1, selectedObj.w || 300), rect.h / Math.max(1, selectedObj.h || 300));
                            updateSelectedObj({ x: CANVAS_W / 2, y: CANVAS_H / 2, scale: Number(fillScale.toFixed(2)), rotation: 0 });
                            flashNote(my ? '✓ Canvas အပြည့်ချိန်ပြီး' : '✓ Fitted layer to fill canvas');
                          }}
                        >
                          <Maximize2 size={14} /> {my ? 'အပြည့်ချိန်' : 'Fill Canvas'}
                        </button>
                      </div>
                    </>
                  )}
                  <p className="draw-panel-note">
                    {my ? '🔒 ဓာတ်ပုံများကို ဖုန်း/စက်ထဲတွင်သာ ပြင်ဆင်ပါသည်။ ဆာဗာသို့ မတင်ပါ။' : '🔒 Edited 100% on-device — photos never leave your phone or computer.'}
                  </p>
                </div>
              )}

              {/* TAB 3: ADJUST & FILTERS */}
              {activeTab === 'adjust' && (
                <div className="draw-panel">
                  {!(hasPhoto && effectiveGuide?.naturalWidth) && (
                    <button type="button" className="draw-primary-wide" onClick={() => fileInputRef.current?.click()}>
                      <ImageIcon size={15} /> {my ? 'ဓာတ်ပုံ အရင်တင်ပါ (Filter စမ်းရန်)' : 'Upload a Photo First to Edit Filters'}
                    </button>
                  )}
                  <button type="button" className="draw-primary-wide draw-ai-cutout-btn" onClick={handleAutoEnhance}>
                    <Sparkles size={15} /> {my ? '1-Tap Auto-Enhance (အလင်းအလိုအလျောက်)' : 'Auto-Enhance Lighting (1-Tap)'}
                  </button>
                  <p className="draw-panel-label">{my ? '1-Tap Filter များ' : 'Presets & Art Filters'}</p>
                  <div className="draw-preset-grid">
                    {FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={`draw-preset-chip ${activePreset === preset.id ? 'is-active' : ''}`}
                        onClick={() => {
                          if (!guideImage?.naturalWidth && mode === 'trace' && tracingPhoto && !uploadedUrl) {
                            flashNote(my ? 'ဓာတ်ပုံ အရင်တင်ပါ' : 'Upload a photo first to see filters!');
                            return;
                          }
                          if (mode !== 'trace') setMode('trace');
                          setShowOverlayPhoto(true);
                          applyPreset(preset);
                        }}
                      >
                        {my ? preset.my : preset.en}
                      </button>
                    ))}
                  </div>

                  <div className="draw-panel-divider" />
                  {ADJUST_SLIDERS.map((s) => (
                    <label className="draw-slider-row" key={s.key}>
                      <span>{my ? s.my : s.en}</span>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        step={s.step || 1}
                        value={photoAdjust[s.key]}
                        onChange={(e) => {
                          setActivePreset('custom');
                          setPhotoAdjust((prev) => ({ ...prev, [s.key]: Number(e.target.value) }));
                        }}
                      />
                      <b>{photoAdjust[s.key]}{s.unit}</b>
                    </label>
                  ))}

                  <label className="draw-slider-row">
                    <span>{my ? 'ဘောင်မှောင်' : 'Vignette'}</span>
                    <input type="range" min="0" max="100" value={vignette} onChange={(e) => setVignette(Number(e.target.value))} />
                    <b>{vignette}%</b>
                  </label>

                  <button
                    type="button"
                    className="draw-tool-btn"
                    onClick={() => {
                      setActivePreset('original');
                      setPhotoAdjust({ ...DEFAULT_ADJUSTMENTS });
                      setVignette(0);
                      setProColor({
                        ...DEFAULT_PRO_COLOR,
                        hsl: Object.fromEntries(HSL_BANDS.map((b) => [b.id, { hue: 0, sat: 0 }])),
                      });
                    }}
                  >
                    <RotateCcw size={14} /> {my ? 'အလင်း/အရောင် ပြန်စ' : 'Reset Adjustments'}
                  </button>

                  <details className="draw-pro-details">
                    <summary>{my ? '⚡ Pro Color: Levels · Curves · HSL · CMYK' : '⚡ Pro Color: Levels · Curves · HSL · CMYK'}</summary>
                    <div className="draw-panel" style={{ marginTop: 10 }}>
                      <p className="draw-panel-label">Levels</p>
                      <label className="draw-slider-row">
                        <span>Black</span>
                        <input type="range" min="0" max="100" value={proColor.blackPoint} onChange={(e) => setProColor((p) => ({ ...p, blackPoint: Number(e.target.value) }))} />
                        <b>{proColor.blackPoint}</b>
                      </label>
                      <label className="draw-slider-row">
                        <span>Midtone</span>
                        <input type="range" min="0.4" max="2.2" step="0.05" value={proColor.midtone} onChange={(e) => setProColor((p) => ({ ...p, midtone: Number(e.target.value) }))} />
                        <b>{proColor.midtone.toFixed(2)}</b>
                      </label>
                      <label className="draw-slider-row">
                        <span>White</span>
                        <input type="range" min="155" max="255" value={proColor.whitePoint} onChange={(e) => setProColor((p) => ({ ...p, whitePoint: Number(e.target.value) }))} />
                        <b>{proColor.whitePoint}</b>
                      </label>

                      <p className="draw-panel-label">Tone Curve</p>
                      <label className="draw-slider-row">
                        <span>Shadows</span>
                        <input type="range" min="-50" max="50" value={proColor.curveShadows} onChange={(e) => setProColor((p) => ({ ...p, curveShadows: Number(e.target.value) }))} />
                        <b>{proColor.curveShadows}</b>
                      </label>
                      <label className="draw-slider-row">
                        <span>Highlights</span>
                        <input type="range" min="-50" max="50" value={proColor.curveHighlights} onChange={(e) => setProColor((p) => ({ ...p, curveHighlights: Number(e.target.value) }))} />
                        <b>{proColor.curveHighlights}</b>
                      </label>

                      <p className="draw-panel-label">HSL Color Mixer</p>
                      <div className="draw-hsl-bands">
                        {HSL_BANDS.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            className={`draw-hsl-dot ${activeHslBand === b.id ? 'is-active' : ''}`}
                            style={{ background: b.color }}
                            title={b.label}
                            onClick={() => setActiveHslBand(b.id)}
                          />
                        ))}
                      </div>
                      <label className="draw-slider-row">
                        <span>{activeHslBand} Hue</span>
                        <input
                          type="range"
                          min="-60"
                          max="60"
                          value={proColor.hsl[activeHslBand]?.hue || 0}
                          onChange={(e) => setProColor((p) => ({
                            ...p,
                            hsl: { ...p.hsl, [activeHslBand]: { ...p.hsl[activeHslBand], hue: Number(e.target.value) } },
                          }))}
                        />
                        <b>{proColor.hsl[activeHslBand]?.hue || 0}°</b>
                      </label>
                      <label className="draw-slider-row">
                        <span>{activeHslBand} Sat</span>
                        <input
                          type="range"
                          min="-100"
                          max="100"
                          value={proColor.hsl[activeHslBand]?.sat || 0}
                          onChange={(e) => setProColor((p) => ({
                            ...p,
                            hsl: { ...p.hsl, [activeHslBand]: { ...p.hsl[activeHslBand], sat: Number(e.target.value) } },
                          }))}
                        />
                        <b>{proColor.hsl[activeHslBand]?.sat || 0}%</b>
                      </label>

                      <div className="draw-panel-divider" />
                      <label className="draw-check">
                        <input type="checkbox" checked={proColor.cmykProof} onChange={(e) => setProColor((p) => ({ ...p, cmykProof: e.target.checked }))} />
                        {my ? 'CMYK ပုံနှိပ်အရောင် ကြိုကြည့်' : 'CMYK Print Soft-Proof'}
                      </label>
                      <button type="button" className="draw-tool-btn" onClick={handleExportCmykPlates}>
                        <Download size={14} /> {my ? 'CMYK 4-Plate Sheet ထုတ်မယ်' : 'Export CMYK 4-Plate Sheet'}
                      </button>
                    </div>
                  </details>
                </div>
              )}

              {/* TAB 4: TEXT & SHAPES */}
              {activeTab === 'design' && (
                <div className="draw-panel">
                  <div className="draw-btn-grid cols-2">
                    <button type="button" className="draw-primary-wide" onClick={() => addTextLayer()}>
                      <Type size={15} /> {my ? '+ စာထည့်မယ်' : '+ Add Text'}
                    </button>
                    <button type="button" className={`draw-tool-btn ${tool === 'shape' ? 'is-active' : ''}`} onClick={() => setTool('shape')}>
                      <Shapes size={15} /> {my ? 'ပုံသဏ္ဌာန်ဆွဲ' : 'Draw Shape'}
                    </button>
                  </div>

                  <p className="draw-panel-label">{my ? 'ပုံသဏ္ဌာန်များ' : 'Shapes'}</p>
                  <div className="draw-preset-grid">
                    {SHAPE_TOOLS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        className={`draw-preset-chip ${tool === 'shape' && shapeKind === st.id ? 'is-active' : ''}`}
                        onClick={() => { setShapeKind(st.id); setTool('shape'); }}
                      >
                        <span aria-hidden="true">{st.icon}</span> {my ? st.my : st.en}
                      </button>
                    ))}
                  </div>
                  <div className="draw-inline-row">
                    <label className="draw-check">
                      <input type="checkbox" checked={shapeFillOn} onChange={(e) => setShapeFillOn(e.target.checked)} />
                      {my ? 'အရောင်ဖြည့်' : 'Fill Shape'}
                    </label>
                    {shapeFillOn && (
                      <input type="color" value={shapeFill} onChange={(e) => setShapeFill(e.target.value)} aria-label="Shape fill color" />
                    )}
                  </div>
                  <label className="draw-slider-row">
                    <span>{my ? 'မျဉ်းအထူ' : 'Stroke'}</span>
                    <input type="range" min="1" max="24" value={shapeStrokeWidth} onChange={(e) => setShapeStrokeWidth(Number(e.target.value))} />
                    <b>{shapeStrokeWidth}px</b>
                  </label>
                  <label className="draw-slider-row">
                    <span>{my ? 'ထင်ရှားမှု' : 'Opacity'}</span>
                    <input type="range" min="0.1" max="1" step="0.05" value={shapeOpacity} onChange={(e) => setShapeOpacity(Number(e.target.value))} />
                    <b>{Math.round(shapeOpacity * 100)}%</b>
                  </label>

                  {selectedObj?.type === 'text' && (
                    <>
                      <div className="draw-panel-divider" />
                      <p className="draw-panel-label">{my ? 'ရွေးထားသော စာပြင်ရန်' : 'Selected Text'}</p>
                      <textarea
                        rows={2}
                        className="draw-textarea"
                        value={selectedObj.text}
                        onChange={(e) => updateSelectedObj({ text: e.target.value })}
                        aria-label="Text content"
                      />
                      <div className="draw-inline-row">
                        <select className="draw-select" value={selectedObj.font} onChange={(e) => updateSelectedObj({ font: e.target.value })}>
                          {FONT_OPTIONS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                        </select>
                        <button type="button" className={`draw-tool-btn ${selectedObj.bold ? 'is-active' : ''}`} onClick={() => updateSelectedObj({ bold: !selectedObj.bold })}>
                          <b>B</b>
                        </button>
                      </div>
                      <label className="draw-slider-row">
                        <span>{my ? 'စာလုံးအရွယ်' : 'Size'}</span>
                        <input type="range" min="14" max="140" value={selectedObj.fontSize} onChange={(e) => updateSelectedObj({ fontSize: Number(e.target.value) })} />
                        <b>{selectedObj.fontSize}</b>
                      </label>
                      <label className="draw-slider-row">
                        <span>{my ? 'လှည့်ရန်' : 'Rotate'}</span>
                        <input type="range" min="-180" max="180" value={selectedObj.rotation || 0} onChange={(e) => updateSelectedObj({ rotation: Number(e.target.value) })} />
                        <b>{selectedObj.rotation || 0}°</b>
                      </label>
                      <div className="draw-color-trio">
                        <label>
                          {my ? 'စာ' : 'Text'}
                          <input type="color" value={selectedObj.color} onChange={(e) => updateSelectedObj({ color: e.target.value })} />
                        </label>
                        <label>
                          {my ? 'ဘောင်' : 'Outline'}
                          <input type="color" value={selectedObj.outline || '#ffffff'} onChange={(e) => updateSelectedObj({ outline: e.target.value })} />
                        </label>
                        <label>
                          {my ? 'နောက်ခံ' : 'Pill'}
                          <input type="color" value={selectedObj.bg || '#ffd166'} onChange={(e) => updateSelectedObj({ bg: e.target.value })} />
                        </label>
                        <button type="button" className="draw-tool-btn" onClick={() => updateSelectedObj({ bg: '', outline: '' })}>
                          {my ? 'ရှင်း' : 'Plain'}
                        </button>
                      </div>
                      <div className="draw-btn-grid cols-3">
                        <button type="button" className="draw-tool-btn is-active" onClick={() => setEditingTextId(selectedObj.id)}>
                          <Type size={14} /> {my ? 'ပြင်မယ်' : 'Edit'}
                        </button>
                        <button type="button" className="draw-tool-btn" onClick={() => duplicateObj(selectedObj.id)}>
                          <Copy size={14} /> {my ? 'မိတ္တူ' : 'Copy'}
                        </button>
                        <button type="button" className="draw-tool-btn" onClick={() => removeObj(selectedObj.id)}>
                          <Trash2 size={14} /> {my ? 'ဖျက်' : 'Delete'}
                        </button>
                      </div>
                    </>
                  )}
                  {selectedObj?.type === 'shape' && (
                    <>
                      <div className="draw-panel-divider" />
                      <p className="draw-panel-label">{my ? 'ရွေးထားသော ပုံသဏ္ဌာန် ပြင်ရန်' : `Selected ${selectedObj.kind}`}</p>
                      <label className="draw-slider-row">
                        <span>{my ? 'မျဉ်းအထူ' : 'Stroke'}</span>
                        <input type="range" min="1" max="24" value={selectedObj.strokeWidth || 4} onChange={(e) => updateSelectedObj({ strokeWidth: Number(e.target.value) })} />
                        <b>{selectedObj.strokeWidth || 4}px</b>
                      </label>
                      <label className="draw-slider-row">
                        <span>{my ? 'ထင်ရှားမှု' : 'Opacity'}</span>
                        <input type="range" min="0.1" max="1" step="0.05" value={selectedObj.opacity ?? 1} onChange={(e) => updateSelectedObj({ opacity: Number(e.target.value) })} />
                        <b>{Math.round((selectedObj.opacity ?? 1) * 100)}%</b>
                      </label>
                      <div className="draw-color-trio">
                        <label>
                          {my ? 'ဘောင်' : 'Line'}
                          <input type="color" value={selectedObj.stroke || '#1b1340'} onChange={(e) => updateSelectedObj({ stroke: e.target.value })} />
                        </label>
                        <label>
                          {my ? 'အဖြည့်' : 'Fill'}
                          <input type="color" value={selectedObj.fill || '#ffd166'} onChange={(e) => updateSelectedObj({ fill: e.target.value })} />
                        </label>
                        <button type="button" className="draw-tool-btn" onClick={() => updateSelectedObj({ fill: '' })}>
                          {my ? 'အဖြည့်ဖယ်' : 'No Fill'}
                        </button>
                      </div>
                      <div className="draw-btn-grid cols-2">
                        <button type="button" className="draw-tool-btn" onClick={() => duplicateObj(selectedObj.id)}>
                          <Copy size={14} /> {my ? 'မိတ္တူ' : 'Duplicate'}
                        </button>
                        <button type="button" className="draw-tool-btn" onClick={() => removeObj(selectedObj.id)}>
                          <Trash2 size={14} /> {my ? 'ဖျက်' : 'Delete'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB 5: LAYERS */}
              {activeTab === 'layers' && (
                <div className="draw-panel">
                  <div className="draw-btn-grid cols-2">
                    <button type="button" className="draw-tool-btn" onClick={() => addTextLayer()}>
                      <Type size={14} /> {my ? '+ စာအလွှာ' : '+ Text Layer'}
                    </button>
                    <button type="button" className="draw-tool-btn" onClick={() => extraPhotoInputRef.current?.click()}>
                      <ImageIcon size={14} /> {my ? '+ ဓာတ်ပုံအလွှာ' : '+ Photo Layer'}
                    </button>
                  </div>
                  <p className="draw-panel-label">{my ? 'အလွှာများ (အပေါ် → အောက်)' : 'Layers (Top → Bottom)'}</p>

                  {(() => {
                    const renderObjCard = (obj, idxInGroup, groupLen) => (
                      <div key={obj.id} className={`draw-layer-card ${selectedObjId === obj.id ? 'is-selected' : ''}`}>
                        <button type="button" className="draw-icon-btn" onClick={() => setObjects((prev) => prev.map((o) => o.id === obj.id ? { ...o, visible: o.visible === false } : o))} aria-label="Toggle visibility">
                          {obj.visible === false ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                        <button type="button" className="draw-layer-name" onClick={() => { setSelectedObjId(obj.id); if (obj.type === 'photo') { setTool('movePhoto'); setActiveTab('photo'); } else { setTool(obj.type === 'text' ? 'text' : 'shape'); setActiveTab('design'); } }}>
                          {obj.type === 'text' ? `T · ${obj.text.slice(0, 14)}` : obj.type === 'photo' ? `🖼 · ${obj.name || 'Photo'}` : `◆ · ${obj.kind}`}
                        </button>
                        <div className="draw-layer-actions">
                          <button type="button" className="draw-layer-pill-btn" disabled={!obj.behindMain && idxInGroup === 0} onClick={() => moveObjLayer(obj.id, 'front')} title="Bring to Front">
                            {my ? 'အပေါ်' : 'Front'}
                          </button>
                          <button type="button" className="draw-layer-pill-btn" disabled={obj.behindMain && idxInGroup === groupLen - 1} onClick={() => moveObjLayer(obj.id, 'back')} title="Send Behind Main Photo">
                            {my ? 'အောက်' : 'Back'}
                          </button>
                          <button type="button" className="draw-icon-btn" onClick={() => duplicateObj(obj.id)} aria-label="Duplicate"><Copy size={13} /></button>
                          <button type="button" className="draw-icon-btn" onClick={() => removeObj(obj.id)} aria-label="Delete"><Trash2 size={13} /></button>
                        </div>
                      </div>
                    );

                    const frontList = [...objects].filter((o) => !o.behindMain).reverse();
                    const behindList = [...objects].filter((o) => o.behindMain).reverse();

                    const inkCard = (
                      <div key="sys-ink">
                        <div className="draw-layer-card is-system">
                          <button type="button" className="draw-icon-btn" onClick={() => setDrawVisible((v) => !v)} aria-label="Toggle draw layer">
                            {drawVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                          </button>
                          <span className="draw-layer-name">{mode === 'scratch' ? (my ? 'ခြစ်အလွှာ' : 'Scratch Foil Layer') : (my ? 'ပုံဆွဲအလွှာ' : 'Brush / Ink Layer')}</span>
                          <div className="draw-layer-actions">
                            <button type="button" className="draw-layer-pill-btn" onClick={() => setPhotoAboveInk((v) => !v)}>
                              {photoAboveInk ? (my ? 'အပေါ်ပို့' : 'Front') : (my ? 'အောက်ပို့' : 'Back')}
                            </button>
                            <button type="button" className="draw-icon-btn" onClick={() => setDrawLocked((v) => !v)} aria-label="Lock draw layer">
                              {drawLocked ? <Lock size={13} /> : <Unlock size={13} />}
                            </button>
                          </div>
                        </div>
                        <div className="draw-layer-sub">
                          <input type="range" min="0.05" max="1" step="0.05" value={drawOpacity} onChange={(e) => setDrawOpacity(Number(e.target.value))} aria-label="Draw layer opacity" />
                          <span>{Math.round(drawOpacity * 100)}%</span>
                          <select value={drawBlend} onChange={(e) => setDrawBlend(e.target.value)} aria-label="Draw blend mode">
                            {BLEND_MODES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                          </select>
                        </div>
                      </div>
                    );
                    const photoCard = (
                      <div key="sys-photo">
                        <div className="draw-layer-card is-system">
                          <button type="button" className="draw-icon-btn" onClick={() => setShowOverlayPhoto((v) => !v)} aria-label="Toggle photo layer">
                            {showOverlayPhoto ? <Eye size={14} /> : <EyeOff size={14} />}
                          </button>
                          <button type="button" className="draw-layer-name" onClick={() => { setSelectedObjId(null); setTool('movePhoto'); setActiveTab('photo'); }}>
                            {my ? 'ဓာတ်ပုံအလွှာ' : 'Photo Layer'} {hasPhoto && effectiveGuide?.naturalWidth ? '· ON' : '· —'}
                          </button>
                          <div className="draw-layer-actions">
                            <button type="button" className="draw-layer-pill-btn" onClick={() => setPhotoAboveInk((v) => !v)}>
                              {photoAboveInk ? (my ? 'အောက်ပို့' : 'Back') : (my ? 'အပေါ်ပို့' : 'Front')}
                            </button>
                            <button type="button" className="draw-icon-btn" onClick={() => setPhotoLocked((v) => !v)} aria-label="Lock photo layer">
                              {photoLocked ? <Lock size={13} /> : <Unlock size={13} />}
                            </button>
                          </div>
                        </div>
                        <div className="draw-layer-sub">
                          <input type="range" min="0.05" max="1" step="0.05" value={traceOpacity} onChange={(e) => setTraceOpacity(Number(e.target.value))} aria-label="Photo layer opacity" />
                          <span>{Math.round(traceOpacity * 100)}%</span>
                          <select value={photoBlend} onChange={(e) => setPhotoBlend(e.target.value)} aria-label="Photo blend mode">
                            {BLEND_MODES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                          </select>
                        </div>
                      </div>
                    );
                    const sysCards = photoAboveInk ? [photoCard, inkCard] : [inkCard, photoCard];
                    return [
                      ...frontList.map((o, i) => renderObjCard(o, i, frontList.length)),
                      ...sysCards,
                      ...behindList.map((o, i) => renderObjCard(o, i, behindList.length)),
                    ];
                  })()}

                  {/* Canvas Size / Aspect Ratio */}
                  <div className="draw-panel-divider" />
                  <p className="draw-panel-label">{my ? 'စာရွက်အချိုး (Canvas Size)' : `Canvas Size · ${CANVAS_W}×${CANVAS_H}`}</p>
                  <div className="draw-preset-grid">
                    {CANVAS_PRESETS.map((cp) => (
                      <button
                        key={cp.id}
                        type="button"
                        className={`draw-preset-chip ${canvasRatio === cp.id ? 'is-active' : ''}`}
                        onClick={() => {
                          setCanvasRatio(cp.id);
                          flashNote(my ? `✓ ${cp.my} (${cp.w}×${cp.h}) ပြောင်းပြီး` : `✓ Canvas set to ${cp.en} (${cp.w}×${cp.h})`);
                        }}
                      >
                        {my ? cp.my : cp.en}
                      </button>
                    ))}
                  </div>

                  {/* Canvas Background */}
                  <div className="draw-panel-divider" />
                  <p className="draw-panel-label">{my ? 'နောက်ခံအရောင်' : 'Canvas Background'}</p>
                  <div className="draw-row">
                    {BG_SWATCHES.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        className={`draw-bg-chip ${sw.id === 'transparent' ? 'is-checker' : ''} ${bgColor === sw.id ? 'is-active' : ''}`}
                        style={sw.id === 'transparent' ? undefined : { background: sw.id }}
                        onClick={() => setBgColor(sw.id)}
                        title={sw.label}
                      >
                        {sw.id === 'transparent' ? 'PNG' : ''}
                      </button>
                    ))}
                    <input type="color" value={bgColor === 'transparent' ? '#ffffff' : bgColor} onChange={(e) => setBgColor(e.target.value)} aria-label="Custom background color" />
                  </div>

                  <div className="draw-btn-grid cols-2">
                    <button type="button" className="draw-tool-btn" onClick={flattenPhotoAndArt}>
                      <Layers size={14} /> {my ? 'ပေါင်းမယ်' : 'Flatten'}
                    </button>
                    <button type="button" className="draw-primary-wide" onClick={handleExportPsd}>
                      <FileCode2 size={14} /> {my ? '.PSD ထုတ်မယ်' : 'Export .PSD'}
                    </button>
                  </div>
                </div>
              )}

              {!unsaved && (
                <p className="draw-autosave-note" role="status">
                  ✓ {savedToast
                    ? (my ? 'ဤစက်တွင် သိမ်းဆည်းပြီးပါပြီ။' : 'Saved on this device!')
                    : (my ? 'အလိုအလျောက် သိမ်းဆည်းပေးနေသည်' : 'Auto-saved on this device')}
                </p>
              )}
              <p className="draw-shortcut-hint">
                <b>B</b> Brush · <b>E</b> Erase · <b>V</b> Move · <b>U</b> Shape · <b>T</b> Text · <b>I</b> Pick · <b>⌘/Ctrl+Z</b> Undo · <b>⌘/Ctrl+Shift+Z</b> Redo
              </p>
            </div>
          </aside>
        </div>

        <ScratchFactsCard
          artId={traceArtId}
          title={my ? currentPic?.my : currentPic?.en}
          language={lang}
        />
        {TEST_CHECKOUT && <BuyPanel products={['world-fuji']} lang={my ? 'my' : 'en'} />}
      </main>
      <MobileTabBar active="draw" lang={lang} basePrefix="./" />
      {duplicate && <PhotoSheetModal picture={duplicate.picture} lang={readStudioLang(lang)} onClose={() => setDuplicate(null)} />}
    </div>
  );
}
