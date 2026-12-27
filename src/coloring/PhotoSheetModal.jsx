import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Brush, Camera, Copy, FileText, Image as ImageIcon, X } from 'lucide-react';
import { PAPER_SIZES } from './catalog.js';
import { loadImageFile, photoToColoringImage } from './photoToColoring.js';
import { COPY_COUNTS, DESIGNS, alwaysFills, drawPhotoSheet, photoSheetFile } from './photoSheet.js';
import { saveBlobFile } from '../services/nativeDownload.js';
import { tally } from '../report.js';
import { takePhoto } from '../services/takePhoto.js';
import { tStudio } from '../services/studioLocale.js';
import './art-joy.css';

const ICONS = {
  rounded: <rect x="3" y="4" width="18" height="16" rx="5" />,
  circle: <circle cx="12" cy="12" r="9" />,
  heart: <path d="M12 21C7 17 2.5 13.5 2.5 8.5a5 5 0 0 1 9.5-2 5 5 0 0 1 9.5 2C21.5 13.5 17 17 12 21Z" />,
  star: <path d="m12 2.5 2.9 6.100 6.600.9-4.800 4.600 1.200 6.600L12 17.5l-5.9 3.200 1.200-6.600L2.5 9.5l6.600-.9Z" />,
  card: <path d="M4 3h16v18H4ZM7 6h10v9H7Z" fillRule="evenodd" />,
  box: <rect x="3" y="4" width="18" height="16" />,
};

