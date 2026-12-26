/**
 * Cross-platform file downloader for Web, Android Capacitor, and iOS Capacitor.
 * - Android native: saves directly to Gallery (Pictures/Trendy Studio),
 *   Movies/Trendy Studio, or Downloads/Trendy Studio via MediaStore bridge
 *   (and streams bundled assets directly from APK assets to save memory).
 * - iOS native: presents UIActivityViewController ("Save Image" / "Save to Files")
 *   via WKScriptMessageHandler (no user-gesture timeout after async fetch/export),
 *   falling back to navigator.share when unavailable.
 * - Web browsers: triggers a standard <a download> blob download.
 */

let reqCounter = 0;

function getIosHandler() {
  if (typeof window === 'undefined') return null;
  return window.webkit?.messageHandlers?.TrendyNative || null;
}

function postIosSave(payload, timeoutMs = 120_000) {
  const handler = getIosHandler();
  if (!handler) return Promise.resolve(null);
  reqCounter += 1;
  const id = `save-${Date.now()}-${reqCounter}`;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('trendy-native-save-result', onResult);
      clearTimeout(timer);
      resolve(result);
    };
    const onResult = (event) => {
      const detail = event?.detail;
      if (!detail || detail.id !== id) return;
      finish(detail);
    };
    const timer = setTimeout(() => finish({ ok: false, error: 'Save timed out.' }), timeoutMs);
    window.addEventListener('trendy-native-save-result', onResult);
    try {
      handler.postMessage({ ...payload, id });
    } catch (err) {
      finish({ ok: false, error: err?.message || 'Could not open Share sheet.' });
    }
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Could not read file data.'));
    reader.readAsDataURL(blob);
  });
}

function browserAnchorDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function saveBlobFile(blob, filename = 'trendy-studio-file') {
  if (!blob) return { ok: false, error: 'Empty file.' };
  const safeName = String(filename || 'trendy-studio-file').trim() || 'trendy-studio-file';
  const mimeType = blob.type || (
    safeName.toLowerCase().endsWith('.png') ? 'image/png'
      : safeName.toLowerCase().endsWith('.mp4') ? 'video/mp4'
        : safeName.toLowerCase().endsWith('.pdf') ? 'application/pdf'
          : 'application/octet-stream'
  );

  // 1) Android native bridge -> MediaStore (Gallery / Movies / Downloads)
  const bridge = typeof window !== 'undefined' ? window.TrendyNative : null;
  if (bridge && typeof bridge.saveFile === 'function') {
    try {
      const base64 = await blobToBase64(blob);
      const raw = bridge.saveFile(base64, safeName, mimeType);
      const parsed = raw ? JSON.parse(raw) : { ok: false, error: 'No response from device.' };
      if (!parsed?.ok) {
        return { ok: false, error: parsed?.error || 'Could not save file on device.' };
      }
      return { ok: true, method: 'android-mediastore', location: parsed.location || 'Gallery' };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not save file on Android.' };
    }
  }

  // 2) iOS native bridge -> UIActivityViewController ("Save Image" / "Save to Files")
  if (getIosHandler()) {
    try {
      const base64 = await blobToBase64(blob);
      const res = await postIosSave({ action: 'saveFile', base64, filename: safeName, mimeType });
      if (res?.ok) return { ok: true, method: 'ios-native-share', location: res.location || 'Share sheet' };
      if (res?.cancelled) return { ok: false, cancelled: true };
      return { ok: false, error: res?.error || 'Could not save file on iPhone.' };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not save file on iPhone.' };
    }
  }

  // 3) Fallback iOS WKWebView navigator.share if handler missing
  const isIosNative = typeof window !== 'undefined' && window.Capacitor?.getPlatform?.() === 'ios';
  if (isIosNative && typeof File === 'function' && navigator.canShare) {
    try {
      const file = new File([blob], safeName, { type: mimeType });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: safeName });
        return { ok: true, method: 'ios-share' };
      }
    } catch (err) {
      if (err?.name === 'AbortError') return { ok: false, cancelled: true };
    }
  }

  // 4) Standard web browsers
  browserAnchorDownload(blob, safeName);
  return { ok: true, method: 'browser-download' };
}

