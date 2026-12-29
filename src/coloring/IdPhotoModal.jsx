import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Download, Image as ImageIcon, Printer, Share2, UserPlus, UserRound, X, Sparkles, Brush } from 'lucide-react';
import { personMask, runAiBackgroundRemoval } from './aiBgRemoval.js';
import { loadImageFile } from './photoToColoring.js';
import IdAlign from './IdAlign.jsx';
import IdEditor from './IdEditor.jsx';
import { NO_EDIT, NO_WEAR, TEXTURES, cutOut, withStrokes } from './idEdit.js';
import IdCamera from './IdCamera.jsx';
import IdShop from './IdShop.jsx';
import { shopSheet } from './idShop.js';
import { COLOURS, LOOKS, LOOKS_ROUND, OUTFITS, isRobe, lookKey } from './idOutfits.js';
import { facePoints, readyFacePoints } from './facePoints.js';
import { framePhoto } from './idFrame.js';
import { outfitImage, readyOutfits } from './idWardrobe.js';
import { FRAME, ID_PAPERS, ID_SIZES, ID_WALLS, autoPlace, autoVeil, autoWear, clothesEdge, coversFrame, drawIdPhoto, drawIdSheet, findHead, joinMasks, measureFace, mendFace, frameWidth, headGuide, idSheet, jpegFile, refineMask, sheetPdf, zoomPlace, tooClose } from './idPhoto.js';
import { tId } from './idPhotoWords.js';
import { hasLibraryPicker, pickLibraryPhoto, printPageFile, saveBlobFile, shareBlobFile } from '../services/nativeDownload.js';
import { tally } from '../report.js';
import { takePhoto } from '../services/takePhoto.js';
import './idphoto.css';

// Private test: only a build made with VITE_SHOP_LAB=1 has the page for photo shops.
const SHOP = import.meta.env.VITE_SHOP_LAB === '1';
// Kept in memory only, so closing this window by mistake does not lose the customers. Gone when the app closes.
let waiting = [];

const shrink = (img, max) => {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
};

/** Only the outfits that fit the real neck, or the own clothes when none does. */
const fitting = (list) => { const good = list.filter((c) => c.fits); return good.length ? good : list.slice(0, 1); };

const coversCorners = (shot, place, size) => !shot.inside || [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => shot.inside((a * frameWidth(size) - place.x) / place.s / shot.photo.width, (b * FRAME - place.y) / place.s / shot.photo.height));

