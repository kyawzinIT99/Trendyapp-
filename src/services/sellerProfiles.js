/**
 * Per-Seller Payout & Direct Contact Profiles (Non-Custodial Direct Settlement).
 *
 * Each Business Owner / Seller manages their own payout instructions (Australia PayID/BSB,
 * Thailand PromptPay) and messaging apps (WhatsApp, LINE, Viber, Telegram).
 * Checkout and Order Confirmation group purchased items by seller so buyers know
 * exactly who owns each item, how much to transfer to each seller, and how to contact them.
 */

const PROFILES_KEY = 'trendy_seller_profiles_v1';
const PRIMARY_OWNER_KEY = 'kyawzin.ccna@gmail.com';

const EMPTY_PROFILE = {
  shopName: '',
  auPayId: '',
  auBsbAccount: '',
  thPromptPay: '',
  whatsapp: '',
  lineId: '',
  viber: '',
  telegram: '',
  note: 'Please include your Order ID (TRN-...) as the transfer reference.',
};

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
 * Builds direct deep-links for common Australia / Thailand / Myanmar messaging apps.
 */
export function sellerContactLinks(profile) {
  const links = [];
  const waDigits = normalizePhoneDigits(profile?.whatsapp);
  if (waDigits.length >= 7) {
    links.push({ id: 'whatsapp', label: 'WhatsApp', url: `https://wa.me/${waDigits}`, color: '#16a34a' });
  }
  const lineHandle = String(profile?.lineId || '').trim().replace(/^@/, '');
  if (lineHandle) {
    links.push({ id: 'line', label: 'LINE', url: `https://line.me/ti/p/~${encodeURIComponent(lineHandle)}`, color: '#059669' });
  }
  const viberDigits = normalizePhoneDigits(profile?.viber);
  if (viberDigits.length >= 7) {
    links.push({ id: 'viber', label: 'Viber', url: `viber://chat?number=%2B${viberDigits}`, color: '#7c3aed' });
  }
  const tgHandle = String(profile?.telegram || '').trim().replace(/^@/, '');
  if (tgHandle) {
    links.push({ id: 'telegram', label: 'Telegram', url: `https://t.me/${encodeURIComponent(tgHandle)}`, color: '#0284c7' });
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
