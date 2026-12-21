const DB_NAME = 'trendy_catalog_media';
const STORE = 'images';
const objectUrlCache = new Map();

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function isUploadedImageRef(value) {
  return typeof value === 'string' && value.startsWith('idb:');
}

export function isUploadedVideoRef(value) {
  return typeof value === 'string' && value.startsWith('idbv:');
}

/** Uploaded photos stay in the shared phone catalog. They are not part of a person's record. */
export function isPrivatePhoto(value) {
  return typeof value === 'string' && (
    value.startsWith('blob:') || value.startsWith('data:') || value.startsWith('idb:')
  );
}

export function phoneRecordImage(value) {
  if (typeof value !== 'string' || isPrivatePhoto(value)) return '';
  return value.startsWith('/images/') ? value.slice(1) : value;
}

export function catalogPhotoFor(line, catalog) {
  const live = (catalog || []).find((item) => item.id === line?.id);
  if (live?.image) return live.image;
  return phoneRecordImage(line?.image) || 'images/headset.jpg';
}

export function catalogImageKey(itemId) {
  return `idb:${itemId}`;
}

export async function saveCatalogImage(itemId, blob) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.objectStore(STORE).put(blob, String(itemId));
  });
  db.close();
  const previous = objectUrlCache.get(String(itemId));
  if (previous) setTimeout(() => URL.revokeObjectURL(previous), 2500);
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(String(itemId), url);
  return { key: catalogImageKey(itemId), url };
}

export async function loadCatalogImageUrl(itemId) {
  const cached = objectUrlCache.get(String(itemId));
  if (cached) return cached;
  const db = await openDb();
  const blob = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(String(itemId));
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(String(itemId), url);
  return url;
}

export async function getCatalogImageBlob(itemId) {
  const db = await openDb();
  const blob = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(String(itemId));
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob;
}

export async function deleteCatalogImage(itemId) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.objectStore(STORE).delete(String(itemId));
  });
  db.close();
  const previous = objectUrlCache.get(String(itemId));
  if (previous) URL.revokeObjectURL(previous);
  objectUrlCache.delete(String(itemId));
}

export async function rekeyCatalogImage(fromId, toId) {
  const blob = await getCatalogImageBlob(fromId);
  if (!blob) return null;
  const saved = await saveCatalogImage(toId, blob);
  if (String(fromId) !== String(toId)) await deleteCatalogImage(fromId);
  return saved;
}

async function migrateDataUrl(item) {
  if (typeof item.image !== 'string' || !item.image.startsWith('data:')) return item;
  try {
    const blob = await (await fetch(item.image)).blob();
    const saved = await saveCatalogImage(item.id, blob);
    return { ...item, imageKey: saved.key, image: saved.url };
  } catch {
    return { ...item, image: 'images/headset.jpg', imageKey: undefined };
  }
}

export async function compressImageFile(file, { maxSize = 1200, quality = 0.85 } = {}) {
  const looksLikeImage =
    file?.type?.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file?.name || '');
  if (!looksLikeImage) {
    throw new Error('Please choose a JPG, PNG, WebP, or HEIC photo');
  }
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not read that photo format — try JPG, PNG, or WebP'));
      img.src = sourceUrl;
    });
    const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);
    const blob = await new Promise((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/jpeg', quality);
    });
    if (!blob) throw new Error('Could not compress that photo');
    return blob;
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

