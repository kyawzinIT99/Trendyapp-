/**
 * Per-Seller Payout & Direct Contact Profiles (Non-Custodial Direct Settlement).
 *
 * Each Business Owner / Seller manages their own payout instructions (Australia PayID/BSB,
 * Thailand PromptPay) and messaging apps (WhatsApp, LINE, Viber, Telegram).
 * Checkout and Order Confirmation group purchased items by seller so buyers know
 * exactly who owns each item, how much to transfer to each seller, and how to contact them.
 */

import { saveSellerProfileRemote, fetchSellerProfilesRemote } from './n8nService';
import { requiresSellerVerification } from './sellerVerification';

const PROFILES_KEY = 'trendy_seller_profiles_v1';
const PRIMARY_OWNER_KEY = 'kyawzin.ccna@gmail.com';

export function looksLikeCardNumber(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = Number(digits[i]);
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

const EMPTY_PROFILE = {
  shopName: '',
  auPayId: '',
  auBsbAccount: '',
  thPromptPay: '',
  qrPayLabel: '',
  paymentQr: '',
  whatsapp: '',
  lineId: '',
  viber: '',
  telegram: '',
  note: 'Please include your Order ID (TRN-...) as the transfer reference.',
};

export function sanitizePaymentQr(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(s) && s.length <= 95000) return s;
  if (/^https:\/\/[^\s<>"']+$/i.test(s) && s.length <= 500) return s;
  return '';
}

export async function compressQrImageFile(file) {
  if (!file || !String(file.type || '').startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, or WebP payment QR photo.');
  }
  if (/svg/i.test(file.type || '') || /\.svg$/i.test(file.name || '')) {
    throw new Error('SVG files are not allowed — upload a PNG or JPG screenshot of your payment QR.');
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode the QR image.'));
    image.src = dataUrl;
  });

  const renderAttempt = (maxSide, mime, quality) => {
    const ratio = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || maxSide) * ratio));
    const height = Math.max(1, Math.round((img.height || maxSide) * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable in this browser.');
    // Fill solid white so transparent PNG QR codes stay cleanly scannable
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL(mime, quality);
  };

  let out = renderAttempt(420, 'image/webp', 0.88);
  if (!/^data:image\/webp/i.test(out) || out.length > 88000) {
    out = renderAttempt(420, 'image/jpeg', 0.88);
  }
  if (out.length > 88000) {
    out = renderAttempt(320, 'image/jpeg', 0.78);
  }
  if (out.length > 94000) {
    throw new Error('QR image is too large — please crop closer around the QR code and try again.');
  }
  return out;
}

