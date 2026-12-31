// Validation & contemporary coloring book catalog (ages 4–15) for Trendy Coloring Book Studio.
import { storyThemes } from './stories.js';

export const PAPER_SIZES = {
  a4: { id: 'a4', label: 'A4', sub: '210 × 297 mm · No trim', ptW: 595.28, ptH: 841.89, pxW: 1654, pxH: 2339 },
  a5: { id: 'a5', label: 'A5', sub: '148 × 210 mm · No trim', ptW: 419.53, ptH: 595.28, pxW: 1165, pxH: 1654 },
  letter: { id: 'letter', label: 'US Letter', sub: '8.5 × 11 in', ptW: 612, ptH: 792, pxW: 1700, pxH: 2200 },
};

export const TRACING_MODES = {
  off: { id: 'off', label: 'Clean Art (Ages 4–15)', showTracing: false },
  on: { id: 'on', label: 'Tracing Lines (Ages 4–7)', showTracing: true },
};

export const LANGUAGES = ['my', 'en', 'both'];

export const LIMITS = {
  nameMaxGraphemes: 32,
  ageMin: 3,
  ageMax: 18,
};

const ART_ITEMS = {
  'ocean-turtle': {
    id: 'ocean-turtle',
    artId: 'ocean-turtle',
    my: 'ပင်လယ်လိပ်လေး',
    en: 'Little Sea Turtle',
    traceEn: 'TURTLE',
  },
  'ocean-submarine': {
    id: 'ocean-submarine',
    artId: 'ocean-submarine',
    my: 'ကြောင်လေးရဲ့ ရေငုပ်သင်္ဘော',
    en: 'Kitten Submarine',
    traceEn: 'SUBMARINE',
  },
  'ocean-whale': {
    id: 'ocean-whale',
    artId: 'ocean-whale',
    my: 'သက်တံနဲ့ ဝေလငါးလေး',
    en: 'Rainbow Whale',
    traceEn: 'WHALE',
  },
  'ocean-crab': {
    id: 'ocean-crab',
    artId: 'ocean-crab',
    my: 'ဂဏန်းလေးရဲ့ သဲရဲတိုက်',
    en: 'Sandcastle Crab',
    traceEn: 'CRAB',
  },
  'town-bakery': {
    id: 'town-bakery',
    artId: 'town-bakery',
    my: 'ယုန်လေးရဲ့ မုန့်ဆိုင်',
    en: 'Bunny Bakery',
    traceEn: 'BAKERY',
  },
  'town-train': {
    id: 'town-train',
    artId: 'town-train',
    my: 'ဝက်ဝံလေးရဲ့ ရထား',
    en: 'Bear Express',
    traceEn: 'TRAIN',
  },
  'town-garden': {
    id: 'town-garden',
    artId: 'town-garden',
    my: 'နေကြာပန်းဥယျာဉ်',
    en: 'Sunflower Garden',
    traceEn: 'GARDEN',
  },
  'town-bike': {
    id: 'town-bike',
    artId: 'town-bike',
    my: 'စက်ဘီးစီးတဲ့ ခွေးလေး',
    en: 'Puppy Bike Ride',
    traceEn: 'BIKE',
  },
  'fantasy-luna-squid': {
    id: 'luna-squid',
    artId: 'fantasy-luna-squid',
    my: 'ကြယ်ပုံဆွဲနေတဲ့ ပြည်ကြီးငါးလေး လူနာ',
    en: 'Luna Paints a Star',
    traceEn: 'SQUID',
  },
  'char-chill-capybara': {
    id: 'capybara',
    artId: 'char-chill-capybara',
    my: 'ရေပူစမ်းစိမ် ကပီဘာရာ',
    en: 'Chill Capybara Spa',
    traceEn: 'CAPYBARA',
  },
  'cool-sneaker-pop': {
    id: 'sneaker',
    artId: 'cool-sneaker-pop',
    my: 'ခေတ်စား စနီကာဖိနပ်',
    en: 'Streetwear Pop Art',
    traceEn: 'SNEAKER',
  },
  'cozy-boba-panda': {
    id: 'boba-panda',
    artId: 'cozy-boba-panda',
    my: 'ဘိုဘာ ကော်ဖီဆိုင်လေး',
    en: 'Boba Tea Cafe',
    traceEn: 'BOBA CAFE',
  },
  'cozy-cat-room': {
    id: 'cat-room',
    artId: 'cozy-cat-room',
    my: 'ကြောင်လေးများ၏ အိပ်ခန်း',
    en: 'Cozy Cat Bedroom',
    traceEn: 'COZY ROOM',
  },
  'cozy-ramen-shop': {
    id: 'ramen-shop',
    artId: 'cozy-ramen-shop',
    my: 'ဝက်ဝံစားဖိုမှူး ခေါက်ဆွဲဆိုင်',
    en: 'Bear Chef Ramen Stall',
    traceEn: 'RAMEN SHOP',
  },
  'cozy-picnic-bear': {
    id: 'picnic-bear',
    artId: 'cozy-picnic-bear',
    my: 'ပန်းခြံထဲက ပျော်ပွဲစား',
    en: 'Sunny Garden Picnic',
    traceEn: 'PICNIC',
  },
  'fantasy-dragon-pagoda': {
    id: 'dragon-pagoda',
    artId: 'fantasy-dragon-pagoda',
    my: 'နဂါးနှင့် ရွှေဘုံဆောင်',
    en: 'Sky Dragon & Lantern Temple',
    traceEn: 'DRAGON',
  },
  'fantasy-unicorn-castle': {
    id: 'unicorn-castle',
    artId: 'fantasy-unicorn-castle',
    my: 'မြင်းပျံနှင့် ဖန်နန်းတော်',
    en: 'Unicorn Crystal Castle',
    traceEn: 'CASTLE',
  },
  'fantasy-mermaid-reef': {
    id: 'mermaid-reef',
    artId: 'fantasy-mermaid-reef',
    my: 'ရေသူမနှင့် ပင်လယ်ကမ္ဘာ',
    en: 'Mermaid & Ocean Reef',
    traceEn: 'MERMAID',
  },
  'fantasy-dino-jungle': {
    id: 'dino-jungle',
    artId: 'fantasy-dino-jungle',
    my: 'ဒိုင်နိုဆော သစ်တောကမ္ဘာ',
    en: 'Prehistoric Dino Valley',
    traceEn: 'DINOSAUR',
  },
  'toy-teddy-shop': {
    id: 'teddy-shop',
    artId: 'toy-teddy-shop',
    my: 'ဝက်ဝံရုပ်လေး အရုပ်ဆိုင်',
    en: 'Teddy Toy Shop',
    traceEn: 'TEDDY',
  },
  'char-claw-machine': {
    id: 'claw-machine',
    artId: 'char-claw-machine',
    my: 'အရုပ်ကောက်စက်',
    en: 'Kawaii Claw Machine',
    traceEn: 'TOY CLAW',
  },
  'garden-robot': {
    id: 'garden-robot',
    artId: 'garden-robot',
    my: 'ဥယျာဉ်စောင့် စက်ရုပ်',
    en: 'Garden Robot',
    traceEn: 'ROBOT',
  },
  'char-skate-shiba': {
    id: 'skate-shiba',
    artId: 'char-skate-shiba',
    my: 'စကိတ်စီး ရှီဘာခွေးလေး',
    en: 'Skateboarding Shiba',
    traceEn: 'SKATER',
  },
  'char-kpop-idol': {
    id: 'kpop-idol',
    artId: 'char-kpop-idol',
    my: 'ဂီတကြယ်ပွင့်လေး',
    en: 'Pop Star Idol',
    traceEn: 'POP STAR',
  },
  'char-astro-cat': {
    id: 'astro-cat',
    artId: 'char-astro-cat',
    my: 'အာကာသကြောင်လေး',
    en: 'Astro Cat Explorer',
    traceEn: 'ASTRO CAT',
  },
  'char-pocket-fox': {
    id: 'pocket-fox',
    artId: 'char-pocket-fox',
    my: 'လျှပ်စီး မြေခွေးလေး',
    en: 'Pocket Lightning Fox',
    traceEn: 'FOX',
  },
  'char-gamer-pop': {
    id: 'gamer-pop',
    artId: 'char-gamer-pop',
    my: 'ဂိမ်းခလုတ်နှင့် နားကြပ်',
    en: 'Gamer Pop Art',
    traceEn: 'GAMER',
  },
  'bldg-tokyo-street': {
    id: 'tokyo-street',
    artId: 'bldg-tokyo-street',
    my: 'တိုကျို အရုပ်ဆိုင်နှင့် ကဖေး',
    en: 'Tokyo Toy & Cafe Corner',
    traceEn: 'TOY SHOP',
  },
  'bldg-future-city': {
    id: 'future-city',
    artId: 'bldg-future-city',
    my: 'အနာဂတ် စိမ်းလန်းမြို့တော်',
    en: 'Futuristic Eco-City',
    traceEn: 'FUTURE CITY',
  },
  'future-hover-board': {
    id: 'future-hover-board',
    artId: 'future-hover-board',
    my: 'မိုးပျံစကိတ်စီးကလေး',
    en: 'Neon Hoverboard Kid',
    traceEn: 'HOVERBOARD',
  },
  'future-robo-puppy': {
    id: 'future-robo-puppy',
    artId: 'future-robo-puppy',
    my: 'စက်ရုပ်ခွေးလေး',
    en: 'Cyber Robo-Puppy',
    traceEn: 'ROBO PUPPY',
  },
  'future-sky-train': {
    id: 'future-sky-train',
    artId: 'future-sky-train',
    my: 'တိမ်ပေါ်မိုးပျံရထား',
    en: 'Cloud Sky-Train',
    traceEn: 'SKY TRAIN',
  },
  'future-mech-dragon': {
    id: 'future-mech-dragon',
    artId: 'future-mech-dragon',
    my: 'နေစွမ်းအင် စက်နဂါး',
    en: 'Solar Mech Dragon',
    traceEn: 'MECH DRAGON',
  },
  'future-space-cafe': {
    id: 'future-space-cafe',
    artId: 'future-space-cafe',
    my: 'လပေါ်က ကြယ်ကဖေး',
    en: 'Orbital Star Cafe',
    traceEn: 'STAR CAFE',
  },
  'future-holo-sub': {
    id: 'future-holo-sub',
    artId: 'future-holo-sub',
    my: 'အနာဂတ် ရေငုပ်ယာဉ်',
    en: 'Deep-Sea Holo Sub',
    traceEn: 'HOLO SUB',
  },
  'cozy-cloud-cafe': {
    id: 'cozy-cloud-cafe',
    artId: 'cozy-cloud-cafe',
    my: 'တိမ်ပေါ်က ကော်ဂီ ကဖေး',
    en: 'Cloud Cafe Corgi',
    traceEn: 'CLOUD CAFE',
  },
  'char-bubble-axolotl': {
    id: 'char-bubble-axolotl',
    artId: 'char-bubble-axolotl',
    my: 'ဂိမ်းကစားနေတဲ့ အာဆိုလိုတယ်',
    en: 'Gamer Axolotl',
    traceEn: 'AXOLOTL',
  },
  'future-crystal-train': {
    id: 'future-crystal-train',
    artId: 'future-crystal-train',
    my: 'ရောင်နီ မိုးပျံရထား',
    en: 'Aurora Sky Express',
    traceEn: 'AURORA',
  },
  'festival-lantern-parade': {
    id: 'festival-lantern-parade',
    artId: 'festival-lantern-parade',
    my: 'သီတင်းကျွတ် ကြယ်စီတန်းပွဲ',
    en: 'Star Lantern Parade',
    traceEn: 'LANTERN',
  },
};