export async function saveUrlFile(url, filename = 'trendy-studio-file', mimeType = '') {
  const safeName = String(filename || 'trendy-studio-file').trim() || 'trendy-studio-file';
  const androidBridge = typeof window !== 'undefined' ? window.TrendyNative : null;
  const iosHandler = getIosHandler();
  const isBundledPath = typeof url === 'string' && url.startsWith('/') && !url.startsWith('//');

  // Stream bundled assets directly from native package (avoids 17 MB PDF base64 spikes)
  if (isBundledPath && androidBridge && typeof androidBridge.saveBundledFile === 'function') {
    try {
      const raw = androidBridge.saveBundledFile(url, safeName, mimeType || 'application/octet-stream');
      const parsed = raw ? JSON.parse(raw) : { ok: false, error: 'No response from device.' };
      if (!parsed?.ok) {
        return { ok: false, error: parsed?.error || 'Could not save file on device.' };
      }
      return { ok: true, method: 'android-mediastore-bundled', location: parsed.location || 'Downloads' };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not save bundled file on Android.' };
    }
  }

  if (isBundledPath && iosHandler) {
    const res = await postIosSave({
      action: 'saveBundledFile',
      path: url,
      filename: safeName,
      mimeType: mimeType || 'application/octet-stream',
    });
    if (res?.ok) return { ok: true, method: 'ios-native-share-bundled', location: res.location || 'Share sheet' };
    if (res?.cancelled) return { ok: false, cancelled: true };
    return { ok: false, error: res?.error || 'Could not save bundled file on iPhone.' };
  }

  const isNative = Boolean(
    (androidBridge && typeof androidBridge.saveFile === 'function')
    || iosHandler
    || (typeof window !== 'undefined' && window.Capacitor?.getPlatform?.() === 'ios')
  );
  if (!isNative) {
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return { ok: true, method: 'browser-download' };
  }

  try {
    const res = await fetch(url);
    if (!res.ok) return { ok: false, error: `Could not load file (${res.status}).` };
    const raw = await res.blob();
    const typed = mimeType && raw.type !== mimeType
      ? new Blob([raw], { type: mimeType })
      : raw;
    return await saveBlobFile(typed, safeName);
  } catch (err) {
    return { ok: false, error: err?.message || 'Could not save file.' };
  }
}

export async function shareBlobFile(blob, filename = 'trendy-studio-file', title = 'Trendy Studio') {
  if (!blob) return { ok: false, error: 'Empty file.' };
  const safeName = String(filename || 'trendy-studio-file').trim() || 'trendy-studio-file';
  const mimeType = blob.type || (
    safeName.toLowerCase().endsWith('.png') ? 'image/png'
      : safeName.toLowerCase().endsWith('.mp4') ? 'video/mp4'
        : safeName.toLowerCase().endsWith('.pdf') ? 'application/pdf'
          : 'application/octet-stream'
  );

  // 1) Android native ACTION_SEND + FileProvider chooser (all social apps)
  const bridge = typeof window !== 'undefined' ? window.TrendyNative : null;
  if (bridge && typeof bridge.shareFile === 'function') {
    try {
      const base64 = await blobToBase64(blob);
      const raw = bridge.shareFile(base64, safeName, mimeType, String(title || 'Trendy Studio'));
      const parsed = raw ? JSON.parse(raw) : { ok: false, error: 'No response from device.' };
      if (!parsed?.ok) {
        return { ok: false, error: parsed?.error || 'Could not open Share sheet.' };
      }
      return { ok: true, method: 'android-share' };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not open Share sheet.' };
    }
  }

  // 2) iOS native UIActivityViewController (all social apps, AirDrop, Messages, Save Image)
  if (getIosHandler()) {
    try {
      const base64 = await blobToBase64(blob);
      const res = await postIosSave({ action: 'saveFile', base64, filename: safeName, mimeType });
      if (res?.ok) return { ok: true, method: 'ios-native-share' };
      if (res?.cancelled) return { ok: false, cancelled: true };
      return { ok: false, error: res?.error || 'Could not open Share sheet.' };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not open Share sheet.' };
    }
  }

  // 3) Mobile/desktop browsers with Web Share Level 2
  if (typeof File === 'function' && navigator.canShare) {
    try {
      const file = new File([blob], safeName, { type: mimeType });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: String(title || 'Trendy Studio') });
        return { ok: true, method: 'web-share' };
      }
    } catch (err) {
      if (err?.name === 'AbortError') return { ok: false, cancelled: true };
    }
  }

  // 4) Fallback download when sharing isn't supported
  return saveBlobFile(blob, safeName);
}

