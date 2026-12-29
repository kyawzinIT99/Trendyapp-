// Phone apps only: Pip's welcome gift. These items are open from the first time the app is opened,
// with no code, no email and no internet, and they stay open.
// More items can be added for everyone in public/app-gift.json. The app reads that list from the
// website and sends nothing about the person. An item that was given is never taken back.
export const WELCOME_GIFT = {
  stories: ['castle', 'claw', 'sneaker'],
  // Every VIP picture inside those three stories, and one mermaid.
  pictures: [
    'valley-gate', 'char-pocket-fox', 'moon-garden', 'toy-teddy-shop', 'char-bubble-axolotl',
    'garden-robot', 'cozy-cat-room', 'party-band', 'valley-bridge', 'fantasy-mermaid-reef',
  ],
  backgrounds: ['butterfly-garden', 'ocean', 'fireworks'],
};
export const GIFT_KINDS = Object.keys(WELCOME_GIFT);
export const GIFT_LIST_URL = 'https://trendyshop.app/app-gift.json';
const EXTRA_KEY = 'trendy_gift_extra_v1', SEEN_KEY = 'trendy_gift_seen_v1', DAY_KEY = 'trendy_gift_day_v1';
const isApp = import.meta.env?.VITE_MOBILE_APP === '1';

const read = (key) => {
  try { return JSON.parse(window.localStorage.getItem(key)); } catch { return null; }
};
const write = (key, value) => {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* The built-in gift needs no storage. */ }
};

export function cleanGift(data) {
  return Object.fromEntries(GIFT_KINDS.map((kind) => [kind, Array.isArray(data?.[kind])
    ? [...new Set(data[kind].filter((id) => typeof id === 'string' && /^[a-z0-9-]{2,40}$/.test(id)))].slice(0, 100) : []]));
}
export function joinGifts(...gifts) {
  return cleanGift(Object.fromEntries(GIFT_KINDS.map((kind) => [kind, gifts.flatMap((gift) => gift?.[kind] || [])])));
}

let gift = null;
export const readGift = () => (gift ||= joinGifts(WELCOME_GIFT, cleanGift(read(EXTRA_KEY))));
export const isGift = (kind, id, app = isApp) => app && readGift()[kind].includes(id);

export function unseenGift() {
  const seen = cleanGift(read(SEEN_KEY)), all = readGift();
  return Object.fromEntries(GIFT_KINDS.map((kind) => [kind, all[kind].filter((id) => !seen[kind].includes(id))]));
}
export const markGiftSeen = () => write(SEEN_KEY, readGift());

// Asks the website for new gifts at most once a day. Without internet the gift stays as it is.
export async function refreshGift(today = new Date().toISOString().slice(0, 10)) {
  if (read(DAY_KEY) === today) return false;
  try {
    const response = await fetch(GIFT_LIST_URL, {
      cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const before = JSON.stringify(readGift());
    const extra = joinGifts(cleanGift(read(EXTRA_KEY)), cleanGift(await response.json()));
    write(EXTRA_KEY, extra);
    write(DAY_KEY, today);
    gift = joinGifts(WELCOME_GIFT, extra);
    return JSON.stringify(gift) !== before;
  } catch { return false; }
}
