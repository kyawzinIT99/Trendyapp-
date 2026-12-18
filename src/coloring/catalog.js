// Validation & contemporary coloring book catalog (ages 4–15) for Trendy Coloring Book Studio.
import { storyThemes } from './stories.js';

export const PAPER_SIZES = {
  a4: { id: 'a4', label: 'A4', sub: '210 × 297 mm', ptW: 595.28, ptH: 841.89, pxW: 1654, pxH: 2339 },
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
};

const storyBooks = storyThemes(ART_ITEMS);
export const PICTURES = Object.values(ART_ITEMS);
for (const { pages } of storyBooks) {
  for (const { story, ...item } of pages) {
    if (!ART_ITEMS[item.artId]) PICTURES.push(item);
  }
}

export const THEMES = [
  {
    id: 'trendy-vibes',
    emoji: '🧸',
    ageTag: 'Ages 4–15',
    label: { en: 'Trendy & Viral', my: 'ခေတ်စား ဇာတ်ကောင်များ' },
    coverArtId: 'char-chill-capybara',
    pages: [
      ART_ITEMS['fantasy-luna-squid'],
      ART_ITEMS['char-chill-capybara'],
      ART_ITEMS['cool-sneaker-pop'],
      ART_ITEMS['cozy-boba-panda'],
      ART_ITEMS['fantasy-mermaid-reef'],
    ],
  },
  {
    id: 'ocean',
    ageTag: 'Ages 4–10',
    label: { en: 'Ocean Adventures', my: 'ပင်လယ်ခရီးစဉ်' },
    coverArtId: 'ocean-turtle',
    pages: PICTURES.filter((item) => item.artId.startsWith('ocean-')),
  },
  {
    id: 'town',
    ageTag: 'Ages 4–10',
    label: { en: 'Around Town', my: 'မြို့ထဲလည်မယ်' },
    coverArtId: 'town-bakery',
    pages: PICTURES.filter((item) => item.artId.startsWith('town-')),
  },
  {
    id: 'all-pictures',
    ageTag: 'Ages 4–15',
    label: { en: 'All Pictures', my: 'ပုံအားလုံး' },
    coverArtId: 'ocean-whale',
    pages: PICTURES,
  },
  ...storyBooks,
  {
    id: 'places-buildings',
    emoji: '🏯',
    ageTag: 'Ages 6–15',
    label: { en: 'Places & Buildings', my: 'အဆောက်အဦနှင့် နေရာများ' },
    coverArtId: 'fantasy-dragon-pagoda',
    pages: [
      ART_ITEMS['fantasy-dragon-pagoda'],
      ART_ITEMS['fantasy-unicorn-castle'],
      ART_ITEMS['cozy-ramen-shop'],
      ART_ITEMS['cozy-cat-room'],
    ],
  },
  {
    id: 'cozy-adventure',
    emoji: '🧋',
    ageTag: 'Ages 4–12',
    label: { en: 'Cozy Kawaii & Dino', my: 'ကာတွန်း ချစ်စရာ' },
    coverArtId: 'cozy-boba-panda',
    pages: [
      ART_ITEMS['cozy-boba-panda'],
      ART_ITEMS['cozy-picnic-bear'],
      ART_ITEMS['fantasy-dino-jungle'],
      ART_ITEMS['cozy-ramen-shop'],
    ],
  },
  {
    id: 'mega-allstars',
    emoji: '🌟',
    ageTag: '12 Pages · 4–15',
    label: { en: 'Mega 12-Page Mix', my: 'စုစည်းမှု ၁၂ မျက်နှာ' },
    coverArtId: 'char-chill-capybara',
    pages: [
      ART_ITEMS['char-chill-capybara'],
      ART_ITEMS['cool-sneaker-pop'],
      ART_ITEMS['cozy-boba-panda'],
      ART_ITEMS['cozy-cat-room'],
      ART_ITEMS['cozy-ramen-shop'],
      ART_ITEMS['cozy-picnic-bear'],
      ART_ITEMS['fantasy-dragon-pagoda'],
      ART_ITEMS['fantasy-unicorn-castle'],
      ART_ITEMS['fantasy-mermaid-reef'],
      ART_ITEMS['fantasy-dino-jungle'],
    ],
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

export function validateColoringInput(raw) {
  const errors = {};
  const input = raw && typeof raw === 'object' ? raw : {};

  const theme = THEMES.find((t) => t.id === input.themeId);
  if (!theme) errors.themeId = 'unknown_theme';

  const language = LANGUAGES.includes(input.language) ? input.language : null;
  if (!language) errors.language = 'invalid_language';

  const paperSize = Object.prototype.hasOwnProperty.call(PAPER_SIZES, input.paperSize) ? input.paperSize : 'a4';
  const showTracing = Boolean(input.showTracing);

  const name = cleanName(input.name);
  if (!name) errors.name = 'required';
  else if (graphemeCount(name) > LIMITS.nameMaxGraphemes) errors.name = 'too_long';

  const ageRes = parseAge(input.age);
  if (!ageRes.ok) errors.age = 'invalid_age';

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    value: ok ? { themeId: theme.id, language, paperSize, showTracing, name, age: ageRes.age } : null,
  };
}

export function buildBookPages(val) {
  const theme = THEMES.find((t) => t.id === val.themeId) || THEMES[0];
  return [
    { kind: 'cover', index: 0, label: 'Cover', artId: theme.coverArtId, theme },
    ...theme.pages.map((p, idx) => ({
      kind: 'page',
      index: idx + 1,
      pageNum: idx + 1,
      totalPages: theme.pages.length,
      label: `Page ${idx + 1}`,
      artId: p.artId,
      item: p,
      theme,
    })),
    { kind: 'certificate', index: theme.pages.length + 1, label: 'Award', subject: 'trophy', theme },
  ];
}