export function printCurrentPage(jobName = 'Trendy Studio') {
  const safeJob = String(jobName || 'Trendy Studio').trim() || 'Trendy Studio';
  const androidBridge = typeof window !== 'undefined' ? window.TrendyNative : null;
  if (androidBridge && typeof androidBridge.printPage === 'function') {
    try {
      androidBridge.printPage(safeJob);
      return true;
    } catch {
      return false;
    }
  }
  const iosHandler = getIosHandler();
  if (iosHandler) {
    try {
      iosHandler.postMessage({ action: 'printPage', jobName: safeJob });
      return true;
    } catch {
      return false;
    }
  }
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
    return true;
  }
  return false;
}

/** Prints one finished page at its true size: page = { w, h } in mm, pdf is that page; picture() makes it as a photo for browsers. */
export async function printPageFile({ pdf, picture, page, name = 'Trendy Studio' }) {
  const bridge = typeof window !== 'undefined' ? window.TrendyNative : null;
  if (bridge && typeof bridge.printFile === 'function') {
    try {
      const parsed = JSON.parse(bridge.printFile(await blobToBase64(pdf), name, page.w, page.h) || '{}');
      return parsed.ok ? { ok: true } : { ok: false, error: parsed.error || 'Print failed.' };
    } catch (err) { return { ok: false, error: err?.message || 'Print failed.' }; }
  }
  if (getIosHandler()) return (await postIosSave({ action: 'printFile', base64: await blobToBase64(pdf), jobName: name })) || { ok: false };
  const url = URL.createObjectURL(await picture()), frame = document.createElement('iframe');
  frame.title = name; frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  doc.head.innerHTML = `<style>@page{size:${page.w}mm ${page.h}mm;margin:0}html,body{margin:0}img{display:block;width:${page.w}mm;height:${page.h - 0.2}mm}</style>`;
  const img = doc.createElement('img'); img.alt = ''; img.src = url; doc.body.appendChild(img);
  try { await img.decode(); frame.contentWindow.focus(); frame.contentWindow.print(); return { ok: true }; }
  catch (err) { return { ok: false, error: err?.message || 'Print failed.' }; }
  finally { setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 120_000); }
}

export async function getNativeDeviceId() {
  if (typeof window === 'undefined') return '';
  const androidBridge = window.TrendyNative;
  if (androidBridge && typeof androidBridge.getDeviceId === 'function') {
    try {
      const id = String(androidBridge.getDeviceId() || '').trim();
      if (id.length >= 8) return id;
    } catch { /* fallback below */ }
  }
  const iosHandler = getIosHandler();
  if (iosHandler) {
    try {
      const res = await postIosSave({ action: 'getDeviceId' });
      const id = String(res?.location || '').trim();
      if (id.length >= 8) return id;
    } catch { /* fallback below */ }
  }
  try {
    const key = 'trendy_device_id_v1';
    let saved = window.localStorage.getItem(key);
    if (!saved || saved.length < 8) {
      const bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
      const plat = window.Capacitor?.getPlatform?.() || 'web';
      saved = `${plat}-${hex}`;
      window.localStorage.setItem(key, saved);
    }
    return saved;
  } catch {
    return '';
  }
}

export function openNativeTranslateWeb(savedCode = '') {
  const cleanCode = String(savedCode || '').trim().toUpperCase();
  const target = new URL('https://trendyshop.app/translate/');
  target.searchParams.set('app', '1');
  if (cleanCode.startsWith('TRANS-')) target.searchParams.set('code', cleanCode);
  const url = target.toString();

  const androidBridge = typeof window !== 'undefined' ? window.TrendyNative : null;
  if (androidBridge && typeof androidBridge.openTranslateWeb === 'function') {
    try {
      const res = JSON.parse(androidBridge.openTranslateWeb(url) || '{}');
      return Boolean(res?.ok);
    } catch {
      return false;
    }
  }
  // iPhone stays on the Translate page inside the app: the Safari window shows the website
  // address and a button to the full site, which the App Store rules do not allow.
  return false;
}

/** Only the iPhone app has its own photo library window. */
export const hasLibraryPicker = () => Boolean(getIosHandler());
/** iPhone app: opens the photo library alone. Gives a File, or null when the person closed it. */
export async function pickLibraryPhoto() {
  const got = await postIosSave({ action: 'pickPhoto' }, 900_000);
  if (got?.cancelled) return null;
  if (!got?.ok || !got.image) throw new Error(got?.error || 'Could not read that photo.');
  const raw = atob(got.image);
  return new File([Uint8Array.from(raw, (x) => x.charCodeAt(0))], 'photo.jpg', { type: 'image/jpeg' });
}