const storyBooks = storyThemes(ART_ITEMS);
export const PICTURES = Object.values(ART_ITEMS);
const seenArt = new Set(PICTURES.map((item) => item.artId));
for (const { pages } of storyBooks) {
  for (const { story: _story, ...item } of pages) {
    if (!seenArt.has(item.artId)) {
      seenArt.add(item.artId);
      PICTURES.push(item);
    }
  }
}

// New pictures go last: links to a picture use its place in this list.
const FRUITS = [
  { id: 'fruit-apple', artId: 'fruit-apple', my: 'ပန်းသီး', en: 'Apple', traceEn: 'APPLE' },
  { id: 'fruit-banana', artId: 'fruit-banana', my: 'ငှက်ပျောသီး', en: 'Banana', traceEn: 'BANANA' },
  { id: 'fruit-orange', artId: 'fruit-orange', my: 'လိမ္မော်သီး', en: 'Orange', traceEn: 'ORANGE' },
  { id: 'fruit-watermelon', artId: 'fruit-watermelon', my: 'ဖရဲသီး', en: 'Watermelon', traceEn: 'WATERMELON' },
  { id: 'fruit-grapes', artId: 'fruit-grapes', my: 'စပျစ်သီး', en: 'Grapes', traceEn: 'GRAPES' },
  { id: 'fruit-pineapple', artId: 'fruit-pineapple', my: 'နာနတ်သီး', en: 'Pineapple', traceEn: 'PINEAPPLE' },
];
PICTURES.push(...FRUITS);

