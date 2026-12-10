import { CATEGORIES, generateUniqueId } from './api';
import {
  AUD_TO_MMK,
  THB_TO_MMK,
  USD_TO_MMK,
  getItemNativePricing,
  normalizeLocalizedDigits,
} from './currency';
import { normalizeItemCountry, resolveItemLocation } from './locations';

const STORE_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'all');

export const SUPPORTED_CSV_CURRENCIES = ['AUD', 'THB', 'USD', 'MMK'];

const CURRENCY_RATES_TO_MMK = {
  AUD: AUD_TO_MMK,
  THB: THB_TO_MMK,
  USD: USD_TO_MMK,
  MMK: 1,
};

const CURRENCY_BOUNDS = {
  AUD: { min: 1, max: 30000, label: 'AUD (A$1 – A$30,000)' },
  THB: { min: 20, max: 400000, label: 'THB (฿20 – ฿400,000)' },
  USD: { min: 1, max: 15000, label: 'USD ($1 – $15,000)' },
  MMK: { min: 500, max: 50000000, label: 'MMK (500 – 50,000,000)' },
};

export const REQUIRED_CSV_COLUMNS = [
  'name',
  'category',
  'price',
  'stock',
  'description',
];

export const OPTIONAL_CSV_COLUMNS = ['currency', 'original_price', 'badge', 'image_url', 'country', 'city'];

const CSV_HEADERS = [
  'name',
  'category',
  'currency',
  'price',
  'original_price',
  'stock',
  'badge',
  'image_url',
  'country',
  'city',
  'description',
];

export const MAX_BULK_ITEMS = 100;

export const ALLOWED_CATEGORY_SLUGS = STORE_CATEGORIES.map((c) => c.id);

const RESTRICTED_ITEM_PATTERNS = [
  /\b(weapon|gun|firearm|ammunition|explosive|knife\s*weapon|taser)\b/i,
  /\b(cocaine|heroin|meth|marijuana|cannabis|narcotic|illegal\s*drug)\b/i,
  /\b(counterfeit|fake\s*luxury|replica\s*rolex|replica\s*gucci|pirated|stolen)\b/i,
  /\b(porn|adult\s*toy|escort|gambling|casino\s*chip)\b/i,
];

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

/**
 * Generates a ready-to-edit CSV template (with UTF-8 BOM so Excel displays Burmese & English cleanly).
 */
