import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageUp, SwitchCamera, X } from 'lucide-react';
import { personMask } from './aiBgRemoval.js';
import { findHead } from './idPhoto.js';
import { facePoints } from './facePoints.js';
import { NECK_MIN, cameraCrop, faceLight, guideHint, headFromPoints, neckShare, steadyHint } from './idGuide.js';
import IdFrame from './IdFrame.jsx';

const MW = 240, MH = 320;
const cropOf = (v, face) => cameraCrop(v.videoWidth, v.videoHeight, face === 'user'), zoomOf = (v, face) => cropOf(v, face).zoom;

/** Live camera with a face oval. Everything stays on the device; the camera stops when this closes. */
export default function IdCamera({ t, onPhoto, onClose, onOther }) {
  const video = useRef(null), stream = useRef(null), box = useRef(null), taken = useRef(false);
  const [face, setFace] = useState('user'), [zoom, setZoom] = useState(1);
  const [state, setState] = useState('wait');
  const [hint, setHint] = useState('busy'); // Until the camera has really looked once, nobody is told to move.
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
    // One small picture for all looks: a new one each time fills the memory of a phone.
    const small = document.createElement('canvas'); small.width = MW; small.height = MH;
    const g = small.getContext('2d', { willReadFrequently: true });
    let gone = false, timer = 0, steady = { hint: 'busy', seen: '', times: 0 }, held = false;
    const stop = () => { stream.current?.getTracks().forEach((x) => x.stop()); stream.current = null; };
    const watch = async () => {
      const v = video.current;
      if (gone) return;
      if (v?.videoWidth) {
        try {
          // Look at exactly the part the person sees.
          const c = cropOf(v, face);
          g.drawImage(v, c.x, c.y, c.w, c.h, 0, 0, MW, MH);
          // First the face itself, which also works before a busy wall or beside other people; then the shape of the person.
          let head = headFromPoints(await facePoints(small).catch(() => null));
          if (!head) head = findHead((await personMask(small, MW, MH)).mask, MW, MH);
          if (gone) return;
          const rgba = g.getImageData(0, 0, MW, MH).data;
          const place = guideHint(head, MW, MH, faceLight(rgba, MW, MH, head), held, face === 'user');
          held = place === 'cam_good';
          // The face is right. An outfit also needs the person's own neck, so a hidden neck gets a reminder.
          steady = steadyHint(steady, held && (neckShare(rgba, MW, MH, head) ?? 1) < NECK_MIN ? 'cam_neck' : place);
          setHint(steady.hint);
          // Only numbers, only on the screen of this device: they show why a place is not good yet.
          const say = box.current?.querySelector('[data-testid="id-hint"]'), n = (v, d = 2) => (v == null ? '-' : v.toFixed(d));
          if (say) say.dataset.look = head ? `${place} tall ${n((head.chin - head.top) / MH)} top ${n(head.top / MH)} chin ${n(head.chin / MH)} cx ${n(head.cx / MW)} down ${n(head.down, 0)} side ${n(head.side, 0)} light ${n(faceLight(rgba, MW, MH, head), 0)} neck ${n(neckShare(rgba, MW, MH, head))}` : 'no face';
        } catch { if (gone) return; setHint('cam_face'); } // One bad picture never stops the guide.
      }
      timer = setTimeout(watch, 180);
    };
    (async () => {
      setState('wait'); setHint('busy'); stop();
      try {
        const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: face, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        if (gone) { got.getTracks().forEach((x) => x.stop()); return; }
        stream.current = got; video.current.srcObject = got;
        await video.current.play();
        if (!gone) { setState('on'); void watch(); }
      } catch { if (!gone) setState('no'); }
    })();
    return () => { gone = true; clearTimeout(timer); stop(); small.width = small.height = 0; };
  }, [face]);

  const shoot = () => {
    const v = video.current;
    // Two quick taps are one photo.
    if (!v?.videoWidth || taken.current) return;
    taken.current = true;
    // The whole picture, not only the part on the screen: a visa photo needs room above and beside the head. framePhoto() cuts it around the face.
    const canvas = document.createElement('canvas'); canvas.width = v.videoWidth; canvas.height = v.videoHeight;
    canvas.getContext('2d').drawImage(v, 0, 0);
    const raw = atob(canvas.toDataURL('image/jpeg', 0.95).split(',')[1]);
    canvas.width = canvas.height = 0;
    onPhoto(new File([Uint8Array.from(raw, (x) => x.charCodeAt(0))], 'photo.jpg', { type: 'image/jpeg' }));
  };

  // The place is right with a hidden neck too: that is only a tip.
  const good = state === 'on' && (hint === 'cam_good' || hint === 'cam_neck');
  return createPortal(<div className="id-cam" role="dialog" aria-modal="true" aria-label={t('take')} data-testid="id-camera" ref={box} tabIndex={-1}>
    <div className="id-cam-top"><p role="status" className={good ? 'is-good' : ''} data-testid="id-hint">{t(state === 'no' ? 'cam_no' : state === 'wait' ? 'busy' : hint)}</p><button type="button" aria-label={t('close')} onClick={onClose} data-testid="id-cam-close"><X size={24} /></button></div>
    <div className={`id-cam-view ${good ? 'is-good' : ''}`}>
      <video ref={video} muted playsInline className={face === 'user' ? 'is-mirror' : ''} style={{ '--zoom': zoom }} onLoadedMetadata={(e) => setZoom(zoomOf(e.target, face))} onResize={(e) => setZoom(zoomOf(e.target, face))} />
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
