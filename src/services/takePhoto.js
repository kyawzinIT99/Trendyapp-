import { readStudioLang, tStudio } from './studioLocale.js';

/**
 * Open the camera and hand the picture to onPhoto(file). Must be called from a tap.
 * Phones and tablets use their own camera app (works offline, in the apps too);
 * computers have none to open, so they get a small webcam window.
 */
export function takePhoto(onPhoto) {
  if (window.matchMedia?.('(pointer: coarse)').matches || !navigator.mediaDevices?.getUserMedia) {
    document.querySelector('[data-take-photo]')?.remove();
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.dataset.takePhoto = '';
    input.hidden = true;
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.remove();
      if (file) onPhoto(file);
    });
    // Safari can drop the result of an input that is not in the page.
    document.body.append(input);
    input.click();
    return;
  }
  void openWebcam(onPhoto);
}

async function openWebcam(onPhoto) {
  const tr = (key) => tStudio(readStudioLang('en'), key);
  const dialog = document.createElement('dialog');
  dialog.dataset.testid = 'webcam-window';
  dialog.style.cssText = 'border:0;border-radius:20px;padding:16px;width:min(560px,calc(100vw - 32px));background:#fff;color:#17324d;font:inherit';
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.style.cssText = 'display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#10233a;border-radius:12px';
  const note = document.createElement('p');
  note.setAttribute('role', 'alert');
  note.style.cssText = 'margin:10px 0 0;font-weight:700';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;margin-top:12px';
  const button = (label, colors) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = label;
    el.style.cssText = `flex:1;min-height:48px;border:0;border-radius:12px;font:inherit;font-weight:800;cursor:pointer;${colors}`;
    row.append(el);
    return el;
  };
  const close = button(tr('dup_close'), 'background:#e8eef4;color:#17324d');
  const snap = button(tr('cam_take'), 'background:#0e6f53;color:#fff');
  snap.hidden = true;
  dialog.append(video, note, row);
  document.body.append(dialog);

  let stream = null;
  const stop = () => stream?.getTracks().forEach((track) => track.stop());
  dialog.addEventListener('close', () => { stop(); dialog.remove(); });
  close.addEventListener('click', () => dialog.close());
  snap.addEventListener('click', () => {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      dialog.close();
      if (blob) onPhoto(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.92);
  });
  dialog.showModal();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } }, audio: false });
    if (!dialog.isConnected) { stop(); return; }
    video.srcObject = stream;
    await video.play();
    snap.hidden = false;
  } catch {
    if (!dialog.isConnected) return;
    video.hidden = true;
    video.style.display = 'none';
    note.textContent = tr('cam_error');
  }
}
