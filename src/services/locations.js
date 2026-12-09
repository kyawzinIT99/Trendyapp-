/**
 * Listing Location & Destination Helpers for Trendy Marketplace.
 * Supports Australia, Myanmar, Thailand, and Remote / Worldwide listings
 * so shoppers can spot or filter item destinations immediately on hover or tap.
 */

export const LOCATION_COUNTRIES = ['Australia', 'Myanmar', 'Thailand', 'Remote'];

export const SELLER_LOCATION_COUNTRIES = [
  { id: 'Australia', flag: '🇦🇺', label: '🇦🇺 Australia' },
  { id: 'Myanmar', flag: '🇲🇲', label: '🇲🇲 Myanmar' },
  { id: 'Thailand', flag: '🇹🇭', label: '🇹🇭 Thailand' },
  { id: 'Remote', flag: '🌐', label: '🌐 Remote / Worldwide' },
];

export const LOCATION_FILTER_OPTIONS = [
  { id: 'all', flag: '🌍', labelKey: 'loc.all' },
  { id: 'Australia', flag: '🇦🇺', labelKey: 'loc.australia' },
  { id: 'Myanmar', flag: '🇲🇲', labelKey: 'loc.myanmar' },
  { id: 'Thailand', flag: '🇹🇭', labelKey: 'loc.thailand' },
  { id: 'Remote', flag: '🌐', labelKey: 'loc.remote' },
];

const FLAG_BY_COUNTRY = {
  Australia: '🇦🇺',
  Myanmar: '🇲🇲',
  Thailand: '🇹🇭',
  Remote: '🌐',
};

const KEYWORDS_BY_COUNTRY = {
  Australia: 'australia au aus sydney melbourne brisbane perth adelaide nsw vic qld wa ဩစတြေးလျ',
  Myanmar: 'myanmar mm burma yangon mandalay naypyitaw ygn mdy hledan မြန်မာ ရန်ကုန် မန္တလေး',
  Thailand: 'thailand th bkk bangkok chiang mai phuket pattaya asok sukhumvit ထိုင်း ဘန်ကောက်',
  Remote: 'remote worldwide global online internet virtual digital zoom anytime anywhere အွန်လိုင်း',
};

export function normalizeItemCountry(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  if (/(?:^|\b)(au|aus|australia|sydney|melbourne|brisbane|perth|adelaide|canberra|hobart|darwin|nsw|vic|qld)(?:\b|$)|ဩစတြေးလျ/.test(s)) {
    return 'Australia';
  }
  if (/(?:^|\b)(mm|mmr|myanmar|burma|yangon|ygn|mandalay|mdy|naypyitaw|nay pyi taw|bago|hledan|sanchaung|taunggyi|mawlamyine)(?:\b|$)|မြန်မာ|ရန်ကုန်|မန္တလေး/.test(s)) {
    return 'Myanmar';
  }
  if (/(?:^|\b)(th|tha|thailand|bangkok|bkk|chiang mai|chiangmai|phuket|pattaya|asok|sukhumvit|nonthaburi|hat yai)(?:\b|$)|ထိုင်း|ဘန်ကောက်/.test(s)) {
    return 'Thailand';
  }
  if (/(?:^|\b)(remote|worldwide|global|online|virtual|anywhere|all countries|international)(?:\b|$)|အွန်လိုင်း/.test(s)) {
    return 'Remote';
  }
  return '';
}

export function resolveItemLocation(item) {
  const rawLocSpec = item?.specs?._location && typeof item.specs._location === 'object'
    ? item.specs._location
    : null;
  const isService = item?.type === 'service' || item?.category_slug === 'services';
  const isDigital = !isService && (item?.type === 'digital' || item?.category_slug === 'digital');
  const city = String(item?.locationCity || rawLocSpec?.city || item?.pickupArea || '')
    .trim()
    .slice(0, 60);

  let country = normalizeItemCountry(item?.locationCountry || rawLocSpec?.country);
  if (!country) {
    if (isService || isDigital) {
      country = 'Remote';
    } else {
      country = normalizeItemCountry(city);
    }
  }
  if (!country) {
    const ccy = String(item?.sourceCurrency || '').trim().toUpperCase();
    if (ccy === 'AUD') country = 'Australia';
    else if (ccy === 'THB') country = 'Thailand';
    else if (ccy === 'MMK') country = 'Myanmar';
  }
  if (!country) country = 'Myanmar';

  const flag = FLAG_BY_COUNTRY[country] || '🌍';
  const shortLabel = city
    ? `${flag} ${city}`
    : `${flag} ${country === 'Remote' ? 'Remote' : country}`;
  const fullLabel = city
    ? (country === 'Remote' ? `${flag} Remote · ${city}` : `${flag} ${city}, ${country}`)
    : (country === 'Remote' ? '🌐 Remote · Worldwide' : `${flag} ${country}`);

  const fulfillmentNote = isService
    ? (item?.localCollect ? 'Online Remote + In-Person' : 'Online Remote Service')
    : isDigital
      ? 'Instant Digital Delivery'
      : (item?.localCollect ? 'Courier Delivery · Local Collect' : 'Tracked Courier Delivery');

  const searchText = [
    country,
    city,
    item?.pickupArea,
    KEYWORDS_BY_COUNTRY[country] || '',
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return {
    country,
    flag,
    city,
    shortLabel,
    fullLabel,
    fulfillmentNote,
    searchText,
  };
}

export function itemMatchesCountryFilter(item, countryFilter = 'all') {
  if (!countryFilter || countryFilter === 'all') return true;
  const resolved = resolveItemLocation(item);
  if (resolved.country === countryFilter) return true;
  if (countryFilter === 'Remote') {
    return item?.type === 'service' || item?.category_slug === 'services' || item?.type === 'digital' || item?.category_slug === 'digital';
  }
  return false;
}