const BY_ART_ID = new Map(PICTURES.map((item) => [item.artId, item]));
function pickArt(...ids) {
  const seen = new Set();
  const out = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const item = BY_ART_ID.get(id);
    if (item) {
      seen.add(id);
      out.push(item);
    }
  }
  return out;
}

export const THEMES = [
  {
    id: 'trendy-vibes',
    emoji: '🧸',
    ageTag: '20 Pages · 4–15',
    label: { en: 'Trendy & Viral', my: 'ခေတ်စား ဇာတ်ကောင်များ' },
    coverArtId: 'char-chill-capybara',
    pages: pickArt(
      'fantasy-luna-squid', 'char-chill-capybara', 'cool-sneaker-pop', 'cozy-boba-panda',
      'fantasy-mermaid-reef', 'char-skate-shiba', 'char-bubble-axolotl', 'char-kpop-idol',
      'char-gamer-pop', 'toy-teddy-shop', 'char-claw-machine', 'char-pocket-fox',
      'char-astro-cat', 'cozy-cloud-cafe', 'cozy-ramen-shop', 'cozy-cat-room',
      'bldg-tokyo-street', 'park-boba', 'party-balloons', 'festival-lantern-parade',
    ),
  },
  {
    id: 'toys-cartoons',
    emoji: '🤖',
    ageTag: '20 Pages · 4–15',
    label: { en: 'Toys & Cartoons', my: 'အရုပ်နှင့် ကာတွန်းများ' },
    coverArtId: 'toy-teddy-shop',
    pages: pickArt(
      'toy-teddy-shop', 'char-claw-machine', 'garden-robot', 'char-skate-shiba',
      'char-kpop-idol', 'char-astro-cat', 'char-pocket-fox', 'char-gamer-pop',
      'char-bubble-axolotl', 'char-chill-capybara', 'future-robo-puppy', 'future-hover-board',
      'park-bike', 'park-balloons', 'park-catch', 'park-jump',
      'party-band', 'town-train', 'town-bike', 'cool-sneaker-pop',
    ),
  },
  {
    id: 'future-worlds',
    emoji: '🚀',
    ageTag: '20 Pages · 4–15',
    label: { en: 'Future Worlds', my: 'အနာဂတ်ကမ္ဘာ' },
    coverArtId: 'future-hover-board',
    pages: pickArt(
      'future-hover-board', 'future-robo-puppy', 'future-sky-train', 'future-crystal-train',
      'future-mech-dragon', 'future-space-cafe', 'future-holo-sub', 'bldg-future-city',
      'garden-robot', 'char-astro-cat', 'moon-rocket', 'moon-rover',
      'moon-scope', 'moon-rings', 'moon-comet', 'moon-kite',
      'moon-ladder', 'moon-garden', 'moon-home', 'fantasy-luna-squid',
    ),
  },
  {
    id: 'ocean',
    ageTag: '16 Pages · 4–10',
    label: { en: 'Ocean Adventures', my: 'ပင်လယ်ခရီးစဉ်' },
    coverArtId: 'ocean-turtle',
    pages: pickArt(
      'ocean-turtle', 'ocean-submarine', 'ocean-whale', 'ocean-crab',
      'reef-bottle', 'reef-ray', 'reef-octo', 'reef-chest',
      'reef-light', 'fantasy-mermaid-reef', 'future-holo-sub', 'valley-boat',
      'char-bubble-axolotl', 'fantasy-luna-squid', 'cafe-umbrella', 'valley-lantern',
    ),
  },
  {
    id: 'town',
    ageTag: '18 Pages · 4–10',
    label: { en: 'Around Town', my: 'မြို့ထဲလည်မယ်' },
    coverArtId: 'town-bakery',
    pages: pickArt(
      'town-bakery', 'town-train', 'town-garden', 'town-bike',
      'cozy-boba-panda', 'cozy-cloud-cafe', 'cozy-ramen-shop', 'cozy-picnic-bear',
      'party-market', 'party-balloons', 'party-band', 'party-table',
      'party-letter', 'cafe-books', 'cafe-teapot', 'cafe-umbrella',
      'park-boba', 'park-cakes',
    ),
  },
  {
    id: 'fruits',
    emoji: '🍎',
    ageTag: '6 Pages · 3–8',
    label: { en: 'Fruits', my: 'အသီးများ' },
    coverArtId: 'fruit-apple',
    pages: FRUITS,
  },
  {
    id: 'all-pictures',
    ageTag: `${PICTURES.length} Pages · 4–15`,
    label: { en: 'All Pictures', my: 'ပုံအားလုံး' },
    coverArtId: 'ocean-whale',
    pages: PICTURES,
  },
  ...storyBooks,
  {
    id: 'places-buildings',
    emoji: '🏯',
    ageTag: '18 Pages · 6–15',
    label: { en: 'Places & Buildings', my: 'အဆောက်အဦနှင့် နေရာများ' },
    coverArtId: 'bldg-tokyo-street',
    pages: pickArt(
      'bldg-tokyo-street', 'bldg-future-city', 'fantasy-dragon-pagoda', 'fantasy-unicorn-castle',
      'cozy-ramen-shop', 'cozy-cat-room', 'cozy-cloud-cafe', 'town-bakery',
      'town-garden', 'cafe-books', 'cafe-clock', 'cafe-tent',
      'moon-home', 'park-home', 'valley-gate', 'valley-bridge',
      'reef-light', 'party-market',
    ),
  },
  {
    id: 'cozy-adventure',
    emoji: '🧋',
    ageTag: '24 Pages · 4–12',
    label: { en: 'Cozy Kawaii & Dino', my: 'ကာတွန်း ချစ်စရာ' },
    coverArtId: 'cozy-boba-panda',
    pages: pickArt(
      'cozy-boba-panda', 'cozy-cloud-cafe', 'char-bubble-axolotl', 'cozy-picnic-bear',
      'fantasy-dino-jungle', 'cozy-ramen-shop', 'festival-lantern-parade', 'cozy-cat-room',
      'cafe-books', 'cafe-clock', 'cafe-teapot', 'cafe-tent',
      'cafe-umbrella', 'char-chill-capybara', 'char-pocket-fox', 'char-astro-cat',
      'town-bakery', 'town-garden', 'party-table', 'party-letter',
      'park-cakes', 'park-mango', 'valley-lantern', 'valley-balloon',
    ),
  },
  {
    id: 'mega-allstars',
    emoji: '🌟',
    ageTag: '36 Pages · 4–15',
    label: { en: 'Mega 36-Page Bestseller', my: 'စုစည်းမှု ၃၆ မျက်နှာ' },
    coverArtId: 'toy-teddy-shop',
    pages: pickArt(
      'toy-teddy-shop', 'char-claw-machine', 'garden-robot', 'char-chill-capybara',
      'char-kpop-idol', 'char-gamer-pop', 'char-skate-shiba', 'char-bubble-axolotl',
      'char-pocket-fox', 'char-astro-cat', 'future-hover-board', 'future-robo-puppy',
      'future-sky-train', 'future-crystal-train', 'future-mech-dragon', 'future-space-cafe',
      'future-holo-sub', 'bldg-tokyo-street', 'bldg-future-city', 'fantasy-dragon-pagoda',
      'fantasy-unicorn-castle', 'fantasy-mermaid-reef', 'fantasy-dino-jungle', 'fantasy-luna-squid',
      'cozy-boba-panda', 'cozy-cloud-cafe', 'cozy-ramen-shop', 'cozy-cat-room',
      'cozy-picnic-bear', 'cool-sneaker-pop', 'festival-lantern-parade', 'ocean-turtle',
      'ocean-whale', 'ocean-submarine', 'town-bakery', 'valley-balloon',
    ),
  },
];

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

