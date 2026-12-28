// Shared by the React editor, canvas renderer, and MP4 encoder.
// Keep this file free of DOM dependencies so validation works anywhere.
import { SCENES, PALETTES, FRAMES } from './themes.js';

export const STAGE = { width: 720, height: 1280 };

export const LIMITS = {
  nameMaxGraphemes: 32,
  greetingMaxGraphemes: 150,
  greetingMaxLines: 4,
  ageMin: 1,
  ageMax: 120,
};

export const LANGUAGES = ['my', 'en', 'both'];

export const TEMPLATES = Object.fromEntries(
  SCENES.map((s) => [
    s.id,
    { id: s.id, label: s.label, emoji: s.emoji, durationSec: 30, fps: 30 },
  ]),
);

// 0–5 s name reveal, 5–24 s greeting, 24–30 s readable hold.
export const TIMELINE = {
  duration: 30,
  layers: [
    { id: 'reveal', fadeInStart: 0.3, fadeInDur: 1.0, fadeOutStart: 4.5, fadeOutDur: 0.6, rise: 60, riseStart: 0.3, riseDur: 1.6 },
    { id: 'greeting', fadeInStart: 5.0, fadeInDur: 0.9, fadeOutStart: 23.2, fadeOutDur: 0.7, rise: 40, riseStart: 5.0, riseDur: 1.4 },
    { id: 'hold', fadeInStart: 24.0, fadeInDur: 0.8, fadeOutStart: null, fadeOutDur: 0, rise: 30, riseStart: 24.0, riseDur: 1.2 },
  ],
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function layerOpacity(layer, t) {
  const inPart = clamp01((t - layer.fadeInStart) / layer.fadeInDur);
  if (layer.fadeOutStart == null) return inPart;
  const outPart = 1 - clamp01((t - layer.fadeOutStart) / layer.fadeOutDur);
  return Math.min(inPart, outPart);
}

export function layerOffsetY(layer, t) {
  const p = clamp01((t - layer.riseStart) / layer.riseDur);
  return layer.rise * (1 - p) * (1 - p);
}

export const PRESET_GREETINGS = [
  {
    id: 'stars',
    my: 'ကြယ်လေးတွေလို အမြဲတောက်ပပြီး ပျော်ရွှင်စရာတွေ အများကြီး ပြည့်နှက်ပါစေ။',
    en: 'May your year be full of stars, laughter and big adventures!',
  },
  {
    id: 'moon',
    my: 'လကမ္ဘာအထိ ချစ်တယ်နော်။ မွေးနေ့မှာ အပျော်ဆုံး ဖြစ်ပါစေ။',
    en: 'We love you to the moon and back. Have the happiest birthday!',
  },
  {
    id: 'grow',
    my: 'ကျန်းမာပျော်ရွှင်ပြီး အိပ်မက်ကြီးကြီး မက်နိုင်ပါစေ။',
    en: 'Keep shining, keep growing and keep dreaming big!',
  },
  {
    id: 'blessing',
    my: 'သက်ရှည် ကျန်းမာ စိတ်ချမ်းသာ ကိုယ်ကျန်းမာစွာဖြင့် အမြဲပျော်ရွှင်ပါစေ။',
    en: 'Wishing you long life, good health and endless happiness.',
  },
  {
    id: 'family',
    my: 'မိသားစုနှင့်အတူ ချစ်ခင်ပျော်ရွှင်စရာ နေ့ရက်များစွာ ပိုင်ဆိုင်ပါစေ။',
    en: 'Surrounded by family love today and all year through.',
  },
  {
    id: 'blastoff',
    my: 'အံ့ဩစရာ နှစ်သစ်တစ်နှစ်ဆီ အတူတူ ခရီးထွက်ကြစို့။',
    en: 'Cheers to another bright and unforgettable year ahead!',
  },
];

export function presetText(preset, language) {
  if (!preset) return '';
  if (language === 'my') return preset.my;
  if (language === 'en') return preset.en;
  return `${preset.my}\n${preset.en}`;
}

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

export function graphemeCount(text) {
  if (!text) return 0;
  if (segmenter) return Array.from(segmenter.segment(text)).length;
  return Array.from(text).length;
}

// Remove control/format characters except newlines; normalize to NFC.
function cleanText(value, { multiline }) {
  if (typeof value !== 'string') return '';
  let text = value.normalize('NFC').replace(/\r\n?/g, '\n');
  text = text.replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, (ch) => (ch === '\n' ? ch : ''));
  if (!multiline) text = text.replace(/\n+/g, ' ');
  text = text
    .split('\n')
    .map((line) => line.replace(/[ \t\u00A0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
  return text;
}

const MM_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];
export const toMyanmarDigits = (n) => String(n).replace(/[0-9]/g, (d) => MM_DIGITS[Number(d)]);

// Accept western or Myanmar digits for age.
function parseAge(value) {
  if (value === null || value === undefined || value === '') return { ok: true, age: null };
  const raw = String(value).trim().replace(/[၀-၉]/g, (d) => String(MM_DIGITS.indexOf(d)));
  if (raw === '') return { ok: true, age: null };
  if (!/^\d{1,3}$/.test(raw)) return { ok: false };
  const age = Number(raw);
  if (age < LIMITS.ageMin || age > LIMITS.ageMax) return { ok: false };
  return { ok: true, age };
}

/**
 * Validate an editor payload. Unknown keys are ignored; only allowlisted design IDs and text are accepted.
 * Returns { ok, value, errors } where errors is a map of field -> code.
 */
export function validateInput(raw) {
  const errors = {};
  const input = raw && typeof raw === 'object' ? raw : {};
  let templateId = typeof input.templateId === 'string' ? input.templateId : '';
  if (templateId === 'space-birthday') templateId = 'space';
  if (!Object.prototype.hasOwnProperty.call(TEMPLATES, templateId)) errors.templateId = 'unknown_template';

  const paletteId = typeof input.paletteId === 'string' && PALETTES.some((p) => p.id === input.paletteId)
    ? input.paletteId
    : 'auto';
  const frameId = typeof input.frameId === 'string' && FRAMES.some((f) => f.id === input.frameId)
    ? input.frameId
    : 'classic';

  const language = LANGUAGES.includes(input.language) ? input.language : null;
  if (!language) errors.language = 'invalid_language';

  const name = cleanText(input.name, { multiline: false });
  if (!name) errors.name = 'required';
  else if (graphemeCount(name) > LIMITS.nameMaxGraphemes) errors.name = 'too_long';

  const greeting = cleanText(input.greeting ?? '', { multiline: true });
  if (graphemeCount(greeting) > LIMITS.greetingMaxGraphemes) errors.greeting = 'too_long';
  else if (greeting && greeting.split('\n').length > LIMITS.greetingMaxLines) errors.greeting = 'too_many_lines';

  const ageResult = parseAge(input.age);
  if (!ageResult.ok) errors.age = 'invalid_age';

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    value: ok ? { templateId, paletteId, frameId, language, name, age: ageResult.age, greeting } : null,
  };
}

const MM_RE = /[\u1000-\u109F\uA9E0-\uA9FF\uAA60-\uAA7F]/;
export const hasMyanmar = (text) => MM_RE.test(text || '');

// Shown when the optional greeting is left empty.
const DEFAULT_WISH = {
  my: 'ပျော်ရွှင်စရာ နေ့လေး ဖြစ်ပါစေ။',
  en: 'Wishing you a wonderful day!',
  both: 'ပျော်ရွှင်စရာ နေ့လေး ဖြစ်ပါစေ။\nWishing you a wonderful day!',
};

/** Strings shown on each layer, derived from a validated value. */
export function buildModel(value) {
  const { language, name, age, greeting } = value;
  const kicker = {
    my: ['မွေးနေ့မှာ ပျော်ရွှင်ပါစေ'],
    en: ['HAPPY BIRTHDAY'],
    both: ['မွေးနေ့မှာ ပျော်ရွှင်ပါစေ', 'HAPPY BIRTHDAY'],
  }[language];
  let ageLine = '';
  if (age) {
    if (language === 'my') ageLine = `${toMyanmarDigits(age)} နှစ် ပြည့်ပြီနော်`;
    else if (language === 'en') ageLine = `Turning ${age} today`;
    else ageLine = `${toMyanmarDigits(age)} နှစ်ပြည့် · Turning ${age}`;
  }
  return {
    kicker,
    name,
    ageLine,
    ageNumber: age ? (language === 'my' ? toMyanmarDigits(age) : String(age)) : '',
    greeting: greeting || DEFAULT_WISH[language],
    footer: 'Trendy Birthday Studio',
  };
}
