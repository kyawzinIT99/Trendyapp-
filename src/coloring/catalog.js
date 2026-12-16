// Validation & book catalog for Trendy Coloring Book Studio.
// Keep free of DOM dependencies so page schemas can be checked anywhere.

export const PAPER_SIZES = {
  a4: { id: 'a4', label: 'A4', sub: '210 × 297 mm', ptW: 595.28, ptH: 841.89, pxW: 1654, pxH: 2339 },
  letter: { id: 'letter', label: 'US Letter', sub: '8.5 × 11 in', ptW: 612, ptH: 792, pxW: 1700, pxH: 2200 },
};

export const LINE_MODES = {
  bold: { id: 'bold', label: 'Ages 3–5 · Bold', strokeScale: 1.28 },
  classic: { id: 'classic', label: 'Ages 6–8 · Classic', strokeScale: 1.0 },
};

export const LANGUAGES = ['my', 'en', 'both'];

export const LIMITS = {
  nameMaxGraphemes: 32,
  ageMin: 1,
  ageMax: 12,
};

export const THEMES = [
  {
    id: 'animals',
    emoji: '🐾',
    label: { en: 'Cute Animals', my: 'တိရစ္ဆာန်လေးများ' },
    coverSubject: 'elephant',
    pages: [
      { id: 'elephant', my: 'ဆင်', en: 'Elephant', traceEn: 'ELEPHANT' },
      { id: 'cat', my: 'ကြောင်', en: 'Cat', traceEn: 'CAT' },
      { id: 'panda', my: 'ပန်ဒါ', en: 'Panda', traceEn: 'PANDA' },
      { id: 'butterfly', my: 'လိပ်ပြာ', en: 'Butterfly', traceEn: 'BUTTERFLY' },
      { id: 'fish', my: 'ငါး', en: 'Fish', traceEn: 'FISH' },
      { id: 'owl', my: 'ဇီးကွက်', en: 'Owl', traceEn: 'OWL' },
      { id: 'turtle', my: 'လိပ်', en: 'Turtle', traceEn: 'TURTLE' },
      { id: 'bunny', my: 'ယုန်', en: 'Bunny', traceEn: 'BUNNY' },
    ],
  },
  {
    id: 'space-dino',
    emoji: '🦕',
    label: { en: 'Space & Dino', my: 'အာကာသနှင့် ဒိုင်နို' },
    coverSubject: 'rocket',
    pages: [
      { id: 'rocket', my: 'ဒုံးပျံ', en: 'Rocket', traceEn: 'ROCKET' },
      { id: 'saturn', my: 'ဂြိုဟ်', en: 'Planet', traceEn: 'PLANET' },
      { id: 'astronaut', my: 'အာကာသယာဉ်မှူး', en: 'Astronaut', traceEn: 'SPACE' },
      { id: 'ufo', my: 'ပန်းကန်ပြားပျံ', en: 'Spaceship', traceEn: 'UFO' },
      { id: 'bronto', my: 'ဒိုင်နိုဆော', en: 'Dinosaur', traceEn: 'DINO' },
      { id: 'dino_egg', my: 'ဒိုင်နိုဥ', en: 'Dino Egg', traceEn: 'DINO EGG' },
      { id: 'sun_moon', my: 'နေနှင့် လ', en: 'Sun & Moon', traceEn: 'SUN MOON' },
      { id: 'rainbow', my: 'သက်တံ', en: 'Rainbow', traceEn: 'RAINBOW' },
    ],
  },
  {
    id: 'vehicles-treats',
    emoji: '🚗',
    label: { en: 'Vehicles & Treats', my: 'ယာဉ်နှင့် မုန့်ချို' },
    coverSubject: 'car',
    pages: [
      { id: 'car', my: 'ကား', en: 'Car', traceEn: 'CAR' },
      { id: 'train', my: 'မီးရထား', en: 'Train', traceEn: 'TRAIN' },
      { id: 'boat', my: 'လှေ', en: 'Boat', traceEn: 'BOAT' },
      { id: 'airplane', my: 'လေယာဉ်', en: 'Airplane', traceEn: 'AIRPLANE' },
      { id: 'cupcake', my: 'ကိတ်မုန့်လေး', en: 'Cupcake', traceEn: 'CUPCAKE' },
      { id: 'icecream', my: 'ရေခဲမုန့်', en: 'Ice Cream', traceEn: 'ICE CREAM' },
      { id: 'cake', my: 'မွေးနေ့ကိတ်', en: 'Cake', traceEn: 'CAKE' },
      { id: 'house', my: 'အိမ်လေး', en: 'House', traceEn: 'HOUSE' },
    ],
  },
  {
    id: 'bilingual-abc',
    emoji: '🔤',
    label: { en: 'ABC & က–အ', my: 'စာသင် ဆေးရောင်ခြယ်' },
    coverSubject: 'apple',
    pages: [
      { id: 'apple', my: 'က · ပန်းသီး', en: 'A · Apple', traceEn: 'A APPLE', bubbleMy: 'က', bubbleEn: 'A' },
      { id: 'balloons', my: 'ခ · ပူဖောင်း', en: 'B · Balloons', traceEn: 'B BALLOON', bubbleMy: 'ခ', bubbleEn: 'B' },
      { id: 'cat', my: 'ဂ · ကြောင်', en: 'C · Cat', traceEn: 'C CAT', bubbleMy: 'ဂ', bubbleEn: 'C' },
      { id: 'fish', my: 'င · ငါး', en: 'D · Fish', traceEn: 'D FISH', bubbleMy: 'င', bubbleEn: 'D' },
      { id: 'elephant', my: 'စ · ဆင်', en: 'E · Elephant', traceEn: 'E ELEPHANT', bubbleMy: 'စ', bubbleEn: 'E' },
      { id: 'flower', my: 'ဆ · ပန်းပွင့်', en: 'F · Flower', traceEn: 'F FLOWER', bubbleMy: 'ဆ', bubbleEn: 'F' },
      { id: 'count5', my: '၁ ၂ ၃ ၄ ၅ · ရေတွက်မယ်', en: 'Count 1 to 5', traceEn: '1 2 3 4 5', count: 5, shape: 'star' },
      { id: 'count10', my: '၆ ၇ ၈ ၉ ၁၀ · ရေတွက်မယ်', en: 'Count 6 to 10', traceEn: '6 7 8 9 10', count: 6, shape: 'heart' },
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
  const lineMode = Object.prototype.hasOwnProperty.call(LINE_MODES, input.lineMode) ? input.lineMode : 'bold';

  const name = cleanName(input.name);
  if (!name) errors.name = 'required';
  else if (graphemeCount(name) > LIMITS.nameMaxGraphemes) errors.name = 'too_long';

  const ageRes = parseAge(input.age);
  if (!ageRes.ok) errors.age = 'invalid_age';

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    value: ok ? { themeId: theme.id, language, paperSize, lineMode, name, age: ageRes.age } : null,
  };
}

export function buildBookPages(val) {
  const theme = THEMES.find((t) => t.id === val.themeId) || THEMES[0];
  const pages = [
    { kind: 'cover', index: 0, label: 'Cover', subject: theme.coverSubject, theme },
    ...theme.pages.map((p, idx) => ({
      kind: 'page',
      index: idx + 1,
      pageNum: idx + 1,
      totalPages: theme.pages.length,
      label: `Page ${idx + 1}`,
      item: p,
      theme,
    })),
    { kind: 'certificate', index: theme.pages.length + 1, label: 'Award', subject: 'trophy', theme },
  ];
  return pages;
}
