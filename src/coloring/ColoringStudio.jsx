import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Camera, Palette, Send, Share2 } from 'lucide-react';
import PaintStudio from './PaintStudio.jsx';
import { loadImageFile, photoToColoringImage } from './photoToColoring.js';
import ClubGateBanner from '../components/ClubGateBanner.jsx';
import MobileTabBar from '../components/MobileTabBar.jsx';
import { useClubAccess } from '../services/clubAccess.js';
import { printCurrentPage, saveBlobFile, shareBlobFile } from '../services/nativeDownload.js';
import { tally } from '../report.js';
import { readStudioLang, tStudio } from '../services/studioLocale.js';
import { buildServiceTelegramUrl, submitServiceTelegramAlert } from './paidPacks.js';
import { paintedImage, readPaint, savePaint } from './paint.js';
import {
  COVER_THEMES,
  LIMITS,
  PICTURES,
  PAPER_SIZES,
  THEMES,
  TRACING_MODES,
  buildBookPages,
  graphemeCount,
  validateColoringInput,
} from './catalog.js';
import { artThumbnail, loadArtImage, loadColoringFonts, loadCoverImage, loadPrintLines, renderColoringPage, themeCoverUrl } from './pageRenderer.js';
import { exportColoringPdf } from './pdfExporter.js';
import './book-preview.css';

const LANG_OPTIONS = [
  { id: 'en', label: 'English' },
  { id: 'my', label: 'မြန်မာ' },
  { id: 'both', label: 'Both' },
];

const ERROR_TEXT_EN = {
  required: 'Please enter a child’s name',
  too_long: 'Too long',
  invalid_age: `Age ${LIMITS.ageMin}–${LIMITS.ageMax}`,
};
const ERROR_TEXT_MY = {
  required: 'ကလေးနာမည် ထည့်ပါ',
  too_long: 'စာလုံးရေ များနေပါတယ်',
  invalid_age: `အသက် ${LIMITS.ageMin}–${LIMITS.ageMax}`,
};

function fileSlug(name) {
  const ascii = name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  return ascii ? `coloring-${ascii.slice(0, 24)}` : 'coloring-book';
}