export function graphemeCount(text) {
  if (!text) return 0;
  if (segmenter) return Array.from(segmenter.segment(text)).length;
  return Array.from(text).length;
}

const MM_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];
export const toMyanmarDigits = (n) => String(n).replace(/[0-9]/g, (d) => MM_DIGITS[Number(d)]);

function cleanName(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFC')
    .replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, '')
    .replace(/[ \t\u00A0]+/g, ' ')
    .trim();
}

function parseAge(value) {
  if (value === null || value === undefined || value === '') return { ok: true, age: null };
  const raw = String(value).trim().replace(/[၀-၉]/g, (d) => String(MM_DIGITS.indexOf(d)));
  if (raw === '') return { ok: true, age: null };
  if (!/^\d{1,2}$/.test(raw)) return { ok: false };
  const age = Number(raw);
  if (age < LIMITS.ageMin || age > LIMITS.ageMax) return { ok: false };
  return { ok: true, age };
}

const THEME_COVER_MAP = {
  'trendy-vibes': 'cover-capy.jpg',
  'toys-cartoons': 'cover-toys.jpg',
  'future-worlds': 'cover-cyber.jpg',
  ocean: 'cover-reef.jpg',
  town: 'cover-bakery.jpg',
  fruits: 'cover-fruits.jpg',
  'all-pictures': 'cover-shiba.jpg',
  'places-buildings': 'cover-bookshop.jpg',
  'cozy-adventure': 'cover-boba.jpg',
  'mega-allstars': 'cover-idol.jpg',
};