/** One picture, many copies, one page. `picture` is what the customer is working on now (may be null). */
export default function PhotoSheetModal({ picture = null, lang = 'en', onPaint = null, onClose }) {
  const tr = (key, vars) => tStudio(lang, key, vars);
  const preview = useRef(null);
  const input = useRef(null);
  const closeBtn = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [photo, setPhoto] = useState(null);
  const [source, setSource] = useState(picture ? 'picture' : 'photo');
  const [lines, setLines] = useState(null);
  const [asLines, setAsLines] = useState(false);
  const [count, setCount] = useState(6);
  const [paper, setPaper] = useState('a4');
  const [fit, setFit] = useState('whole');
  const [design, setDesign] = useState('rounded');
  const [mixed, setMixed] = useState(false);
  const [colorful, setColorful] = useState(true);
  const [cutLines, setCutLines] = useState(true);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const base = source === 'photo' ? photo : picture;
  const img = asLines && lines?.from === base ? lines.img : base;
  const options = { count, paper, fit, cutLines, label, design, mixed, colorful };

  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtn.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') closeRef.current?.(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, []);

  useEffect(() => {
    if (!asLines || !base || lines?.from === base) return undefined;
    let stale = false;
    setBusy(true);
    photoToColoringImage(base, { style: 'lines', detail: 52 })
      .then((result) => { if (!stale) setLines({ from: base, img: result }); })
      .catch(() => { if (!stale) { setAsLines(false); setNote(tr('dup_error')); } })
      .finally(() => { if (!stale) setBusy(false); });
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asLines, base]);

  useEffect(() => {
    if (img && preview.current) drawPhotoSheet(preview.current, img, { count, paper, fit, cutLines, label, design, mixed, colorful, scale: 0.42 });
  }, [img, count, paper, fit, cutLines, label, design, mixed, colorful]);

  async function choosePhoto(file) {
    setBusy(true);
    setNote('');
    try {
      setPhoto(await loadImageFile(file));
      setSource('photo');
    } catch {
      setNote(tr('dup_error'));
    } finally {
      setBusy(false);
    }
  }

  async function save(kind) {
    setBusy(true);
    setNote('');
    try {
      const result = await saveBlobFile(await photoSheetFile(img, options, kind), `trendy-${count}-copies.${kind}`);
      if (result?.ok) { tally('sheet.photos'); setNote(tr('dup_saved')); }
      else if (!result?.cancelled) setNote(tr('dup_error'));
    } catch {
      setNote(tr('dup_error'));
    } finally {
      setBusy(false);
    }
  }

  async function paintPage() {
    setBusy(true);
    setNote('');
    try {
      const outline = source === 'photo' && !asLines
        ? await photoToColoringImage(base, { style: 'lines', detail: 52 })
        : img;
      const canvas = document.createElement('canvas');
      drawPhotoSheet(canvas, outline, { ...options, paper: 'square', cutLines: true, solidLines: true, colorful: false });
      const page = new Image();
      page.src = canvas.toDataURL('image/png');
      await page.decode();
      onPaint(page, tr('dup_title'));
    } catch {
      setNote(tr('dup_error'));
      setBusy(false);
    }
  }

  const pill = (active, onClick, text, key = text) => (
    <button key={key} type="button" className={`joy-photo-pill ${active ? 'is-active' : ''}`} aria-pressed={active} disabled={busy} onClick={onClick}>{text}</button>
  );
  const pickInput = (
    <input ref={input} type="file" accept="image/*" hidden onChange={(event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) void choosePhoto(file);
    }} />
  );

  return createPortal(
    <div className="joy-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="joy-modal dup-modal" role="dialog" aria-modal="true" aria-labelledby="dup-title" data-testid="duplicate-window">
        <div className="joy-head">
          <h3 id="dup-title"><Copy size={18} aria-hidden="true" /> {tr('dup_title')}</h3>
          <button ref={closeBtn} type="button" className="joy-close" aria-label={tr('dup_close')} onClick={onClose}><X size={18} /></button>
        </div>
        {pickInput}
        <div className="dup-row" role="group" aria-label={tr('dup_title')}>
          {picture && pill(source === 'picture', () => { setSource('picture'); setAsLines(false); }, tr('dup_current'))}
          <button type="button" className={`joy-photo-pill ${source === 'photo' ? 'is-active' : ''}`} disabled={busy} onClick={() => input.current?.click()} data-testid="duplicate-choose">
            <ImageIcon size={15} aria-hidden="true" /> {photo ? tr('photo_change') : tr('dup_choose')}
          </button>
          <button type="button" className="joy-photo-pill" disabled={busy} onClick={() => takePhoto((file) => void choosePhoto(file))} data-testid="duplicate-take-photo">
            <Camera size={15} aria-hidden="true" /> {tr('cam_take')}
          </button>
        </div>
        <div className={`dup-stage ${img ? '' : 'is-empty'}`} aria-busy={busy}>
          {img
            ? <canvas ref={preview} role="img" aria-label={tr('dup_count', { n: count })} />
            : <button type="button" className="dup-drop" disabled={busy} onClick={() => input.current?.click()}><ImageIcon size={30} aria-hidden="true" /><span>{tr('dup_empty')}</span></button>}
        </div>
        <div className="dup-field">
          <span>{tr('dup_design')}</span>
          <div className="dup-row is-designs" role="group" aria-label={tr('dup_design')}>
            {DESIGNS.map((id) => (
              <button key={id} type="button" className={`joy-photo-pill ${design === id ? 'is-active' : ''}`} aria-pressed={design === id} disabled={busy} onClick={() => setDesign(id)} data-testid={`duplicate-${id}`}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">{ICONS[id]}</svg>
                <span>{tr(`dup_d_${id}`)}</span>
              </button>
            ))}
          </div>
          <div className="dup-row">
            {pill(mixed, () => { setMixed(!mixed); if (!mixed && count === 2) setCount(6); }, tr('dup_mixed'))}
            {pill(colorful, () => setColorful((v) => !v), tr('dup_colorful'))}
          </div>
        </div>
        <div className="dup-field">
          <span>{tr('dup_copies')}</span>
          <div className="dup-row is-counts" role="group" aria-label={tr('dup_copies')}>{COPY_COUNTS.map((n) => pill(count === n, () => { setCount(n); if (n === 2) setMixed(false); }, String(n)))}</div>
        </div>
        <div className="dup-field">
          <span>{tr('dup_look')}</span>
          <div className="dup-row" role="group" aria-label={tr('dup_look')}>
            {source === 'photo' && pill(!asLines, () => setAsLines(false), tr('dup_photo'))}
            {source === 'photo' && pill(asLines, () => setAsLines(true), tr('photo_lines'))}
            {!alwaysFills(design) && pill(fit === 'fill', () => setFit(fit === 'fill' ? 'whole' : 'fill'), tr('dup_fill'))}
            {pill(cutLines, () => setCutLines((v) => !v), tr('dup_cut'))}
          </div>
        </div>
        <div className="dup-field">
          <span>{tr('dup_paper')}</span>
          <div className="dup-row" role="group" aria-label={tr('dup_paper')}>{Object.values(PAPER_SIZES).map((p) => pill(paper === p.id, () => setPaper(p.id), p.label, p.id))}</div>
        </div>
        <input className="dup-label" type="text" maxLength={40} value={label} placeholder={tr('dup_name')} aria-label={tr('dup_name')} onChange={(event) => setLabel(event.target.value)} />
        <div className="dup-actions">
          <button type="button" className="is-main" disabled={!img || busy} onClick={() => save('pdf')} data-testid="duplicate-pdf"><FileText size={17} aria-hidden="true" /> {tr('dup_pdf')}</button>
          <button type="button" disabled={!img || busy} onClick={() => save('png')} data-testid="duplicate-png"><ImageIcon size={17} aria-hidden="true" /> {tr('dup_png')}</button>
          {onPaint && <button type="button" disabled={!img || busy} onClick={paintPage} data-testid="duplicate-paint"><Brush size={17} aria-hidden="true" /> {tr('dup_paint')}</button>}
        </div>
        <p className="dup-note" role="status">{note || tr('dup_private')}</p>
      </div>
    </div>,
    document.body,
  );
}