function formatBytes(bytes) {
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1e3)} KB`;
}

function triggerDownload(blob, filename) {
  void saveBlobFile(blob, filename).then((res) => { if (res?.ok) tally('color.save'); });
}

const initialParams = new URLSearchParams(window.location.search);
const initialTheme = THEMES.find((t) => t.id === initialParams.get('theme')) || THEMES[0];
const startPainting = initialParams.get('paint') === '1';
const scene = Number(initialParams.get('scene'));
const firstPage = Number.isInteger(scene) && scene >= 1 && scene <= initialTheme.pages.length ? scene : 1;

function getInitialBookLang() {
  const p = initialParams.get('lang');
  if (p === 'en' || p === 'my' || p === 'both') return p;
  return readStudioLang('en') === 'my' ? 'my' : 'en';
}

export default function ColoringStudio() {
  const { isClub } = useClubAccess();
  const [clubGateFeature, setClubGateFeature] = useState(null);
  const [painting, setPainting] = useState(startPainting);
  const [pictureId, setPictureId] = useState(null);
  const [customPhoto, setCustomPhoto] = useState(null);
  const customPhotoInputRef = useRef(null);
  const [paintings, setPaintings] = useState(() =>
    Object.fromEntries(PICTURES.map(({ artId }) => [artId, readPaint(artId)])));
  const [saved, setSaved] = useState(true);
  const [useColors, setUseColors] = useState(true);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [language, setLanguage] = useState(getInitialBookLang);
  const [themeId, setThemeId] = useState(initialTheme.id);
  const [paperSize, setPaperSize] = useState('a4');
  const [singleSided, setSingleSided] = useState(false);
  const [showTracing, setShowTracing] = useState(false);
  const [colorCover, setColorCover] = useState(true);
  const [coverTheme, setCoverTheme] = useState('midnight');
  const [includeBelongsTo, setIncludeBelongsTo] = useState(false);
  const [includeSwatchTest, setIncludeSwatchTest] = useState(false);
  const [includeBackCover, setIncludeBackCover] = useState(false);
  const [gutter, setGutter] = useState(false);
  const [hideBrand, setHideBrand] = useState(false);
  const [quality, setQuality] = useState('standard');
  const [pageIdx, setPageIdx] = useState(startPainting ? firstPage : 0);
  const [showAllPages, setShowAllPages] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const nameBox = useRef(null);
  const [fontError, setFontError] = useState(false);
  const [loadedArt, setLoadedArt] = useState({ id: null, img: null });
  const [loadedCover, setLoadedCover] = useState({ id: null, img: null });
  const [layoutIssues, setLayoutIssues] = useState('pending');
  const [pngBusy, setPngBusy] = useState(false);
  const [exportState, setExportState] = useState({ status: 'idle' });

  const canvasRef = useRef(null);
  const exportingRef = useRef(false);
  const abortRef = useRef(null);

  useEffect(() => {
    loadColoringFonts().then(() => setFontsReady(true)).catch(() => setFontError(true));
  }, []);

  const rawInput = {
    name,
    age,
    subtitle: isClub ? subtitle : '',
    language,
    themeId,
    paperSize,
    showTracing,
    colorCover,
    coverTheme,
    includeBelongsTo: isClub && includeBelongsTo,
    includeSwatchTest: isClub && includeSwatchTest,
    includeBackCover: isClub && includeBackCover,
    gutter: isClub && gutter,
    hideBrand: isClub && hideBrand,
    quality: isClub ? quality : 'standard',
  };
  const validation = validateColoringInput(rawInput);
  const fieldErrors = validation.errors;

  const previewModel = useMemo(() => {
    const fallbackName = language === 'en' ? 'Mia' : 'မောင်မောင်';
    const res = validateColoringInput({ ...rawInput, name: name.trim() ? name : fallbackName });
    return res.ok ? res.value : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, age, subtitle, language, themeId, paperSize, showTracing, colorCover, coverTheme, includeBelongsTo, includeSwatchTest, includeBackCover, gutter, hideBrand, quality, isClub]);

  const pages = useMemo(() => (previewModel ? buildBookPages(previewModel) : []), [previewModel]);
  const coloringPlateCount = useMemo(() => pages.filter((p) => p.kind === 'page').length, [pages]);
  const exportedPageCount = singleSided ? pages.length + coloringPlateCount : pages.length;
  const safePageIdx = Math.min(pageIdx, Math.max(0, pages.length - 1));
  const activePage = pages[safePageIdx] || null;
  const activeArtId = activePage?.artId || null;
  const paintId = pictureId || activeArtId || PICTURES[0].artId;
  const pagePaint = useColors ? paintings[activeArtId] : null;

  function handleCustomPhoto(next) {
    setCustomPhoto(next);
    setPictureId('custom-photo');
    setPaintings((prev) => ({ ...prev, 'custom-photo': [] }));
    window.scrollTo(0, 0);
    setPainting(true);
  }

  function clearCustomPhoto() {
    setCustomPhoto(null);
    setPictureId(activeArtId || PICTURES[0].artId);
  }

  function selectPicture(pic) {
    setPictureId(pic.artId);
    const match = pages.find((page) => page.item?.artId === pic.artId);
    if (match) setPageIdx(match.index);
    else {
      setThemeId('all-pictures');
      setPageIdx(PICTURES.indexOf(pic) + 1);
    }
  }

  function updatePaint(actions) {
    setPaintings((prev) => ({ ...prev, [paintId]: actions }));
    setSaved(savePaint(paintId, actions));
    setUseColors(true);
    setExportState({ status: 'idle' });
  }
  const paper = PAPER_SIZES[paperSize] || PAPER_SIZES.a4;
  const previewW = 620;
  const previewH = Math.round((previewW * paper.ptH) / paper.ptW);

  useEffect(() => {
    if (!activeArtId) {
      setLoadedArt({ id: null, img: null });
      return undefined;
    }
    let cancelled = false;
    loadArtImage(activeArtId).then((img) => {
      if (!cancelled) setLoadedArt({ id: activeArtId, img });
    });
    return () => { cancelled = true; };
  }, [activeArtId]);

  useEffect(() => {
    if (!colorCover) {
      setLoadedCover({ id: null, img: null });
      return undefined;
    }
    let cancelled = false;
    loadCoverImage(themeId).then((img) => {
      if (!cancelled) setLoadedCover({ id: themeId, img });
    });
    return () => { cancelled = true; };
  }, [themeId, colorCover]);

  const isCoverPage = activePage?.kind === 'cover' || activePage?.kind === 'back_cover';
  const coverReady = !colorCover || !isCoverPage || loadedCover.id === themeId;
  const artReady = (!activeArtId || loadedArt.id === activeArtId) && coverReady;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !fontsReady || !previewModel || !activePage || !artReady) return;
    canvas.width = previewW;
    canvas.height = previewH;
    const artMap = new Map();
    if (activeArtId && loadedArt.id === activeArtId && loadedArt.img) {
      artMap.set(activeArtId, paintedImage(loadedArt.img, pagePaint));
    }
    if (colorCover && loadedCover.id === themeId && loadedCover.img) {
      artMap.set(`cover:${themeId}`, loadedCover.img);
    }
    const { issues } = renderColoringPage(canvas, activePage, previewModel, artMap);
    setLayoutIssues(issues.join(','));
  }, [fontsReady, previewModel, activePage, previewW, previewH, activeArtId, loadedArt, loadedCover, themeId, colorCover, artReady, pagePaint, painting]);

  const renderCurrentPageBlob = async () => {
    if (!validation.ok || !fontsReady || !activePage) return null;
    const artMap = new Map();
    if (activePage.artId) {
      const [img, lines] = await Promise.all([loadArtImage(activePage.artId), loadPrintLines(activePage.artId)]);
      if (img) artMap.set(activePage.artId, paintedImage(img, pagePaint, lines || img));
    }
    if (colorCover && (activePage.kind === 'cover' || activePage.kind === 'back_cover')) {
      const cov = await loadCoverImage(themeId);
      if (cov) artMap.set(`cover:${themeId}`, cov);
    }
    const printCanvas = document.createElement('canvas');
    printCanvas.width = paper.pxW;
    printCanvas.height = paper.pxH;
    renderColoringPage(printCanvas, activePage, validation.value, artMap);
    return new Promise((resolve, reject) => {
      printCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
    });
  };

  const downloadCurrentPng = async () => {
    if (!validation.ok || !fontsReady || pngBusy || !activePage) return;
    setPngBusy(true);
    try {
      const blob = await renderCurrentPageBlob();
      if (blob) triggerDownload(blob, `${fileSlug(validation.value.name)}-page-${safePageIdx + 1}.png`);
    } finally {
      setPngBusy(false);
    }
  };

  const shareCurrentPng = async () => {
    if (!validation.ok || !fontsReady || pngBusy || !activePage) return;
    setPngBusy(true);
    try {
      const blob = await renderCurrentPageBlob();
      if (blob) {
        const filename = `${fileSlug(validation.value.name)}-page-${safePageIdx + 1}.png`;
        const res = await shareBlobFile(blob, filename, `${validation.value.name}'s Coloring Book · Trendy Studio`);
        if (res?.ok) tally('color.save'); else if (!res?.cancelled) triggerDownload(blob, filename);
      }
    } finally {
      setPngBusy(false);
    }
  };

  const startPdfExport = async (sampleOnly) => {
    if (!validation.ok || !fontsReady || exportingRef.current) return;
    exportingRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setExportState({ status: 'rendering', progress: 0, sampleOnly });
    try {
      const result = await exportColoringPdf(validation.value, {
        paintings: useColors ? paintings : {},
        sampleOnly,
        singleSided,
        signal: controller.signal,
        onProgress: (progress) => setExportState({ status: 'rendering', progress, sampleOnly }),
      });
      const suffix = sampleOnly ? 'sample-2p' : `book-${result.pageCount}p-${paperSize}-${result.dpi}dpi`;
      const filename = `${fileSlug(validation.value.name)}-${suffix}.pdf`;
      triggerDownload(result.blob, filename);
      setExportState({
        status: 'ready',
        sampleOnly,
        filename,
        blob: result.blob,
        bytes: result.bytes,
        ms: result.ms,
        pageCount: result.pageCount,
        dpi: result.dpi,
      });
    } catch (error) {
      setExportState(error?.name === 'AbortError'
        ? { status: 'idle' }
        : { status: 'failed', message: error?.message || 'PDF export failed' });
    } finally {
      exportingRef.current = false;
      abortRef.current = null;
    }
  };

  const nameCount = graphemeCount(name);
  const canExport = validation.ok && fontsReady;
  const rendering = exportState.status === 'rendering';
  const uiLang = readStudioLang('en');
  const tr = (k, v) => tStudio(uiLang, k, v);

  return (
    <div className={painting ? 'cs-page is-painting' : 'cs-page'}>
      <header className="cs-header">
        <a className="cs-back" href={(import.meta.env.VITE_MOBILE_APP === '1' ? './index.html' : './') + '?lang=' + uiLang} aria-label="Back to Home">← {tr('home')}</a>
        <div className="cs-title">
          <h1>{tr('bk_title')}</h1>
          <p>{language === 'my'
            ? `ဆေးရောင်ခြယ်စာအုပ် · အသက် ၄–၁၅ · Print-ready ${paper.label} PDF`
            : `Ages 4–15 · Print-ready ${paper.label} PDF`}</p>
        </div>
        <a className="cs-cross" href={(import.meta.env.VITE_MOBILE_APP === '1' ? '../birthday/index.html' : '../birthday/') + '?lang=' + uiLang}>🎂 {tr('tab_birthday')}</a>
      </header>

      <main className="cs-main">
        <div className="cs-segment cs-mode" role="group" aria-label="Studio mode">
          <button type="button" aria-pressed={!painting} className={!painting ? 'is-active' : ''}
            onClick={() => setPainting(false)}>
            <BookOpen size={18} /> {tr('bk_mode_book')}
          </button>
          <button type="button" aria-pressed={painting} className={painting ? 'is-active' : ''} disabled={rendering}
            onClick={() => {
              if (!painting) {
                if (activeArtId) setPictureId(activeArtId);
                else selectPicture(pages[1]?.item || PICTURES[0]);
                window.scrollTo(0, 0);
                setPainting(true);
              }
            }}>
            <Palette size={18} /> {tr('bk_mode_paint')}
          </button>
          <input
            ref={customPhotoInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                const sourceImg = await loadImageFile(file);
                const outlineImg = await photoToColoringImage(sourceImg, { style: 'lines', detail: 52 });
                const cleanName = String(file.name || 'My Photo').replace(/\.[^.]+$/, '').slice(0, 28) || 'My Photo';
                handleCustomPhoto({ sourceImg, img: outlineImg, style: 'lines', detail: 52, name: cleanName });
              } catch { /* ignore unreadable file */ }
            }}
          />
          <button
            type="button"
            disabled={rendering}
            onClick={() => customPhotoInputRef.current?.click()}
            data-testid="cs-trace-photo-btn"
          >
            <Camera size={18} /> {tr('photo_trace')}
          </button>
        </div>
        {painting ? (
          <PaintStudio artId={paintId} onSelect={selectPicture} actions={paintings[paintId] || []}
            story={themeId.startsWith('story-') ? activePage?.theme.pages : null} language={language}
            onChange={updatePaint} saved={saved} download={triggerDownload} isClub={isClub}
            customPhoto={customPhoto} onCustomPhoto={handleCustomPhoto} onClearCustomPhoto={clearCustomPhoto} />
        ) : <>
        <section className="cs-preview-wrap" aria-label="Book page preview">
          {pages.some((p) => paintings[p.artId]?.length) && (
            <label className="cs-color-option">
              <input type="checkbox" checked={useColors} disabled={rendering} onChange={(e) => {
                setUseColors(e.target.checked);
                setExportState({ status: 'idle' });
              }} />
              {tr('bk_include_colors')}
            </label>
          )}
          <div
            className="cs-paper"
            style={{ aspectRatio: `${paper.ptW} / ${paper.ptH}` }}
            data-layout-issues={layoutIssues}
            data-art-ready={fontsReady && artReady ? 'true' : 'false'}
            data-theme={themeId}
            data-paper={paperSize}
          >
            <canvas ref={canvasRef} className="cs-canvas" />
            {(!fontsReady || !artReady) && !fontError && <div className="cs-loading">{tr('bk_loading_art')}</div>}
            {fontError && <div className="cs-loading">{tr('bk_font_err')}</div>}
          </div>

          <div className="cs-pager" role="navigation" aria-label="Flip pages">
            <button
              type="button"
              className="cs-arrow"
              aria-label="Previous page"
              disabled={safePageIdx === 0}
              onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
            >
              ‹
            </button>
            <div className="cs-page-pills">
              {pages.map((p, idx) => (
                <button
                  key={`${p.kind}-${idx}`}
                  type="button"
                  data-page-idx={idx}
                  className={`cs-pill ${safePageIdx === idx ? 'is-active' : ''}`}
                  onClick={() => setPageIdx(idx)}
                >
                  {p.kind === 'cover' ? 'Cover'
                    : p.kind === 'belongs_to' ? 'Owner'
                      : p.kind === 'swatch_test' ? 'Colors'
                        : p.kind === 'back_cover' ? 'Back'
                          : p.kind === 'certificate' ? 'Award'
                            : p.pageNum}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="cs-arrow"
              aria-label="Next page"
              disabled={safePageIdx >= pages.length - 1}
              onClick={() => setPageIdx((p) => Math.min(pages.length - 1, p + 1))}
            >
              ›
            </button>
          </div>
          <p className="cs-caption">
            Page {safePageIdx + 1} of {pages.length} · {activePage?.kind === 'page'
              ? (language === 'my' ? activePage.item.my : language === 'both' ? `${activePage.item.en} · ${activePage.item.my}` : activePage.item.en)
              : activePage?.label}
          </p>
          <button
            type="button"
            className="cs-grid-toggle"
            onClick={() => setShowAllPages((v) => !v)}
            aria-expanded={showAllPages}
          >
            {showAllPages
              ? tr('bk_grid_hide')
              : tr('bk_grid_show', { count: pages.length })}
          </button>
          {showAllPages && (
            <div className="cs-contact-sheet" role="region" aria-label="All pages overview">
              {pages.map((p, idx) => (
                <button
                  key={`${p.kind}-grid-${idx}`}
                  type="button"
                  className={`cs-contact-card ${safePageIdx === idx ? 'is-active' : ''}`}
                  onClick={() => { setPageIdx(idx); setShowAllPages(false); }}
                >
                  {p.kind === 'cover' || p.kind === 'back_cover' ? (
                    <img src={colorCover ? themeCoverUrl(themeId) : artThumbnail(p.artId)} alt="" loading="lazy" />
                  ) : p.artId ? (
                    <img src={artThumbnail(p.artId)} alt="" loading="lazy" />
                  ) : (
                    <span className="cs-contact-placeholder">
                      {p.kind === 'cover' ? 'Cover'
                        : p.kind === 'belongs_to' ? 'Owner'
                          : p.kind === 'swatch_test' ? 'Swatch'
                            : p.kind === 'back_cover' ? 'Back'
                              : 'Award'}
                    </span>
                  )}
                  <span>
                    {p.kind === 'page' ? `P.${p.pageNum}` : p.kind === 'belongs_to' ? 'Owner' : p.kind === 'swatch_test' ? 'Swatch' : p.kind === 'back_cover' ? 'Back' : p.kind === 'certificate' ? 'Award' : 'Cover'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="cs-form" aria-label="Customize coloring book">
          <div className="cs-step-head">
            <span>1</span>
            <div>
              <strong>{tr('bk_step1')}</strong>
              <small>{tr('bk_step1_sub')}</small>
            </div>
          </div>

          <label className="cs-field">
            <span className="cs-label">{tr('bk_child_name')} <em>*</em></span>
            <input
              type="text"
              ref={nameBox}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={language === 'my' ? 'ဥပမာ – မောင်မောင်' : 'e.g. Mia'}
              autoComplete="off"
              disabled={rendering}
              aria-invalid={name.length > 0 && Boolean(fieldErrors.name)}
            />
            <span className="cs-meta">
              {name.length > 0 && fieldErrors.name
                ? <b className="cs-error">{(language === 'my' ? ERROR_TEXT_MY : ERROR_TEXT_EN)[fieldErrors.name]}</b>
                : <span />}
              <span className={nameCount > LIMITS.nameMaxGraphemes ? 'cs-error' : ''}>{nameCount}/{LIMITS.nameMaxGraphemes}</span>
            </span>
          </label>

          <div className="cs-row">
            <label className="cs-field cs-age">
              <span className="cs-label">{tr('bk_age')} <small>({tr('bd_optional')})</small></span>
              <input
                type="text"
                inputMode="numeric"
                value={age}
                onChange={(e) => setAge(e.target.value.slice(0, 2))}
                placeholder="—"
                disabled={rendering}
                aria-invalid={Boolean(fieldErrors.age)}
              />
              {fieldErrors.age && <b className="cs-error">{(language === 'my' ? ERROR_TEXT_MY : ERROR_TEXT_EN).invalid_age}</b>}
            </label>

            <div className="cs-field">
              <span className="cs-label">{tr('bk_lang')}</span>
              <div className="cs-segment" role="radiogroup" aria-label="Language">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={language === opt.id}
                    className={language === opt.id ? 'is-active' : ''}
                    onClick={() => setLanguage(opt.id)}
                    disabled={rendering}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="cs-field">
              <span className="cs-label">{tr('bk_collection')} <small>{PICTURES.length} pictures</small></span>
            <div className="cs-themes" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={themeId === t.id}
                  data-theme-btn={t.id}
                  className={`cs-theme-card ${themeId === t.id ? 'is-active' : ''}`}
                  onClick={() => { setThemeId(t.id); setPageIdx(0); }}
                  disabled={rendering}
                >
                  <img className="cs-theme-art" alt="" loading="lazy" fetchPriority="low"
                    src={colorCover ? themeCoverUrl(t.id) : artThumbnail(t.coverArtId)} />
                  <span className="cs-theme-meta">
                    <strong className="cs-theme-en">{language === 'my' ? t.label.my : t.label.en}</strong>
                    {language !== 'en' && <small className="cs-theme-my">{language === 'my' ? t.label.en : t.label.my}</small>}
                    <em className="cs-theme-age">{t.ageTag}</em>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="cs-step-head is-spaced">
            <span>2</span>
            <div>
              <strong>{tr('bk_step2')}</strong>
              <small>{tr('bk_step2_sub')}</small>
            </div>
          </div>

          <div className="cs-field">
            <span className="cs-label">{tr('bk_cover_style')}</span>
            <div className="cs-pills">
              <button
                type="button"
                className={`cs-choice ${colorCover ? 'is-active' : ''}`}
                onClick={() => setColorCover(true)}
                disabled={rendering}
              >
                {tr('bk_cover_color')}
              </button>
              <button
                type="button"
                className={`cs-choice ${!colorCover ? 'is-active' : ''}`}
                onClick={() => setColorCover(false)}
                disabled={rendering}
              >
                {tr('bk_cover_bw')}
              </button>
            </div>
          </div>

          {colorCover && (
            <div className="cs-field">
              <span className="cs-label">{tr('bk_cover_theme')}</span>
              <div className="cs-pills" role="radiogroup" aria-label={tr('bk_cover_theme')}>
                {COVER_THEMES.map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    role="radio"
                    aria-checked={coverTheme === ct.id}
                    className={`cs-choice ${coverTheme === ct.id ? 'is-active' : ''}`}
                    onClick={() => { setCoverTheme(ct.id); setPageIdx(0); }}
                    disabled={rendering}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 13,
                        height: 13,
                        borderRadius: '50%',
                        background: ct.swatch,
                        border: `1.5px solid ${ct.accent}`,
                        flex: 'none',
                      }}
                    />
                    {ct.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="cs-color-option">
            <input
              type="checkbox"
              checked={singleSided}
              onChange={(e) => setSingleSided(e.target.checked)}
              disabled={rendering}
              data-testid="cs-single-sided-checkbox"
            />
            <span>
              <strong>{tr('bk_single_sided')}</strong>
              <small style={{ display: 'block', opacity: 0.78 }}>
                {tr('bk_single_sided_sub')}
              </small>
              {singleSided && (
                <small style={{ display: 'block', marginTop: 4, color: '#b45309', fontWeight: 700 }}>
                  {language === 'my'
                    ? `⚠️ ကျောဘက်အလွတ် ${coloringPlateCount} ရွက် ထည့်မည် (${pages.length} → ${exportedPageCount} PDF စာမျက်နှာ)။ Duplex (နှစ်ဖက်ပုံနှိပ်) အတွက်သာ ဖွင့်ပါ။`
                    : `⚠️ Adds ${coloringPlateCount} blank reverse pages (${pages.length} → ${exportedPageCount} PDF pages). Leave OFF for normal 1-sided printers to avoid wasting paper.`}
                </small>
              )}
            </span>
          </label>
          <div className="cs-split">
            <div className="cs-field">
              <span className="cs-label">{tr('bk_paper')}</span>
              <div className="cs-pills">
                {Object.values(PAPER_SIZES).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-paper-btn={p.id}
                    className={`cs-choice ${paperSize === p.id ? 'is-active' : ''}`}
                    onClick={() => setPaperSize(p.id)}
                    disabled={rendering}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cs-field">
              <span className="cs-label">{tr('bk_tracing')}</span>
              <div className="cs-pills">
                {Object.values(TRACING_MODES).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-tracing-btn={m.id}
                    className={`cs-choice ${showTracing === m.showTracing ? 'is-active' : ''}`}
                    onClick={() => setShowTracing(m.showTracing)}
                    disabled={rendering}
                  >
                    {m.id === 'off' ? 'Off (4–15)' : 'On (4–7)'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="cs-pro-box" aria-label="VIP print production options">
            <div className="cs-pro-head">
              <strong>{tr('bk_pro_opts')}</strong>
              <span className={isClub ? 'cs-vip-chip is-unlocked' : 'cs-vip-chip'}>
                {isClub ? 'VIP ACTIVE' : 'CLUB VIP'}
              </span>
            </div>

            <label className="cs-field">
              <span className="cs-label">
                {tr('bk_subtitle')} <small>({tr('bd_optional')})</small>
              </span>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => {
                  if (!isClub) { setClubGateFeature('Custom Subtitle & Seller Branding'); return; }
                  setSubtitle(e.target.value.slice(0, 48));
                }}
                placeholder={tr('bk_subtitle_ph')}
                maxLength={48}
                disabled={rendering}
              />
            </label>

            <div className="cs-field">
              <span className="cs-label">{tr('bk_dpi')}</span>
              <div className="cs-pills">
                <button
                  type="button"
                  className={`cs-choice ${quality === 'standard' ? 'is-active' : ''}`}
                  onClick={() => setQuality('standard')}
                  disabled={rendering}
                >
                  {tr('bk_dpi_std')}
                </button>
                <button
                  type="button"
                  className={`cs-choice ${isClub && quality === 'print' ? 'is-active' : ''}`}
                  onClick={() => {
                    if (!isClub) { setClubGateFeature('300 DPI Lossless Print PDF'); return; }
                    setQuality('print');
                  }}
                  disabled={rendering}
                >
                  {tr('bk_dpi_pro')}
                </button>
              </div>
            </div>

            <div className="cs-pro-grid">
              {[
                { key: 'belongs', checked: includeBelongsTo, toggle: () => setIncludeBelongsTo((v) => !v), label: tr('bk_opt_belongs'), gate: 'Bonus Ownership Page' },
                { key: 'swatch', checked: includeSwatchTest, toggle: () => setIncludeSwatchTest((v) => !v), label: tr('bk_opt_swatch'), gate: 'Color Test & Swatch Page' },
                { key: 'back', checked: includeBackCover, toggle: () => setIncludeBackCover((v) => !v), label: tr('bk_opt_back'), gate: 'Polished Back Cover' },
                { key: 'gutter', checked: gutter, toggle: () => setGutter((v) => !v), label: tr('bk_opt_gutter'), gate: 'Binding Gutter Margins' },
                { key: 'clean', checked: hideBrand, toggle: () => setHideBrand((v) => !v), label: tr('bk_opt_clean'), gate: 'Clean Print / No Footer' },
              ].map((opt) => (
                <label key={opt.key} className="cs-pro-toggle">
                  <input
                    type="checkbox"
                    checked={isClub && opt.checked}
                    disabled={rendering}
                    onChange={() => {
                      if (!isClub) { setClubGateFeature(opt.gate); return; }
                      opt.toggle();
                    }}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        </section>

        <section className="cs-actions" aria-label="Download and print">
          <div className="cs-step-head">
            <span>3</span>
            <div>
              <strong>{tr('bk_step3')}</strong>
              <small>
                {exportedPageCount} PDF pages{singleSided ? ` (${pages.length} art + ${coloringPlateCount} blank backs)` : ''} · {paper.label} · {isClub && quality === 'print' ? '300 DPI Lossless PNG' : '200 DPI High Quality'}
              </small>
            </div>
          </div>
          {!name.trim() && (
            <button type="button" className="cs-need-name" onClick={() => nameBox.current?.focus()}>
              {tr('bk_need_name')}
            </button>
          )}
          <button
            type="button"
            className="cs-btn cs-btn-secondary"
            data-testid="dl-sample-pdf"
            onClick={() => startPdfExport(true)}
            disabled={!canExport || rendering}
          >
            <span>{tr('bk_sample_pdf')}</span>
            <span className="cs-badge-free">FREE</span>
          </button>

          <button
            type="button"
            className="cs-btn cs-btn-primary"
            data-testid="dl-full-pdf"
            onClick={() => (isClub ? startPdfExport(false) : setClubGateFeature('Full Multi-Page Coloring Book PDF'))}
            disabled={!canExport || rendering}
          >
            {rendering
              ? `${tr('bk_creating_pdf')} ${Math.round((exportState.progress || 0) * 100)}%`
              : (
                <>
                  <span>{tr('bk_full_pdf', { count: exportedPageCount, paper: paper.label })}</span>
                  {!isClub && <span className="cs-badge-vip">CLUB VIP</span>}
                </>
              )}
          </button>

          {clubGateFeature && !isClub && (
            <ClubGateBanner
              featureLabel={clubGateFeature}
              lang={language === 'my' ? 'my' : 'en'}
              plansHref={import.meta.env.VITE_MOBILE_APP === '1' ? './index.html#vip-unlock' : './#vip-unlock'}
              openInNewTab
              onClose={() => setClubGateFeature(null)}
            />
          )}

          {rendering && (
            <>
              <div className="cs-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((exportState.progress || 0) * 100)}>
                <span style={{ width: `${Math.round((exportState.progress || 0) * 100)}%` }} />
              </div>
              <button type="button" className="cs-link" onClick={() => abortRef.current?.abort()}>{tr('bk_cancel')}</button>
            </>
          )}

          {exportState.status === 'failed' && (
            <div className="cs-failed" role="alert">
              <p>{tr('bk_export_fail')}: {exportState.message}</p>
            </div>
          )}

          {exportState.status === 'ready' && (
            <div className="cs-ready" data-testid="pdf-ready">
              <p>
                Ready in {(exportState.ms / 1000).toFixed(1)} s · {exportState.pageCount} pages ({paper.label}{exportState.dpi ? ` · ${exportState.dpi} DPI` : ''}) · {formatBytes(exportState.bytes)}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <button
                  type="button"
                  className="cs-btn cs-btn-secondary"
                  style={{ minHeight: 38, padding: '6px 12px', fontSize: 13 }}
                  onClick={async () => {
                    const res = await shareBlobFile(
                      exportState.blob,
                      exportState.filename,
                      `${validation.value?.name || 'Custom'} Coloring Book PDF · Trendy Studio`,
                    );
                    if (res?.ok) tally('color.save'); else if (!res?.cancelled) triggerDownload(exportState.blob, exportState.filename);
                  }}
                >
                  <Share2 size={15} /> {tr('bk_share_pdf')}
                </button>
                <button type="button" className="cs-link" onClick={() => triggerDownload(exportState.blob, exportState.filename)}>
                  Download {exportState.filename} again
                </button>
              </div>
            </div>
          )}

          <div className="cs-sub-actions">
            <button type="button" className="cs-btn cs-btn-outline" onClick={shareCurrentPng} disabled={!canExport || pngBusy || rendering}>
              <Share2 size={15} /> {tr('bk_share_page')}
            </button>
            <button type="button" className="cs-btn cs-btn-outline" onClick={downloadCurrentPng} disabled={!canExport || pngBusy || rendering}>
              {pngBusy ? '…' : tr('bk_page_png')}
            </button>
            <button type="button" className="cs-btn cs-btn-outline" onClick={() => { tally('color.save'); printCurrentPage('Trendy Coloring Page'); }} disabled={!fontsReady || !artReady}>
              🖨 {tr('bk_print_page')}
            </button>
          </div>

          {import.meta.env.VITE_MOBILE_APP !== '1' && (() => {
            const activeThemeObj = THEMES.find((t) => t.id === themeId) || initialTheme;
            const inquiryOpts = {
              serviceType: 'painting',
              itemId: activeThemeObj.id,
              itemTitle: activeThemeObj.label.en,
              itemDetail: `Coloring Book (${paper.label})`,
              lang: language === 'my' ? 'my' : 'en',
            };
            return (
              <a
                className="cs-btn cs-btn-telegram"
                href={buildServiceTelegramUrl(inquiryOpts)}
                target="_blank"
                rel="noreferrer"
                onClick={() => submitServiceTelegramAlert(inquiryOpts)}
              >
                <Send size={16} />
                {language === 'my'
                  ? 'Telegram မှ မေး/မှာမည် · Painting & Coloring'
                  : 'Ask / Order Print on Telegram (Painting & Coloring)'}
              </a>
            );
          })()}

          <p className="cs-privacy">
            {tr('bk_privacy')}
          </p>
        </section>
        </>}
      </main>
      <MobileTabBar active="paint" lang={uiLang} basePrefix="./" />
    </div>
  );
}