export function themeCoverFile(themeId) {
  const id = String(themeId || '');
  if (THEME_COVER_MAP[id]) return THEME_COVER_MAP[id];
  if (id.startsWith('story-')) return `cover-${id.slice(6)}.jpg`;
  return 'cover-boba.jpg';
}

export const COVER_THEMES = [
  {
    id: 'midnight',
    label: 'Midnight',
    swatch: '#1b1936',
    bg: '#1b1936',
    accent: '#f3c86d',
    innerBorder: 'rgba(243, 200, 109, 0.38)',
    title: '#ffffff',
    sub: '#d4d9ec',
    plateBg: '#ffffff',
    plateText: '#1b1936',
    plateBorder: 'transparent',
    footer: '#cbd5e1',
  },
  {
    id: 'cream',
    label: 'Cream',
    swatch: '#f6efe2',
    bg: '#f6efe2',
    accent: '#8b5a2b',
    innerBorder: 'rgba(139, 90, 43, 0.32)',
    title: '#2d1e14',
    sub: '#5f4634',
    plateBg: '#ffffff',
    plateText: '#2d1e14',
    plateBorder: '#d8c3a5',
    footer: '#7a604c',
  },
  {
    id: 'mint',
    label: 'Mint',
    swatch: '#d9f2e7',
    bg: '#e6f5ef',
    accent: '#0e6f53',
    innerBorder: 'rgba(14, 111, 83, 0.28)',
    title: '#0d2f25',
    sub: '#2b5c4d',
    plateBg: '#ffffff',
    plateText: '#0d2f25',
    plateBorder: '#b5dccd',
    footer: '#3d6b5e',
  },
  {
    id: 'coral',
    label: 'Coral',
    swatch: '#ffe1da',
    bg: '#fff0ec',
    accent: '#d64545',
    innerBorder: 'rgba(214, 69, 69, 0.26)',
    title: '#331820',
    sub: '#6c404b',
    plateBg: '#ffffff',
    plateText: '#331820',
    plateBorder: '#f3c1b8',
    footer: '#7a4c56',
  },
  {
    id: 'minimal',
    label: 'White',
    swatch: '#ffffff',
    bg: '#ffffff',
    accent: '#18181b',
    innerBorder: 'rgba(24, 24, 27, 0.16)',
    title: '#111827',
    sub: '#4b5563',
    plateBg: '#f8fafc',
    plateText: '#111827',
    plateBorder: '#d1d5db',
    footer: '#6b7280',
  },
];