/** Visa and job photos: one photo, exact sizes, many copies. Nothing leaves the device. */
export default function IdPhotoModal({ lang = 'en', onClose }) {
  const t = (key, vars) => tId(lang, key, vars);
  const view = useRef(null), sheet = useRef(null), input = useRef(null), closeBtn = useRef(null), drag = useRef(null);
  const [kind, setKind] = useState('visa');
  const [shot, setShot] = useState(null);
  const [size, setSize] = useState('35x45');
  const [base, setBase] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [move, setMove] = useState({ x: 0, y: 0 });
  const [adult, setAdult] = useState(false);
  const [own, setOwn] = useState(true);
  const [suit, setSuit] = useState({ ...LOOKS[0], robe: lang === 'th' ? 'saffron' : 'maroon' });
  const [camera, setCamera] = useState(false);
  const [near, setNear] = useState(false), [hidden, setHidden] = useState(''); // '', 'little' or 'none': how much neck an outfit found
  const [aligning, setAligning] = useState(null);
  const [people, keepPeople] = useState(waiting), [shopPaper, setShopPaper] = useState('photo');
  const setPeople = (list) => { waiting = list; keepPeople(list); };
  const [wear, setWear] = useState(NO_WEAR);
  const [edit, setEdit] = useState(NO_EDIT), [editing, setEditing] = useState(false);
  const [light, setLight] = useState(0);
  const [natural, setNatural] = useState(false);
  const [wall, setWall] = useState(ID_WALLS[0]);
  const [paper, setPaper] = useState('photo');
  const [copies, setCopies] = useState(0);
  const [mixed, setMixed] = useState(false);
  const [file, setFile] = useState('pdf');
  const [art, setArt] = useState({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const job = useRef(0), quiet = useRef(0); // The newest photo wins; taps before this moment do nothing.
  const closing = useRef(onClose); closing.current = onClose;

  useEffect(() => {
    tally('id.open');
    const before = document.activeElement, overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; closeBtn.current?.focus(); void readyOutfits(); void readyFacePoints();
    const key = (e) => { if (e.key === 'Escape') closing.current?.(); };
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', key); before?.focus?.(); };
  }, []);

  const wearing = kind === 'job' && adult && !own ? suit : null;
  const place = useMemo(() => { if (!base) return null; const p = zoomPlace(base, zoom, size, kind); return { ...p, x: p.x + move.x, y: p.y + move.y }; }, [base, zoom, move, size, kind]);
  // The outfit follows the person; the two sliders only add to that.
  const worn = (id) => { const auto = (id?.style === 'habit' ? autoVeil : autoWear)(shot.face, place, size); return { ...wear, scale: auto.scale * wear.scale, dy: auto.dy + wear.dy, dx: auto.dx, mx: wear.dx }; };
  // The cut-out with the person's own corrections. The photo and the first cut-out stay as they are.
  const base0 = useMemo(() => (shot ? (edit.texture === 'auto' ? shot.cut : cutOut(shot.source, TEXTURES[edit.texture])) : null), [shot, edit.texture]);
  const made = useMemo(() => (shot ? withStrokes(base0, shot.photo, edit.strokes, shot.face) : null), [base0, edit.strokes]);
  const look = (id, height) => ({ photo: shot.photo, cut: made.cut, keepMask: made.keep, picks: edit, place, size, kind, wall, outfit: id ? art[lookKey(id)] : null, face: shot.face, wear: worn(id), light, natural, height });
  // How each outfit sits on the photo that is on screen. The page and the saved, shared or printed file use exactly this.
  const fits = useRef({}), same = (id, height) => ({ ...look(id, height), fit: id ? fits.current[lookKey(id)] : undefined });

  // With a different outfit in each row, only as many outfits as the page has rows.
  const looksFor = () => (mixed && wearing && !isRobe(wearing) ? [wearing, ...(wearing.style === 'round' ? LOOKS_ROUND : LOOKS).filter((x) => lookKey(x) !== lookKey(wearing))].slice(0, Math.max(3, idSheet(size, paper, copies).rows)) : [wearing]);

  const needed = looksFor().filter(Boolean), missing = needed.filter((x) => !art[lookKey(x)]).map(lookKey).join();
  useEffect(() => {
    if (!missing) return undefined;
    let gone = false;
    Promise.all(needed.map(async (x) => [lookKey(x), await outfitImage(x)])).then((all) => { if (!gone) setArt((a) => ({ ...a, ...Object.fromEntries(all) })); }).catch(() => { if (!gone) setNote(t('error')); });
    return () => { gone = true; };
  }, [missing]);

  const align = (from = shot, k = kind, sz = size) => {
    if (!from) return;
    const p = autoPlace(from.face, sz, k);
    setBase(p); setZoom(1); setMove({ x: 0, y: 0 });
    setWear(NO_WEAR);
  };

  useEffect(() => {
    if (!shot || !place || !view.current || missing) return undefined;
    const draw = () => {
      const canvas = drawIdPhoto(view.current, look(wearing, 620));
      // Too little neck for this outfit: the photo keeps the own clothes, and a message says how to take a better one.
      setHidden(!wearing || isRobe(wearing) && wearing.style === 'habit' ? '' : !canvas.fits ? 'none' : canvas.fit?.close < 0.6 ? 'little' : '');
      fits.current = wearing ? { [lookKey(wearing)]: canvas.fit } : {};
      const looks = fitting(looksFor().map((id) => { const c = drawIdPhoto(document.createElement('canvas'), same(id, 260)); if (id) fits.current[lookKey(id)] = c.fit; return c; }));
      drawIdSheet(sheet.current, looks, size, paper, copies, 60);
      // Where the head belongs. Only on screen, never in the saved photo.
      const ctx = canvas.getContext('2d'), k = 620 / FRAME, [a, b] = headGuide(size, kind), cx = frameWidth(size) / 2 * k;
      ctx.lineWidth = 2.5; ctx.setLineDash([9, 7]);
      for (const [colour, off] of [['rgba(255,255,255,.9)', 1.5], ['rgba(0,107,89,.95)', 0]]) { ctx.strokeStyle = colour; ctx.beginPath(); ctx.ellipse(cx + off, (a + b) / 2 * k + off, (b - a) * 0.37 * k, (b - a) / 2 * k, 0, 0, 7); ctx.stroke(); }
    };
    if (!editing) { draw(); return undefined; }
    // Behind the open editor the page waits until the finger rests, so dragging stays smooth.
    const later = setTimeout(draw, 200); return () => clearTimeout(later);
  });

  // In the iPhone app only the photo library opens: the file button there would offer a second camera, without the frame.
  const fromLibrary = () => {
    if (!hasLibraryPicker()) { input.current?.click(); return; }
    pickLibraryPhoto().then((f) => { if (f) void choose(f); }, () => setNote(t('error')));
  };
  // A chosen photo first comes into the same frame as the camera, already in the right place.
  async function choose(file) {
    setBusy(true); setNote('');
    try {
      const img = await loadImageFile(file), framed = (await framePhoto(img, facePoints).catch(() => null)) || { photo: shrink(img, 2400) };
      const small = shrink(framed.photo, 1000), f = await facePoints(small).catch(() => null), k = framed.photo.width / small.width;
      const face = f && { chin: f.chin[1] * k, top: (f.chin[1] - 1.36 * Math.hypot(f.chin[0] - f.brow[0], f.chin[1] - f.brow[1])) * k, cx: (f.jaw[0][0] + f.jaw.at(-1)[0]) / 2 * k };
      setAligning({ ...framed, face });
    } catch { setNote(t('error')); } finally { setBusy(false); }
  }
  const use = (cut) => {
    const { photo, inside } = aligning; setAligning(null);
    if (!cut) { void open(null, { photo, inside }); return; }
    const c = document.createElement('canvas'); c.width = cut.w; c.height = cut.h; c.getContext('2d').drawImage(photo, -cut.x, -cut.y);
    void open(null, { photo: c, inside: inside && ((u, v) => inside((cut.x + u * cut.w) / photo.width, (cut.y + v * cut.h) / photo.height)), oval: cut.oval });
  };

  async function open(file, ready = null) {
    const mine = job.current += 1;
    setBusy(true); setNote('');
    try {
      // Any photo, taken or chosen, is first made upright and put around the face like the oval of the camera does.
      const img = ready ? null : await loadImageFile(file), framed = ready || await framePhoto(img, facePoints).catch(() => null), photo = framed?.photo || shrink(img, 2400);
      const small = await runAiBackgroundRemoval(photo, { threshold: 0.58, softness: 0.26 });
      const rough = new Image(); rough.src = small.dataUrl; await rough.decode();
      // Real points on the face make the chin, the jaw and the neck exact.
      const seen = shrink(photo, 1000), points = await facePoints(seen).catch(() => null), up = photo.width / seen.width, at = (p) => [p[0] * up, p[1] * up];
      const cut = shrink(photo, 1800), ctx = cut.getContext('2d'), im = ctx.getImageData(0, 0, cut.width, cut.height);
      const soft = document.createElement('canvas'); soft.width = cut.width; soft.height = cut.height;
      const sc = soft.getContext('2d'); sc.drawImage(rough, 0, 0, cut.width, cut.height);
      const rd = sc.getImageData(0, 0, cut.width, cut.height).data, raw = Uint8Array.from({ length: rd.length / 4 }, (_, i) => rd[i * 4 + 3]);
      let rough8 = raw;
      if (points) {
        // Look once more at the head alone: more detail for hair and ears.
        const u = cut.width / seen.width, p = (q) => [q[0] * u, q[1] * u], here = { jaw: points.jaw.map(p), chin: p(points.chin), brow: p(points.brow), eyes: points.eyes.map(p), mouthY: points.mouthY * u };
        const tall = here.chin[1] - here.brow[1], side = Math.round(tall * 2.5), bx = Math.round((here.jaw[0][0] + here.jaw.at(-1)[0] - side) / 2), by = Math.round(here.chin[1] - side * 0.72), head = document.createElement('canvas');
        head.width = head.height = 512; head.getContext('2d').drawImage(cut, bx, by, side, side, 0, 0, 512, 512);
        const near = await personMask(head, 512, 512).then((v) => v.mask).catch(() => null);
        if (near) rough8 = joinMasks(raw, cut.width, cut.height, near, 512, bx, by, side);
        rough8 = mendFace(im.data, rough8, cut.width, cut.height, here);
      }
      if (points) {
        // Other people beside the head do not belong in the picture.
        const u = cut.width / seen.width, l = points.jaw[0][0] * u, r = points.jaw.at(-1)[0] * u, m = (l + r) / 2, wide = r - l, end = Math.min(cut.height, Math.round(points.chin[1] * u));
        for (let y = 0; y < end; y += 1) for (let x = 0; x < cut.width; x += 1) { const f = (Math.abs(x - m) / wide - 1.15) / 0.12; if (f > 0) rough8[y * cut.width + x] *= Math.max(0, 1 - f); }
      }
      const fine = refineMask(im.data, rough8, cut.width, cut.height); let held = null;
      if (points) {
        // A white shirt in front of a white wall: follow the faint line of the shoulders and the collar.
        const u = cut.width / seen.width; held = new Uint8ClampedArray(fine.length);
        clothesEdge(im.data, fine, cut.width, cut.height, { chin: points.chin[1] * u, cx: points.chin[0] * u, tall: (points.chin[1] - points.brow[1]) * u }, held);
      }
      fine.forEach((v, i) => { im.data[i * 4 + 3] = v; });
      // Once for each photo, so that moving it stays quick. A finished photo is about 2.6 times as high as brow to chin.
      const high = points ? (points.chin[1] - points.brow[1]) * cut.width / seen.width * 2.6 : cut.height;
      const source = { data: im.data, w: cut.width, h: cut.height, high, held }, clean = cutOut(source); ctx.clearRect(0, 0, cut.width, cut.height); ctx.drawImage(clean, 0, 0); cut.rim = clean.rim;
      const probe = shrink(cut, 480), px = probe.getContext('2d').getImageData(0, 0, probe.width, probe.height).data;
      const face = findHead(Uint8Array.from({ length: px.length / 4 }, (_, i) => px[i * 4 + 3]), probe.width, probe.height);
      const k = photo.width / probe.width;
      const big = face && { top: face.top * k, chin: face.chin * k, cx: face.cx * k, head: face.head * k, neck: face.neck * k, neckX: face.neckX == null ? null : face.neckX * k, shoulder: face.shoulder == null ? null : face.shoulder * k };
      const exact = points && { jaw: points.jaw.map(at), chin: at(points.chin), brow: at(points.brow), eyes: points.eyes.map(at), mouthY: points.mouthY * up };
      const widthAt = (y) => { const o = Math.min(probe.height - 1, Math.max(0, Math.round(y / k))) * probe.width, on = (x) => x >= 0 && x < probe.width && px[(o + x) * 4 + 3] > 128, m = Math.round((exact ? exact.chin[0] : photo.width / 2) / k); if (!on(m)) return 0; let a = m, b = m; while (on(a - 1)) a -= 1; while (on(b + 1)) b += 1; return (b - a + 1) * k; };
      const next = { photo, cut, source, inside: framed?.inside, face: measureFace(big, exact, widthAt) || framed?.oval || { top: photo.height * 0.12, chin: photo.height * 0.6, cx: photo.width / 2, head: photo.width * 0.4, neck: photo.width * 0.25 } };
      if (mine !== job.current) return;
      quiet.current = performance.now() + 700;
      // A new photo can be another person: own clothes first, and the age is asked again.
      setAdult(false); setOwn(true); setShot(next); setLight(0); setNatural(false); setEdit(NO_EDIT); align(next);
      if (!face && !points) setNote(t('nobody'));
      setNear(Boolean(exact && face && tooClose(exact, next.face.wide, widthAt)));
    } catch { if (mine === job.current) setNote(t('error')); } finally { if (mine === job.current) setBusy(false); }
  }

  // act: 'save', 'share' or 'print'. Printing always uses the whole page.
  // Puts this customer on the shop's page and gets ready for the next one.
  const addPerson = () => {
    const mm = ID_SIZES[size], photo = document.createElement('canvas'), full = drawIdPhoto(document.createElement('canvas'), same(wearing, mm.h / 25.4 * 600));
    photo.width = Math.round(mm.w / 25.4 * 300); photo.height = Math.round(mm.h / 25.4 * 300);
    const ctx = photo.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(full, 0, 0, photo.width, photo.height);
    const one = { id: Date.now(), size, photo, thumb: shrink(photo, 120).toDataURL('image/jpeg', 0.85) };
    const qty = [4, 3, 2, 1].find((n) => shopSheet([...people, { ...one, qty: n }], shopPaper)) || 1; // On a full page too: the list then offers bigger paper or fewer photos.
    setPeople([...people, { ...one, qty }]);
    // The next person is somebody else: the age is asked again.
    setShot(null); setNear(false); setAdult(false); setOwn(true); setNote(t('shop_added'));
  };

  async function finish(act) {
    const what = act === 'print' ? 'print' : file;
    setBusy(true); setNote('');
    try {
      await new Promise((r) => { setTimeout(r, 30); });
      const full = (id) => drawIdPhoto(document.createElement('canvas'), same(id, ID_SIZES[size].h / 25.4 * 600));
      const tag = `trendy-${kind}-photo-${size}`;
      const send = act === 'share' ? shareBlobFile : saveBlobFile;
      let result;
      if (what === 'one') result = await send(await jpegFile(full(wearing), 600), `${tag}.jpg`);
      else {
        const looks = fitting(looksFor().map(full));
        const page = document.createElement('canvas'), plan = drawIdSheet(page, looks, size, paper, copies);
        if (what === 'print') result = await printPageFile({ pdf: await sheetPdf(page, plan), picture: () => jpegFile(page, 300), page: { w: plan.w, h: plan.h }, name: tag });
        else result = what === 'pdf' ? await send(await sheetPdf(page, plan), `${tag}-page.pdf`) : await send(await jpegFile(page, 300), `${tag}-page.jpg`);
      }
      if (result?.ok) tally('id.save');
      if (result?.ok) setNote(t(act === 'save' ? 'saved' : act === 'print' ? 'printed' : 'private')); else if (!result?.cancelled) setNote(t('error'));
    } catch { setNote(t('error')); } finally { setBusy(false); }
  }

  const pull = {
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, from: move, k: FRAME / e.currentTarget.getBoundingClientRect().height }; },
    onPointerMove: (e) => { const d = drag.current; if (d) setMove({ x: d.from.x + (e.clientX - d.x) * d.k, y: d.from.y + (e.clientY - d.y) * d.k }); },
    onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; },
    onKeyDown: (e) => { const s = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key]; if (s) { e.preventDefault(); setMove((m) => ({ x: m.x + s[0], y: m.y + s[1] })); } },
  };
  const pill = (on, onClick, label, id) => <button key={id} type="button" data-testid={`id-${id}`} className={`joy-photo-pill ${on ? 'is-active' : ''}`} aria-pressed={on} disabled={busy} onClick={onClick}>{label}</button>;
  const field = (name, row) => <div className="dup-field"><span>{t(name)}</span><div className="dup-row" role="group" aria-label={t(name)}>{row}</div></div>;
  const slide = (name, value, min, max, set) => <label className="id-slide"><span>{t(name)}</span><input type="range" min={min} max={max} step="0.01" value={value} disabled={busy} data-testid={`id-${name}`} onChange={(e) => set(Number(e.target.value))} /></label>;
  // One tap: head in the oval and clothes on the neck. The skin stays as the camera took it.
  const auto = () => {
    align(); setNatural(false); setLight(0); setEdit(NO_EDIT); setNote(t(kind === 'job' ? 'auto_done' : 'auto_visa'));
  };
  const kindTo = (k) => { setKind(k); align(shot, k); };
  const gap = shot && place && kind === 'visa' && (!coversFrame(place, shot.photo.width, shot.photo.height, size) || !coversCorners(shot, place, size));

  // Right under the photo, so a change of clothes is seen at once.
  const clothes = kind === 'job' && adult && <>
    {adult && field('outfit', <>{pill(own, () => setOwn(true), t('own'), 'own')}{Object.keys(OUTFITS).map((id) => pill(!own && suit.style === id, () => { setOwn(false); setSuit((x) => ({ ...x, style: id })); }, t(id), id))}</>)}
    {wearing && OUTFITS[suit.style].map((part) => <div className="dup-field" key={part}><span>{t(`c_${part}`)}: {t(`k_${suit[part]}`)}</span><div className="id-field-row" role="group" aria-label={t(`c_${part}`)}>{Object.entries(COLOURS[part]).map(([id, shades]) => <button key={id} type="button" className="id-swatch" aria-label={t(`k_${id}`)} aria-pressed={suit[part] === id} disabled={busy} data-testid={`id-${part}-${id}`} onClick={() => setSuit((x) => ({ ...x, [part]: id }))}><i style={{ background: `rgb(${shades})` }} /></button>)}</div></div>)}
    {wearing && <div className="id-slides">{slide('wear', wear.scale, 0.75, 1.6, (scale) => setWear((w) => ({ ...w, scale })))}{slide('lift', -wear.dy, -75, 45, (v) => setWear((w) => ({ ...w, dy: -v })))}</div>}
  </>;

  // Only the X closes this window: a thumb on the edge of the phone must never throw a photo away.
  // A second tap on the camera button lands on what is behind the camera, like Share. It was meant for the camera, so it does nothing.
  return createPortal(<div className="joy-backdrop" role="presentation" onClickCapture={(e) => { if (e.nativeEvent.timeStamp < quiet.current) { e.preventDefault(); e.stopPropagation(); } }}>
    <div className="joy-modal dup-modal id-modal" role="dialog" aria-modal="true" aria-labelledby="id-title" data-testid="id-window">
      <div className="joy-head"><h3 id="id-title"><UserRound size={18} aria-hidden="true" /> {t('title')}</h3><button ref={closeBtn} type="button" className="joy-close" aria-label={t('close')} onClick={onClose}><X size={18} /></button></div>
      <input ref={input} type="file" accept="image/*" hidden data-testid="id-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void choose(f); }} />
      <div className="id-kinds">{pill(kind === 'visa', () => kindTo('visa'), t('visa'), 'visa')}{pill(kind === 'job', () => kindTo('job'), t('job'), 'job')}</div>
      <p className="id-tip">{t(kind === 'visa' ? 'visa_tip' : 'job_tip')}</p>
      <div className="dup-row id-get">
        <button type="button" className="joy-photo-pill" disabled={busy} onClick={() => (navigator.mediaDevices?.getUserMedia ? setCamera(true) : takePhoto((f) => void choose(f)))} data-testid="id-take"><Camera size={15} aria-hidden="true" /> {t('take')}</button>
        <button type="button" className="joy-photo-pill" disabled={busy} onClick={fromLibrary} data-testid="id-choose"><ImageIcon size={15} aria-hidden="true" /> {t('choose')}</button>
      </div>
      {shot ? <>
        {kind === 'job' && <label className="id-adult"><input type="checkbox" checked={adult} disabled={busy} onChange={(e) => { setAdult(e.target.checked); setOwn(!e.target.checked); }} data-testid="id-adult" /> {t('adult')}</label>}
        {gap && <p className="id-near" role="alert" data-testid="id-gap">{t('gap')}</p>}
        <div className="id-stage" aria-busy={busy} style={{ '--shape': ID_SIZES[size].w / ID_SIZES[size].h }}><canvas ref={view} tabIndex={0} role="img" aria-label={t('fit')} data-testid="id-view" {...pull} /></div>
        {hidden && <p className="id-near" role="alert" data-testid={`id-hidden${hidden === 'little' ? '-little' : ''}`}>{t(hidden === 'none' ? 'hidden' : 'cam_neck')}</p>}
        {clothes}
        <button type="button" className="id-auto" disabled={busy} onClick={auto} data-testid="id-auto"><Sparkles size={20} aria-hidden="true" /> {t('auto')}</button>
        {kind === 'job' && <button type="button" className="id-auto is-edit" disabled={busy || Boolean(missing)} onClick={() => setEditing(true)} data-testid="id-edit"><Brush size={20} aria-hidden="true" /> {t('edit')}</button>}
        {!gap && <p className="id-tip">{t('fit')}</p>}
        {near && !hidden && <p className="id-near" data-testid="id-near">{t('near')}</p>}
        <div className="id-slides">{slide('zoom', zoom, 0.6, 1.8, setZoom)}<button type="button" className="joy-photo-pill" disabled={busy} onClick={() => align()} data-testid="id-reset">{t('reset')}</button></div>
        {kind === 'job' && <>
          <div className="id-slides">{pill(natural, () => setNatural(!natural), t('natural'), 'natural')}{slide('light', light, 0, 1, setLight)}</div>
          {field('wall', ID_WALLS.map((c, i) => pill(wall === c, () => setWall(c), <><i className="id-dot" style={{ background: c }} />{t(`wall_${i}`)}</>, `wall-${i}`)))}
        </>}
        {field('size', Object.entries(ID_SIZES).map(([id, s]) => pill(size === id, () => { setSize(id); align(shot, kind, id); }, s.label, id)))}
        {field('paper', Object.entries(ID_PAPERS).map(([id, p]) => pill(paper === id, () => setPaper(id), p.label, id)))}
        {field('copies', <>{[1, 4, 8, 0].map((n) => pill(copies === n, () => { setCopies(n); setFile(n === 1 ? 'one' : file === 'one' ? 'pdf' : file); }, n || t('full'), `copies-${n}`))}{wearing && !isRobe(wearing) && pill(mixed, () => setMixed(!mixed), t('mixed'), 'mixed')}</>)}
        <div className="id-sheet"><canvas ref={sheet} role="img" aria-label={t('count', { n: idSheet(size, paper, copies).boxes.length })} /><span>{t('count', { n: idSheet(size, paper, copies).boxes.length })}</span></div>
        {field('file', [['pdf', 'pdf'], ['sheet', 'sheet'], ['one', 'single']].map(([id, word]) => pill(file === id, () => setFile(id), t(word), id)))}
        {SHOP && <button type="button" className="id-shop-add" disabled={busy || gap || Boolean(missing)} onClick={addPerson} data-testid="id-shop-add"><UserPlus size={19} aria-hidden="true" /> {t('shop_add')}</button>}
        <div className="dup-actions">
          <button type="button" className="is-main" disabled={busy || gap || Boolean(missing)} onClick={() => finish('print')} data-testid="id-print"><Printer size={17} aria-hidden="true" /> {t('print')}</button>
          <button type="button" disabled={busy || gap || Boolean(missing)} onClick={() => finish('share')} data-testid="id-share"><Share2 size={17} aria-hidden="true" /> {t('share')}</button>
          <button type="button" disabled={busy || gap || Boolean(missing)} onClick={() => finish('save')} data-testid="id-save"><Download size={17} aria-hidden="true" /> {t('save')}</button>
        </div>
      </> : <><button type="button" className="dup-drop id-drop" disabled={busy} onClick={fromLibrary}><UserRound size={34} aria-hidden="true" /><span>{busy ? t('busy') : t('empty')}</span></button>{clothes}</>}
      {SHOP && !shot && <IdShop t={t} people={people} setPeople={setPeople} paper={shopPaper} setPaper={setShopPaper} />}
      <p className="dup-note" role="status" data-testid="id-note">{busy ? t('busy') : note || t('private')}</p>
    </div>
    {editing && shot && !missing && <IdEditor t={t} photo={shot.photo} place={place} size={size} value={{ edit, wear, light }} wearing={wearing} look={(height) => look(wearing, height)} blocked={busy || Boolean(gap) || Boolean(missing)} busy={busy} note={note} onChange={(v) => { setEdit(v.edit); setWear(v.wear); setLight(v.light); }} onFinish={finish} onClose={() => setEditing(false)} />}
    {camera && <IdCamera t={t} onClose={() => setCamera(false)} onPhoto={(f) => { quiet.current = performance.now() + 700; setCamera(false); void open(f); }} onOther={() => { setCamera(false); takePhoto((f) => void choose(f)); }} />}
    {aligning && <IdAlign t={t} photo={aligning.photo} face={aligning.face} onUse={use} onClose={() => setAligning(null)} />}
  </div>, document.body);
}