export async function saveCatalogVideo(itemId, file) {
  if (!file?.type?.startsWith('video/')) {
    throw new Error('Please choose an MP4, WebM, or MOV video file');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Keep preview videos under 15 MB (short 5–15s clip)');
  }
  const db = await openDb();
  const storageKey = `video-${itemId}`;
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(file, storageKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const previous = objectUrlCache.get(storageKey);
  if (previous) URL.revokeObjectURL(previous);
  const url = URL.createObjectURL(file);
  objectUrlCache.set(storageKey, url);
  return { key: `idbv:${itemId}`, url };
}

export async function loadCatalogVideoUrl(itemId) {
  const storageKey = `video-${itemId}`;
  const cached = objectUrlCache.get(storageKey);
  if (cached) return cached;
  try {
    const db = await openDb();
    const blob = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(storageKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    objectUrlCache.set(storageKey, url);
    return url;
  } catch {
    return null;
  }
}

export async function rekeyCatalogVideo(fromId, toId) {
  const db = await openDb();
  const fromKey = `video-${fromId}`;
  const toKey = `video-${toId}`;
  const blob = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(fromKey);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  if (!blob) return null;
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    store.put(blob, toKey);
    store.delete(fromKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(toKey, url);
  return { key: `idbv:${toId}`, url };
}

export function persistableCatalog(items) {
  return items.map((item) => {
    const rawImg = typeof item.image === 'string' ? item.image : '';
    const isCompactDataImg = /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(rawImg) && rawImg.length <= 95000;
    const image = isUploadedImageRef(item.imageKey)
      ? item.imageKey
      : isUploadedImageRef(rawImg)
        ? rawImg
        : isCompactDataImg
          ? rawImg
          : (rawImg.startsWith('blob:') || rawImg.startsWith('data:'))
            ? (item.imageKey || 'images/headset.jpg')
            : rawImg;
    const video = isUploadedVideoRef(item.videoKey)
      ? item.videoKey
      : isUploadedVideoRef(item.video)
        ? item.video
        : (item.video?.startsWith('blob:') || item.video?.startsWith('data:'))
          ? (item.videoKey || '')
          : (item.video || '');
    const { imageKey: _imageKey, videoKey: _videoKey, draftId: _draftId, ...rest } = item;
    return { ...rest, image, ...(video ? { video } : { video: '' }) };
  });
}

export async function hydrateCatalog(items) {
  return Promise.all((items || []).map(async (item) => {
    const migrated = await migrateDataUrl(item);
    let next = migrated;
    const key = isUploadedImageRef(migrated.image) ? migrated.image : migrated.imageKey;
    if (isUploadedImageRef(key)) {
      const itemId = key.slice(4);
      const url = await loadCatalogImageUrl(itemId);
      const resolved = url || 'images/headset.jpg';
      next = { ...next, imageKey: key, image: resolved, photos: [resolved] };
    }
    const vKey = isUploadedVideoRef(next.video) ? next.video : next.videoKey;
    if (isUploadedVideoRef(vKey)) {
      const vId = vKey.slice(5);
      const vUrl = await loadCatalogVideoUrl(vId);
      next = { ...next, videoKey: vKey, video: vUrl || '' };
    }
    return next;
  }));
}

export function catalogNeedsRewrite(items) {
  return (items || []).some((item) =>
    typeof item.image === 'string' && (item.image.startsWith('data:') || item.image.startsWith('blob:'))
  );
}

async function encodeSourceToShareableDataUrl(sourceUrl, maxBytes = 88000) {
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = sourceUrl;
  });
  const natW = img.naturalWidth || 400;
  const natH = img.naturalHeight || 400;
  const attempts = [
    [600, 0.8],
    [500, 0.72],
    [420, 0.65],
    [340, 0.58],
    [260, 0.5],
    [200, 0.45],
  ];
  for (const [maxDim, quality] of attempts) {
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const webp = canvas.toDataURL('image/webp', quality);
    if (/^data:image\/webp/i.test(webp) && webp.length <= maxBytes) return webp;
    const jpeg = canvas.toDataURL('image/jpeg', quality);
    if (/^data:image\/jpeg/i.test(jpeg) && jpeg.length <= maxBytes) return jpeg;
  }
  return '';
}

export async function blobToShareableDataUrl(blob, maxBytes = 88000) {
  if (!blob) return '';
  const objUrl = URL.createObjectURL(blob);
  try {
    return await encodeSourceToShareableDataUrl(objUrl, maxBytes);
  } catch {
    return '';
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Converts a local blob:, data:, or idb: photo into a compact (<88KB) data URL so seller-uploaded
 * photos and logos display across every buyer's device without falling back to the placeholder.
 * Passes https:// and custom images/... paths through untouched.
 */
export async function toShareableImageSrc(src, imageKey = '') {
  const clean = String(src || '').trim();
  const key = String(imageKey || '').trim();
  if (clean && /^https?:\/\//i.test(clean)) return clean;
  if (clean && /^images\//.test(clean) && !(clean === 'images/headset.jpg' && isUploadedImageRef(key))) {
    return clean;
  }
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(clean) && clean.length <= 88000) {
    return clean;
  }
  try {
    if (isUploadedImageRef(clean) || isUploadedImageRef(key)) {
      const id = (isUploadedImageRef(clean) ? clean : key).slice(4);
      const blob = await getCatalogImageBlob(id);
      const encoded = await blobToShareableDataUrl(blob);
      if (encoded) return encoded;
    }
    if (clean.startsWith('blob:') || clean.startsWith('data:image/')) {
      const encoded = await encodeSourceToShareableDataUrl(clean);
      if (encoded) return encoded;
    }
  } catch {
    // Fall back only when encoding fails completely.
  }
  return 'images/headset.jpg';
}