function readMap() {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeMap(map) {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function normalizePhoneDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

export function sellerKeyFromUser(user) {
  const email = String(user?.email || '').trim().toLowerCase();
  if (email) return email;
  const phone = normalizePhoneDigits(user?.phone);
  if (phone) return `phone:${phone}`;
  return PRIMARY_OWNER_KEY;
}

export function sellerKeyFromItem(item) {
  const email = String(item?.ownerEmail || '').trim().toLowerCase();
  if (email) return email;
  const phone = normalizePhoneDigits(item?.ownerPhone);
  if (phone) return `phone:${phone}`;
  return PRIMARY_OWNER_KEY;
}

/**
 * Strict ownership check for shared individual seller profiles (?shop=<key>).
 * Only returns true when the item explicitly belongs to `shopKey` via ownerEmail or ownerPhone.
 * Excludes unowned/default catalog items and every other user's uploaded items.
 */
export function itemBelongsToSellerKey(item, shopKey) {
  const key = String(shopKey || '').trim().toLowerCase();
  if (!item || !key) return false;
  const itemEmail = String(item.ownerEmail || '').trim().toLowerCase();
  if (itemEmail && itemEmail === key) return true;
  const keyDigits = normalizePhoneDigits(key.replace(/^phone:/, '')).replace(/^0+/, '');
  const itemDigits = normalizePhoneDigits(item.ownerPhone).replace(/^0+/, '');
  if (keyDigits.length >= 6 && itemDigits.length >= 6 && keyDigits === itemDigits) return true;
  return false;
}

export function sellerDisplayNameFromItem(item) {
  const key = sellerKeyFromItem(item);
  const saved = readMap()[key];
  if (saved?.shopName) return saved.shopName;
  if (item?.ownerName && key !== PRIMARY_OWNER_KEY) return item.ownerName;
  return 'Trendy Official Store';
}

export function getSellerProfile(ownerKey) {
  const key = String(ownerKey || PRIMARY_OWNER_KEY).trim().toLowerCase();
  const saved = readMap()[key];
  return { ...EMPTY_PROFILE, ...(saved || {}) };
}

export function saveSellerProfile(ownerKey, profile) {
  const key = String(ownerKey || PRIMARY_OWNER_KEY).trim().toLowerCase();
  const map = readMap();
  map[key] = {
    shopName: String(profile?.shopName || '').trim().slice(0, 60),
    auPayId: String(profile?.auPayId || '').trim().slice(0, 80),
    auBsbAccount: String(profile?.auBsbAccount || '').trim().slice(0, 80),
    thPromptPay: String(profile?.thPromptPay || '').trim().slice(0, 60),
    qrPayLabel: String(profile?.qrPayLabel || '').trim().slice(0, 60),
    paymentQr: sanitizePaymentQr(profile?.paymentQr),
    whatsapp: String(profile?.whatsapp || '').trim().slice(0, 40),
    lineId: String(profile?.lineId || '').trim().slice(0, 50),
    viber: String(profile?.viber || '').trim().slice(0, 40),
    telegram: String(profile?.telegram || '').trim().slice(0, 50),
    note: String(profile?.note || '').trim().slice(0, 180),
  };
  writeMap(map);
  return map[key];
}

/**
 * Saves seller payout profile securely to the authenticated n8n backend (owner-locked,
 * blocks payment card numbers), and caches locally for instant UI display.
 */
export async function syncSaveSellerProfile(ownerKey, profile, viewer) {
  const sensitive = [
    profile?.auPayId,
    profile?.auBsbAccount,
    profile?.thPromptPay,
    profile?.qrPayLabel,
    profile?.note,
  ].some(looksLikeCardNumber);
  if (sensitive) {
    return {
      ok: false,
      error: 'Card numbers are never allowed. Enter deposit-only PayID, BSB/Account, or PromptPay only.',
    };
  }
  const verifiedOnly = requiresSellerVerification('seller.profile_save');
  const submitted = verifiedOnly ? profile : saveSellerProfile(ownerKey, profile);
  const remote = await saveSellerProfileRemote({ ownerKey, profile: submitted, viewer });
  if (remote.ok && remote.profile) {
    saveSellerProfile(ownerKey, remote.profile);
    return { ok: true, synced: true, profile: remote.profile };
  }
  if (verifiedOnly) return { ok: false, error: remote.error || 'Could not save the verified payout details.' };
  return { ok: true, synced: false, profile: submitted, error: remote.error || '' };
}

/**
 * Hydrates the latest verified seller profiles from n8n cloud for the items in Checkout/Receipt
 * so buyers on any device always see the owning seller's real payout & contact info.
 */
export async function hydrateSellerProfilesForItems(items) {
  const keys = Array.from(new Set((items || []).map(sellerKeyFromItem).filter(Boolean)));
  if (keys.length === 0) return {};
  const remote = await fetchSellerProfilesRemote(keys);
  if (!remote.ok || !remote.profiles) return {};
  const map = readMap();
  Object.entries(remote.profiles).forEach(([k, prof]) => {
    if (prof && typeof prof === 'object') {
      map[k] = { ...EMPTY_PROFILE, ...prof };
    }
  });
  writeMap(map);
  return remote.profiles;
}

function normalizeIntlDigits(value) {
  const digits = normalizePhoneDigits(value);
  if (!digits) return '';
  // Convert common local AU (04...), MM (09...), and TH (06/08/09...) numbers to E.164 digits
  if (digits.startsWith('04') && digits.length === 10) return `61${digits.slice(1)}`;
  if (digits.startsWith('09') && digits.length >= 9 && digits.length <= 11) return `95${digits.slice(1)}`;
  if (/^0[68]/.test(digits) && digits.length === 10) return `66${digits.slice(1)}`;
  return digits.replace(/^0+/, '');
}

/**
 * Builds direct deep-links for common Australia / Thailand / Myanmar messaging apps.
 */
export function sellerContactLinks(profile, prefillText = '') {
  const links = [];
  const waDigits = normalizeIntlDigits(profile?.whatsapp);
  if (waDigits.length >= 7) {
    const query = prefillText ? `?text=${encodeURIComponent(prefillText)}` : '';
    links.push({ id: 'whatsapp', label: 'WhatsApp', display: `+${waDigits}`, url: `https://wa.me/${waDigits}${query}`, color: '#16a34a' });
  }
  const lineHandle = String(profile?.lineId || '').trim().replace(/^@/, '');
  if (lineHandle) {
    links.push({ id: 'line', label: 'LINE', display: lineHandle, url: `https://line.me/ti/p/~${encodeURIComponent(lineHandle)}`, color: '#059669' });
  }
  const viberDigits = normalizeIntlDigits(profile?.viber);
  if (viberDigits.length >= 7) {
    links.push({ id: 'viber', label: 'Viber', display: `+${viberDigits}`, url: `viber://chat?number=%2B${viberDigits}`, color: '#7c3aed' });
  }
  const tgHandle = String(profile?.telegram || '').trim().replace(/^@/, '');
  if (tgHandle) {
    links.push({ id: 'telegram', label: 'Telegram', display: `@${tgHandle}`, url: `https://t.me/${encodeURIComponent(tgHandle)}`, color: '#0284c7' });
  }
  return links;
}

/**
 * Builds direct deep-links so a Seller in My Dispatch can message or call the Buyer in one tap.
 */
export function buyerContactLinks({ phone = '', contact = '' } = {}) {
  const links = [];
  const intl = normalizeIntlDigits(phone);
  if (intl.length >= 7) {
    links.push({ id: 'whatsapp', label: 'WhatsApp', display: `+${intl}`, url: `https://wa.me/${intl}`, color: '#16a34a' });
    links.push({ id: 'viber', label: 'Viber', display: `+${intl}`, url: `viber://chat?number=%2B${intl}`, color: '#7c3aed' });
    links.push({ id: 'call', label: 'Call', display: `+${intl}`, url: `tel:+${intl}`, color: '#1c1917' });
  }
  const extra = String(contact || '').trim();
  if (extra) {
    if (extra.startsWith('@') || /^telegram\s*:/i.test(extra)) {
      const handle = extra.replace(/^telegram\s*:/i, '').trim().replace(/^@/, '');
      if (handle) {
        links.push({ id: 'telegram', label: 'Telegram', display: `@${handle}`, url: `https://t.me/${encodeURIComponent(handle)}`, color: '#0284c7' });
      }
    } else if (/^line\s*:/i.test(extra)) {
      const handle = extra.replace(/^line\s*:/i, '').trim().replace(/^@/, '');
      if (handle) {
        links.push({ id: 'line', label: 'LINE', display: handle, url: `https://line.me/ti/p/~${encodeURIComponent(handle)}`, color: '#059669' });
      }
    } else if (!/\d{7,}/.test(extra)) {
      const handle = extra.replace(/^@/, '');
      links.push({ id: 'line', label: 'LINE', display: handle, url: `https://line.me/ti/p/~${encodeURIComponent(handle)}`, color: '#059669' });
    }
  }
  return links;
}

/**
 * Groups cart/order items by owning seller, attaching each seller's subtotal and payout/contact profile.
 */
export function groupItemsBySeller(items) {
  const groups = new Map();
  (items || []).forEach((item) => {
    const ownerKey = sellerKeyFromItem(item);
    if (!groups.has(ownerKey)) {
      const profile = getSellerProfile(ownerKey);
      groups.set(ownerKey, {
        ownerKey,
        shopName: profile.shopName || sellerDisplayNameFromItem(item),
        isOfficial: ownerKey === PRIMARY_OWNER_KEY,
        profile,
        items: [],
        subtotal: 0,
      });
    }
    const g = groups.get(ownerKey);
    g.items.push(item);
    g.subtotal += (Number(item.price) || 0) * (Number(item.quantity) || 1);
  });
  return Array.from(groups.values());
}

const PUBLIC_STOREFRONT_HTTPS = 'https://trendyshop.app/';

export function publicStorefrontBaseUrl() {
  const configured = String(import.meta.env.VITE_PUBLIC_APP_URL || '').trim();
  if (/^https?:\/\//i.test(configured)) {
    return configured.endsWith('/') ? configured : `${configured}/`;
  }
  if (typeof window !== 'undefined' && /^https:/i.test(window.location.protocol)) {
    const cleanPath = window.location.pathname.endsWith('/')
      ? window.location.pathname
      : `${window.location.pathname}/`;
    return `${window.location.origin}${cleanPath}`;
  }
  return PUBLIC_STOREFRONT_HTTPS;
}

/**
 * Builds a clean shareable HTTPS shop link for an individual seller.
 */
export function buildShopShareUrl(ownerKey, shopName = '') {
  const key = String(ownerKey || '').trim().toLowerCase();
  const base = publicStorefrontBaseUrl();
  if (!key) return base;
  const params = new URLSearchParams();
  params.set('shop', key);
  if (shopName) params.set('name', String(shopName).trim().slice(0, 60));
  return `${base}?${params.toString()}`;
}

/**
 * Builds a shareable HTTPS link for a single product.
 */
export function buildItemShareUrl(itemId) {
  const base = publicStorefrontBaseUrl();
  if (itemId == null || itemId === '') return base;
  return `${base}?item=${encodeURIComponent(String(itemId))}`;
}

/**
 * Reads ?shop=... and ?item=... deep-link parameters from the current URL.
 */
export function readStorefrontDeepLink() {
  if (typeof window === 'undefined') return { shopKey: '', shopName: '', itemId: '' };
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      shopKey: String(params.get('shop') || '').trim().toLowerCase(),
      shopName: String(params.get('name') || '').trim().slice(0, 60),
      itemId: String(params.get('item') || '').trim(),
    };
  } catch {
    return { shopKey: '', shopName: '', itemId: '' };
  }
}

/**
 * Builds 1-tap social share URLs (WhatsApp, Telegram, Facebook, Viber) for a seller's HTTPS shop link.
 */
export function buildSocialShareLinks({ url, title, summary }) {
  const text = [title, summary, url].filter(Boolean).join('\n');
  return [
    { id: 'whatsapp', label: 'WhatsApp', color: '#16a34a', url: `https://wa.me/?text=${encodeURIComponent(text)}` },
    { id: 'telegram', label: 'Telegram', color: '#0284c7', url: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent([title, summary].filter(Boolean).join(' — '))}` },
    { id: 'facebook', label: 'Facebook', color: '#1877f2', url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` },
    { id: 'viber', label: 'Viber', color: '#7c3aed', url: `viber://forward?text=${encodeURIComponent(text)}` },
  ];
}
