// Global 70+ language registry for Trendy Live Translate AI (BCP-47 codes).
// Not locked to any single country — supports any-to-any real-time voice translation.

export const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English', popular: true },
  { code: 'es', name: 'Spanish', native: 'Español', popular: true },
  { code: 'zh-CN', name: 'Chinese (Simplified)', native: '简体中文', popular: true },
  { code: 'zh-TW', name: 'Chinese (Traditional)', native: '繁體中文', popular: false },
  { code: 'ja', name: 'Japanese', native: '日本語', popular: true },
  { code: 'ko', name: 'Korean', native: '한국어', popular: true },
  { code: 'fr', name: 'French', native: 'Français', popular: true },
  { code: 'de', name: 'German', native: 'Deutsch', popular: true },
  { code: 'ar', name: 'Arabic', native: 'العربية', rtl: true, popular: true },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', popular: true },
  { code: 'my', name: 'Burmese (Myanmar)', native: 'မြန်မာ', popular: true },
  { code: 'pt', name: 'Portuguese', native: 'Português', popular: true },
  { code: 'ru', name: 'Russian', native: 'Русский', popular: true },
  { code: 'it', name: 'Italian', native: 'Italiano', popular: false },
  { code: 'th', name: 'Thai', native: 'ไทย', popular: false },
  { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt', popular: false },
  { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia', popular: false },
  { code: 'ms', name: 'Malay', native: 'Bahasa Melayu', popular: false },
  { code: 'fil', name: 'Filipino (Tagalog)', native: 'Filipino', popular: false },
  { code: 'tr', name: 'Turkish', native: 'Türkçe', popular: false },
  { code: 'nl', name: 'Dutch', native: 'Nederlands', popular: false },
  { code: 'pl', name: 'Polish', native: 'Polski', popular: false },
  { code: 'uk', name: 'Ukrainian', native: 'Українська', popular: false },
  { code: 'sv', name: 'Swedish', native: 'Svenska', popular: false },
  { code: 'no', name: 'Norwegian', native: 'Norsk', popular: false },
  { code: 'da', name: 'Danish', native: 'Dansk', popular: false },
  { code: 'fi', name: 'Finnish', native: 'Suomi', popular: false },
  { code: 'el', name: 'Greek', native: 'Ελληνικά', popular: false },
  { code: 'cs', name: 'Czech', native: 'Čeština', popular: false },
  { code: 'sk', name: 'Slovak', native: 'Slovenčina', popular: false },
  { code: 'hu', name: 'Hungarian', native: 'Magyar', popular: false },
  { code: 'ro', name: 'Romanian', native: 'Română', popular: false },
  { code: 'bg', name: 'Bulgarian', native: 'Български', popular: false },
  { code: 'hr', name: 'Croatian', native: 'Hrvatski', popular: false },
  { code: 'sr', name: 'Serbian', native: 'Српски', popular: false },
  { code: 'sl', name: 'Slovenian', native: 'Slovenščina', popular: false },
  { code: 'et', name: 'Estonian', native: 'Eesti', popular: false },
  { code: 'lv', name: 'Latvian', native: 'Latviešu', popular: false },
  { code: 'lt', name: 'Lithuanian', native: 'Lietuvių', popular: false },
  { code: 'he', name: 'Hebrew', native: 'עברית', rtl: true, popular: false },
  { code: 'fa', name: 'Persian (Farsi)', native: 'فارسی', rtl: true, popular: false },
  { code: 'ur', name: 'Urdu', native: 'اردو', rtl: true, popular: false },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', popular: false },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', popular: false },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', popular: false },
  { code: 'mr', name: 'Marathi', native: 'मराठी', popular: false },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', popular: false },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', popular: false },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം', popular: false },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', popular: false },
  { code: 'ne', name: 'Nepali', native: 'नेपाली', popular: false },
  { code: 'si', name: 'Sinhala', native: 'සිංහල', popular: false },
  { code: 'km', name: 'Khmer', native: 'ខ្មែរ', popular: false },
  { code: 'lo', name: 'Lao', native: 'ລາວ', popular: false },
  { code: 'mn', name: 'Mongolian', native: 'Монгол', popular: false },
  { code: 'ka', name: 'Georgian', native: 'ქართული', popular: false },
  { code: 'hy', name: 'Armenian', native: 'Հայերեն', popular: false },
  { code: 'az', name: 'Azerbaijani', native: 'Azərbaycan', popular: false },
  { code: 'kk', name: 'Kazakh', native: 'Қазақ', popular: false },
  { code: 'uz', name: 'Uzbek', native: 'Oʻzbek', popular: false },
  { code: 'sw', name: 'Swahili', native: 'Kiswahili', popular: false },
  { code: 'am', name: 'Amharic', native: 'አማርኛ', popular: false },
  { code: 'zu', name: 'Zulu', native: 'isiZulu', popular: false },
  { code: 'af', name: 'Afrikaans', native: 'Afrikaans', popular: false },
  { code: 'ca', name: 'Catalan', native: 'Català', popular: false },
  { code: 'eu', name: 'Basque', native: 'Euskara', popular: false },
  { code: 'gl', name: 'Galician', native: 'Galego', popular: false },
  { code: 'is', name: 'Icelandic', native: 'Íslenska', popular: false },
  { code: 'sq', name: 'Albanian', native: 'Shqip', popular: false },
  { code: 'mk', name: 'Macedonian', native: 'Македонски', popular: false },
  { code: 'bs', name: 'Bosnian', native: 'Bosanski', popular: false },
  { code: 'be', name: 'Belarusian', native: 'Беларуская', popular: false },
  { code: 'cy', name: 'Welsh', native: 'Cymraeg', popular: false },
  { code: 'ga', name: 'Irish', native: 'Gaeilge', popular: false },
];

export const LANGUAGE_MAP = new Map(LANGUAGES.map((l) => [l.code, l]));

export function getLanguage(code) {
  return LANGUAGE_MAP.get(code) || LANGUAGES[0];
}

export function searchLanguages(query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return LANGUAGES;
  return LANGUAGES.filter(
    (l) =>
      l.name.toLowerCase().includes(q)
      || l.native.toLowerCase().includes(q)
      || l.code.toLowerCase().includes(q),
  );
}

export const REFILL_PACKS = [
  { id: 'trans-15', minutes: 15, label: 'Starter · 15 min', price: '$1.49 · 49 THB · 5,000 MMK' },
  { id: 'trans-60', minutes: 60, label: 'Popular · 60 min', price: '$4.49 · 149 THB · 15,000 MMK' },
  { id: 'trans-180', minutes: 180, label: 'Pro · 180 min', price: '$11.99 · 399 THB · 40,000 MMK' },
];