export function buildCsvTemplate() {
  const sampleRows = [
    [
      'Organic Cotton Everyday Tee',
      'fashion',
      'AUD',
      '29',
      '39',
      '40',
      'New Arrival',
      'cotton-tee.jpg',
      'Australia',
      'Sydney',
      'Breathable 100% combed cotton crewneck t-shirt for everyday wear.',
    ],
    [
      'Wireless Noise-Cancelling Earbuds',
      'hardware',
      'THB',
      '1490',
      '1890',
      '25',
      'Best Seller',
      '',
      'Thailand',
      'Bangkok',
      'Active noise cancellation with 30-hour battery case and USB-C fast charging.',
    ],
    [
      'Hydrating Vitamin C Serum 30ml',
      'beauty',
      'MMK',
      '48000',
      '',
      '60',
      'In Stock',
      'images/orb.jpg',
      'Myanmar',
      'Yangon',
      'Lightweight brightening daily facial serum suitable for all skin types.',
    ],
  ];
  const lines = [
    CSV_HEADERS.join(','),
    ...sampleRows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/**
 * Exports an owner's catalog items as a UTF-8 BOM CSV preserving exact native currencies & locations.
 */
export function exportItemsToCsv(items) {
  const rows = (items || []).map((item) => {
    const pricing = getItemNativePricing(item);
    const loc = resolveItemLocation(item);
    return [
      item.name || '',
      item.category_slug || 'hardware',
      pricing.currency,
      pricing.amount,
      pricing.originalAmount != null ? pricing.originalAmount : '',
      item.stock ?? 0,
      item.badge || '',
      item.image || '',
      loc.country,
      loc.city,
      item.description || '',
    ];
  });
  const lines = [
    CSV_HEADERS.join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/**
 * Triggers a browser download of a UTF-8 CSV file.
 */
export function downloadCsvFile(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Parses CSV or tab-separated text (Excel / Google Sheets paste) into a 2D array of strings.
 */
function parseDelimitedText(rawText) {
  const text = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  const firstLine = text.split(/\r?\n/)[0] || '';
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const delimiter = tabCount > commaCount ? '\t' : ',';

  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v !== '')) rows.push(row);
  return rows;
}

const LOCALIZED_CATEGORY_ALIASES = [
  ['hardware', ['အသံပစ္စည်း', 'အသံ', 'เครื่องเสียง', 'หูฟัง']],
  ['digital', ['ဒစ်ဂျစ်တယ်', 'ดิจิทัล']],
  ['services', ['အွန်လိုင်း ဝန်ဆောင်မှုများ', 'အွန်လိုင်းဝန်ဆောင်မှု', 'ဝန်ဆောင်မှု', 'บริการ', 'งานออนไลน์']],
  ['smart_tech', ['စမတ်ပစ္စည်း', 'စမတ်', 'สมาร์ท']],
  ['collectibles', ['စုဆောင်းပစ္စည်း', 'စုဆောင်း', 'ของสะสม']],
  ['secondhand', ['တစ်ပတ်ရစ်', 'มือสอง']],
  ['devices', ['မက်နှင့် အိုင်ဖုန်း', 'စက်', 'ဖုန်း', 'မက်', 'อิเล็กทรอนิกส์', 'มือถือ']],
  ['fashion', ['ဖက်ရှင်နှင့် အဝတ်အထည်', 'ဖက်ရှင်', 'အဝတ်အထည်', 'แฟชั่น', 'เสื้อผ้า']],
  ['beauty', ['အလှကုန်နှင့် အသားအရေ', 'အလှကုန်', 'အသားအရေ', 'ความงาม', 'สกินแคร์']],
  ['home', ['အိမ်သုံးပစ္စည်း', 'အိမ်သုံး', 'บ้าน', 'ของใช้ในบ้าน']],
  ['groceries', ['အစားအသောက်နှင့် ကုန်စုံ', 'အစားအသောက်', 'ကုန်စုံ', 'อาหาร', 'ของกิน']],
  ['sports', ['အားကစားနှင့် ပြင်ပ', 'အားကစား', 'กีฬา']],
  ['baby', ['ကလေးနှင့် အရုပ်', 'ကလေး', 'အရုပ်', 'เด็ก', 'ของเล่น']],
  ['health', ['ကျန်းမာရေး', 'สุขภาพ']],
  ['auto', ['ကားနှင့် ခရီးသွား', 'ကား', 'ခရီးသွား', 'รถยนต์']],
];

function matchApprovedCategory(raw) {
  const q = String(raw || '').trim().toLowerCase();
  if (!q) return null;
  const direct =
    STORE_CATEGORIES.find((c) => c.id.toLowerCase() === q || c.name.toLowerCase() === q) ||
    STORE_CATEGORIES.find((c) => c.name.toLowerCase().includes(q));
  if (direct) return direct;
  const aliasMatch = LOCALIZED_CATEGORY_ALIASES.find(([, terms]) =>
    terms.some((term) => term === q || q.includes(term))
  );
  if (aliasMatch) {
    return STORE_CATEGORIES.find((c) => c.id === aliasMatch[0]) || null;
  }
  return null;
}

function detectCurrencyAndAmount(rawPrice, explicitCurrency) {
  const text = normalizeLocalizedDigits(rawPrice).trim();
  const explicitRaw = normalizeLocalizedDigits(explicitCurrency).trim().toUpperCase();
  const explicit = /ကျပ်|MMK|KS/.test(explicitRaw)
    ? 'MMK'
    : /บาท|THB|฿/.test(explicitRaw)
      ? 'THB'
      : /AUD|A\$/.test(explicitRaw)
        ? 'AUD'
        : /USD|US\$/.test(explicitRaw)
          ? 'USD'
          : explicitRaw;
  let detected = '';
  if (/^A\$|AUD\b/i.test(text)) detected = 'AUD';
  else if (/^฿|THB\b|บาท/i.test(text)) detected = 'THB';
  else if (/^US\$|^\$|USD\b/i.test(text)) detected = 'USD';
  else if (/^KS\b|MMK\b|ကျပ်/i.test(text)) detected = 'MMK';

  const currency = explicit || detected || 'AUD';
  if (!SUPPORTED_CSV_CURRENCIES.includes(currency)) {
    return { currency, amount: NaN, invalidCurrency: true };
  }
  const numericText = text.replace(/(?:A\$|US\$|AUD|THB|USD|MMK|KS|฿|\$|ကျပ်|บาท|,|\s)/gi, '');
  const amount = numericText ? Number(numericText) : NaN;
  return { currency, amount: Number.isFinite(amount) ? amount : NaN, invalidCurrency: false };
}

function parseStrictNumber(value) {
  const cleaned = normalizeLocalizedDigits(value).replace(/[,\s]/g, '');
  if (!cleaned) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

const IMAGE_FILENAME_RE = /^[^<>:"|?*\r\n/\\]+\.(jpe?g|png|webp|gif|heic|avif)$/i;
const LOCAL_PATH_WITH_IMAGE_RE = /(?:^|[\\/])([^\\/]+\.(jpe?g|png|webp|gif|heic|avif))$/i;
const SOCIAL_PAGE_HOST_RE = /(?:^|\.)(facebook\.com|fb\.com|instagram\.com|tiktok\.com)$/i;

/**
 * Normalizes a CSV image_url cell:
 * - Blank -> missing (seller attaches photo in preview before publishing)
 * - Local filename / path (e.g. "shirt.jpg" or "C:\Photos\shirt.jpg") -> filename match slot
 * - Google Drive / Dropbox share links -> auto-converted to direct image URL
 * - Social media page URLs -> rejected with clear guidance
 * - Direct https:// or images/... -> accepted as-is
 */
export function normalizeCsvImageInput(raw) {
  const clean = String(raw || '').trim();
  if (!clean) {
    return { status: 'missing', url: '', expectedFile: '' };
  }
  if (/^images\/[a-zA-Z0-9._/-]+$/.test(clean)) {
    return { status: 'ok', url: clean, expectedFile: '' };
  }
  if (IMAGE_FILENAME_RE.test(clean)) {
    return { status: 'filename', url: '', expectedFile: clean };
  }
  if (/^[a-zA-Z]:\\|^\/|^~\/|^\.\\/.test(clean)) {
    const m = clean.match(LOCAL_PATH_WITH_IMAGE_RE);
    if (m?.[1]) {
      return { status: 'filename', url: '', expectedFile: m[1] };
    }
    return {
      status: 'invalid',
      url: '',
      expectedFile: '',
      error: 'local file paths cannot be read from CSV — leave image_url blank or enter just the filename (e.g. shirt.jpg) and upload photos below',
    };
  }
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        status: 'invalid',
        url: '',
        expectedFile: '',
        error: 'image_url must be a valid https:// photo link, Google Drive link, or filename (e.g. shirt.jpg)',
      };
    }
    if (SOCIAL_PAGE_HOST_RE.test(parsed.hostname)) {
      return {
        status: 'invalid',
        url: '',
        expectedFile: '',
        error: 'Facebook/Instagram/TikTok links are web pages, not direct photos — leave blank and upload the photo below, or use Google Drive',
      };
    }
    // Google Drive share links -> direct high-res thumbnail URL
    if (/(?:^|\.)drive\.google\.com$/i.test(parsed.hostname)) {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const id = fileMatch?.[1] || parsed.searchParams.get('id');
      if (id) {
        return {
          status: 'ok',
          url: `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1000`,
          expectedFile: '',
          note: 'Google Drive link converted',
        };
      }
    }
    // Dropbox share links -> direct raw image URL
    if (/(?:^|\.)dropbox\.com$/i.test(parsed.hostname)) {
      parsed.searchParams.delete('dl');
      parsed.searchParams.set('raw', '1');
      return {
        status: 'ok',
        url: parsed.toString(),
        expectedFile: '',
        note: 'Dropbox link converted',
      };
    }
    return { status: 'ok', url: clean, expectedFile: '' };
  } catch {
    return {
      status: 'invalid',
      url: '',
      expectedFile: '',
      error: 'image_url must be a valid https:// photo link, Google Drive link, or filename (e.g. shirt.jpg)',
    };
  }
}

function isRestrictedListing(name, description) {
  const combined = `${name} ${description}`;
  return RESTRICTED_ITEM_PATTERNS.some((re) => re.test(combined));
}

const HEADER_ALIASES = {
  name: ['name', 'product', 'product name', 'title', 'item', 'item name', 'အမည်', 'ပစ္စည်းအမည်', 'ชื่อสินค้า'],
  category: ['category', 'category_slug', 'department', 'အမျိုးအစား', 'หมวดหมู่'],
  currency: ['currency', 'curr', 'ccy', 'ငွေကြေး', 'สกุลเงิน'],
  price: ['price', 'price_mmk', 'price_aud', 'price_thb', 'sale_price', 'ဈေးနှုန်း', 'ราคา'],
  original_price: ['original_price', 'compare_at', 'old_price', 'မူရင်းဈေး', 'ราคาเดิม'],
  stock: ['stock', 'qty', 'quantity', 'inventory', 'လက်ကျန်', 'အရေအတွက်', 'สต็อก'],
  badge: ['badge', 'tag', 'label', 'တံဆိပ်'],
  image_url: ['image_url', 'image', 'photo', 'photo_url', 'picture', 'ပုံ', 'รูปภาพ'],
  description: ['description', 'desc', 'details', 'အကြောင်းအရာ', 'ဖော်ပြချက်', 'รายละเอียด'],
  condition: ['condition', 'item_condition', 'state', 'အခြေအနေ'],
  type: ['type', 'listing_type', 'အမျိုးအစားခွဲ'],
  local_collect: ['local_collect', 'collect', 'pickup', 'local_pickup', 'ကိုယ်တိုင်လာယူ'],
  pickup_area: ['pickup_area', 'pickup_location', 'location', 'suburb', 'နေရာ'],
  country: ['country', 'destination', 'နိုင်ငံ', 'ประเทศ'],
  city: ['city', 'township', 'မြို့', 'เมือง'],
};

function mapHeaderIndex(headerRow) {
  const normalized = headerRow.map((h) => String(h || '').trim().toLowerCase().replace(/\s+/g, ' '));
  const index = {};
  Object.entries(HEADER_ALIASES).forEach(([field, aliases]) => {
    const found = normalized.findIndex((h) => aliases.includes(h));
    if (found !== -1) index[field] = found;
  });
  return index;
}

/**
 * Strictly validates seller CSV / pasted spreadsheet text and returns clear reminders on failure.
 */
export function parseBulkCatalogCsv(rawText, ownerUser) {
  const rows = parseDelimitedText(rawText);
  if (rows.length === 0) {
    return {
      items: [],
      errors: ['Please upload a .csv file or paste your spreadsheet rows first.'],
      missingColumns: [],
      blocked: true,
    };
  }

  const headerIndex = mapHeaderIndex(rows[0]);
  const missingColumns = REQUIRED_CSV_COLUMNS.filter((col) => headerIndex[col] == null);
  if (missingColumns.length > 0) {
    return {
      items: [],
      missingColumns,
      errors: [
        `Missing required column(s): ${missingColumns.join(', ')}. Please include the header row from the official .csv template.`,
      ],
      blocked: true,
    };
  }

  const dataRowCount = rows.length - 1;
  if (dataRowCount <= 0) {
    return {
      items: [],
      missingColumns: [],
      errors: ['Your CSV only has a header row. Add at least 1 product row below the header.'],
      blocked: true,
    };
  }

  const errors = [];
  if (dataRowCount > MAX_BULK_ITEMS) {
    errors.push(`Limit is ${MAX_BULK_ITEMS} items per upload (you have ${dataRowCount}). Please split into smaller files.`);
    return { items: [], missingColumns: [], errors, blocked: true };
  }

  const items = [];
  let hasRestricted = false;

  for (let i = 1; i < rows.length; i += 1) {
    const cols = rows[i];
    const rowNum = i + 1;
    const get = (field) => (headerIndex[field] != null ? (cols[headerIndex[field]] || '') : '');
    const rowIssues = [];

    const name = get('name').trim();
    const minNameLen = /[^\u0020-\u007E]/.test(name) ? 2 : 3;
    if (name.length < minNameLen || name.length > 120) {
      rowIssues.push(`name must be ${minNameLen}–120 characters`);
    }

    const catRaw = get('category').trim();
    const cat = matchApprovedCategory(catRaw);
    if (!cat) {
      rowIssues.push(`category "${catRaw || '(empty)'}" is not approved (use: ${ALLOWED_CATEGORY_SLUGS.slice(0, 6).join(', ')}, ...)`);
    }

    const parsedPrice = detectCurrencyAndAmount(get('price'), get('currency'));
    const bounds = CURRENCY_BOUNDS[parsedPrice.currency] || CURRENCY_BOUNDS.AUD;
    let priceMmk = NaN;
    if (parsedPrice.invalidCurrency) {
      rowIssues.push(`currency "${parsedPrice.currency}" is not supported (use: ${SUPPORTED_CSV_CURRENCIES.join(', ')})`);
    } else if (!Number.isFinite(parsedPrice.amount) || parsedPrice.amount < bounds.min || parsedPrice.amount > bounds.max) {
      rowIssues.push(`price must be within ${bounds.label}`);
    } else {
      priceMmk = Math.round(parsedPrice.amount * CURRENCY_RATES_TO_MMK[parsedPrice.currency]);
    }

    const origRaw = get('original_price').trim();
    let originalPriceMmk = null;
    let sourceOriginalPrice = null;
    if (origRaw) {
      const parsedOrig = detectCurrencyAndAmount(origRaw, parsedPrice.currency);
      if (!Number.isFinite(parsedOrig.amount) || (Number.isFinite(parsedPrice.amount) && parsedOrig.amount <= parsedPrice.amount)) {
        rowIssues.push('original_price must be higher than price (or leave blank)');
      } else {
        sourceOriginalPrice = parsedOrig.amount;
        originalPriceMmk = Math.round(parsedOrig.amount * CURRENCY_RATES_TO_MMK[parsedOrig.currency]);
      }
    }

    const stock = parseStrictNumber(get('stock'));
    if (!Number.isInteger(stock) || stock < 1 || stock > 10000) {
      rowIssues.push('stock must be a whole number from 1 to 10,000');
    }

    const imageCheck = normalizeCsvImageInput(get('image_url'));
    if (imageCheck.status === 'invalid') {
      rowIssues.push(imageCheck.error);
    }

    const description = get('description').trim();
    const minDescLen = /[^\u0020-\u007E]/.test(description) ? 6 : 10;
    if (description.length < minDescLen) {
      rowIssues.push(`description must be at least ${minDescLen} characters`);
    }

    if (isRestrictedListing(name, description)) {
      hasRestricted = true;
      rowIssues.push('restricted or prohibited item — not allowed on Trendy Marketplace');
    }

    if (rowIssues.length > 0) {
      errors.push(`Row ${rowNum}${name ? ` (${name})` : ''}: ${rowIssues.join('; ')}.`);
      continue;
    }

    const badge = get('badge').trim().slice(0, 32) || (cat.id === 'services' ? 'Remote Service' : 'In Stock');
    const rawType = get('type').trim().toLowerCase();
    const itemType = (['service', 'remote', 'remote_service', 'consulting'].includes(rawType) || cat.id === 'services')
      ? 'service'
      : (rawType === 'digital' || cat.id === 'digital' ? 'digital' : 'physical');
    const rawCond = get('condition').trim().toLowerCase().replace(/[\s-]+/g, '_');
    const condition = (itemType === 'digital' || itemType === 'service')
      ? 'new'
      : (['like_new', 'good', 'fair'].includes(rawCond)
        ? rawCond
        : (cat.id === 'secondhand' ? 'good' : 'new'));
    const rawCollect = get('local_collect').trim().toLowerCase();
    const localCollect = itemType !== 'digital' && ['yes', 'true', '1', 'collect', 'pickup', 'y'].includes(rawCollect);
    const pickupArea = itemType !== 'digital' ? get('pickup_area').trim().slice(0, 60) : '';
    const rawCity = get('city').trim().slice(0, 60) || pickupArea;
    const explicitCountry = normalizeItemCountry(get('country') || get('location'));
    const locationCountry = explicitCountry
      || ((itemType === 'service' || itemType === 'digital') ? 'Remote' : '')
      || normalizeItemCountry(rawCity)
      || (parsedPrice.currency === 'AUD' ? 'Australia' : parsedPrice.currency === 'THB' ? 'Thailand' : 'Myanmar');

    const needsPhoto = imageCheck.status !== 'ok';
    const image = imageCheck.url || '';

    items.push({
      id: generateUniqueId(),
      name,
      category_slug: cat.id,
      category_name: cat.name,
      type: itemType,
      condition,
      localCollect,
      pickupArea,
      locationCountry,
      locationCity: rawCity,
      price: priceMmk,
      original_price: originalPriceMmk,
      sourceCurrency: parsedPrice.currency,
      sourcePrice: parsedPrice.amount,
      sourceOriginalPrice,
      stock,
      rating: 4.8,
      reviews_count: 0,
      badge,
      badge_type: 'success',
      image,
      photos: image ? [image] : [],
      needsPhoto,
      expectedPhotoFile: imageCheck.expectedFile || '',
      photoNote: imageCheck.note || '',
      visible: true,
      featured: false,
      description,
      specs: { Category: cat.name, Dispatch: 'Tracked Courier' },
      ownerEmail: String(ownerUser?.email || '').trim().toLowerCase(),
      ownerPhone: String(ownerUser?.phone || '').trim(),
      ownerName: String(ownerUser?.name || '').trim(),
    });
  }

  return {
    items,
    missingColumns: [],
    errors,
    blocked: hasRestricted || errors.length > 0 || items.length === 0,
  };
}
