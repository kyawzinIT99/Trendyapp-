import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageUp, SwitchCamera, X } from 'lucide-react';
import { personMask } from './aiBgRemoval.js';
import { findHead } from './idPhoto.js';
import { NECK_MIN, faceLight, guideHint, neckShare, steadyHint } from './idGuide.js';
import IdFrame from './IdFrame.jsx';

const MW = 144, MH = 192;

/** Live camera with a face oval. Everything stays on the device; the camera stops when this closes. */
export default function IdCamera({ t, onPhoto, onClose, onOther }) {
  const video = useRef(null), stream = useRef(null), box = useRef(null);
  const [face, setFace] = useState('user'), [zoom, setZoom] = useState(1);
  const [state, setState] = useState('wait');
  const [hint, setHint] = useState('cam_face');
  const leave = useRef(onClose); leave.current = onClose;

  useEffect(() => {
    const before = document.activeElement; box.current?.focus();
    // Only the camera closes, not the photo window behind it.
    const key = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); leave.current(); } };
    const hide = () => { if (document.hidden) leave.current(); };
    window.addEventListener('keydown', key, true); document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', hide); before?.focus?.(); };
  }, []);

  useEffect(() => {
    let gone = false, timer = 0, steady = { hint: 'cam_face', seen: '', times: 0 }, held = false;
    const stop = () => { stream.current?.getTracks().forEach((x) => x.stop()); stream.current = null; };
    const watch = async () => {
      const v = video.current;
      if (gone) return;
      if (v?.videoWidth) {
        try {
          // Look at exactly the part the person sees.
          const c = cropOf(v), small = document.createElement('canvas'); small.width = MW; small.height = MH;
          small.getContext('2d').drawImage(v, c.x, c.y, c.w, c.h, 0, 0, MW, MH);
          const { mask, rgba } = await personMask(small, MW, MH);
          if (gone) return;
          const head = findHead(mask, MW, MH);
          const place = guideHint(head, MW, MH, faceLight(rgba, MW, MH, head), held);
          held = place === 'cam_good';
          // The face is right. An outfit also needs the person's own neck, so a hidden neck gets a reminder.
          steady = steadyHint(steady, held && (neckShare(rgba, MW, MH, head) ?? 1) < NECK_MIN ? 'cam_neck' : place);
          setHint(steady.hint);
        } catch { if (!gone) setHint('cam_face'); return; }
      }
      timer = setTimeout(watch, 180);
    };
    (async () => {
      setState('wait'); stop();
      try {
        const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: face, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        if (gone) { got.getTracks().forEach((x) => x.stop()); return; }
        stream.current = got; video.current.srcObject = got;
        await video.current.play();
        if (!gone) { setState('on'); void watch(); }
      } catch { if (!gone) setState('no'); }
    })();
    return () => { gone = true; clearTimeout(timer); stop(); };
  }, [face]);

  const shoot = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = cropOf(v), canvas = document.createElement('canvas'); canvas.width = Math.round(c.w); canvas.height = Math.round(c.h);
    canvas.getContext('2d').drawImage(v, c.x, c.y, c.w, c.h, 0, 0, canvas.width, canvas.height);
    const raw = atob(canvas.toDataURL('image/jpeg', 0.95).split(',')[1]);
    onPhoto(new File([Uint8Array.from(raw, (x) => x.charCodeAt(0))], 'photo.jpg', { type: 'image/jpeg' }));
  };

  // The place is right with a hidden neck too: that is only a tip.
  const good = state === 'on' && (hint === 'cam_good' || hint === 'cam_neck');
  return createPortal(<div className="id-cam" role="dialog" aria-modal="true" aria-label={t('take')} data-testid="id-camera" ref={box} tabIndex={-1}>
    <div className="id-cam-top"><p role="status" className={good ? 'is-good' : ''} data-testid="id-hint">{t(state === 'no' ? 'cam_no' : state === 'wait' ? 'busy' : hint)}</p><button type="button" aria-label={t('close')} onClick={onClose} data-testid="id-cam-close"><X size={24} /></button></div>
    <div className={`id-cam-view ${good ? 'is-good' : ''}`}>
      <video ref={video} muted playsInline className={face === 'user' ? 'is-mirror' : ''} style={{ '--zoom': zoom }} onLoadedMetadata={(e) => setZoom(zoomOf(e.target))} onResize={(e) => setZoom(zoomOf(e.target))} />
      {state !== 'no' && <IdFrame />}
      {state === 'no' && <button type="button" className="id-cam-other" onClick={onOther} data-testid="id-cam-other"><ImageUp size={18} aria-hidden="true" /> {t('cam_other')}</button>}
    </div>
    <div className="id-cam-bar">
      <span />
      <button type="button" className="id-shoot" aria-label={t('take')} disabled={state !== 'on'} onClick={shoot} data-testid="id-shoot"><i /></button>
      <button type="button" className="id-turn" aria-label={t('cam_turn')} disabled={state === 'wait'} onClick={() => setFace(face === 'user' ? 'environment' : 'user')} data-testid="id-turn"><SwitchCamera size={24} /></button>
    </div>
  </div>, document.body);
}

// Phones have a wide lens: a face that fills the oval would be so near that the cheeks look big and hide the ears.
// Shown a little bigger, the same face fills it at arm's length, as in a photo shop. Computer cameras are far enough already.
const zoomOf = (v) => (v.videoHeight > v.videoWidth ? 1.4 : 1);
// The middle 3 : 4 part of the camera picture, as shown on screen.
function cropOf(v) {
  const w = Math.min(v.videoWidth, v.videoHeight * 0.75) / zoomOf(v), h = w / 0.75;
  return { x: (v.videoWidth - w) / 2, y: (v.videoHeight - h) / 2, w, h };
}