export function validateColoringInput(raw) {
  const errors = {};
  const input = raw && typeof raw === 'object' ? raw : {};

  const theme = THEMES.find((t) => t.id === input.themeId);
  if (!theme) errors.themeId = 'unknown_theme';

  const language = LANGUAGES.includes(input.language) ? input.language : null;
  if (!language) errors.language = 'invalid_language';

  const paperSize = Object.prototype.hasOwnProperty.call(PAPER_SIZES, input.paperSize) ? input.paperSize : 'a4';
  const showTracing = Boolean(input.showTracing);
  const colorCover = input.colorCover !== false;
  const coverTheme = COVER_THEMES.some((c) => c.id === input.coverTheme) ? input.coverTheme : 'midnight';
  const subtitle = cleanName(input.subtitle || '').slice(0, 48);
  const includeBelongsTo = Boolean(input.includeBelongsTo);
  const includeSwatchTest = Boolean(input.includeSwatchTest);
  const includeBackCover = Boolean(input.includeBackCover);
  const gutter = Boolean(input.gutter);
  const hideBrand = Boolean(input.hideBrand);
  const quality = input.quality === 'print' ? 'print' : 'standard';

  const name = cleanName(input.name);
  if (!name) errors.name = 'required';
  else if (graphemeCount(name) > LIMITS.nameMaxGraphemes) errors.name = 'too_long';

  const ageRes = parseAge(input.age);
  if (!ageRes.ok) errors.age = 'invalid_age';

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    value: ok
      ? {
        themeId: theme.id,
        language,
        paperSize,
        showTracing,
        colorCover,
        coverTheme,
        name,
        age: ageRes.age,
        subtitle,
        includeBelongsTo,
        includeSwatchTest,
        includeBackCover,
        gutter,
        hideBrand,
        quality,
      }
      : null,
  };
}

export function buildBookPages(val) {
  const theme = THEMES.find((t) => t.id === val.themeId) || THEMES[0];
  const pages = [
    { kind: 'cover', index: 0, label: 'Cover', artId: theme.coverArtId, theme },
  ];
  if (val.includeBelongsTo) {
    pages.push({ kind: 'belongs_to', index: pages.length, label: 'Owner', artId: null, theme });
  }
  if (val.includeSwatchTest) {
    pages.push({ kind: 'swatch_test', index: pages.length, label: 'Colors', artId: null, theme });
  }
  theme.pages.forEach((p, idx) => {
    pages.push({
      kind: 'page',
      index: pages.length,
      pageNum: idx + 1,
      totalPages: theme.pages.length,
      label: `Page ${idx + 1}`,
      artId: p.artId,
      item: p,
      theme,
    });
  });
  pages.push({ kind: 'certificate', index: pages.length, label: 'Award', subject: 'trophy', theme });
  if (val.includeBackCover) {
    pages.push({ kind: 'back_cover', index: pages.length, label: 'Back', artId: theme.coverArtId, theme });
  }
  return pages;
}
