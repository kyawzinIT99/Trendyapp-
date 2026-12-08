import { CATEGORIES, generateUniqueId } from './api';
import { AUD_TO_MMK, THB_TO_MMK, USD_TO_MMK } from './currency';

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
  'image_url',
  'description',
];

export const OPTIONAL_CSV_COLUMNS = ['currency', 'original_price', 'badge'];

const CSV_HEADERS = [
  'name',
  'category',
  'currency',
  'price',
  'original_price',
  'stock',
  'badge',
  'image_url',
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
      'images/headset.jpg',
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
      'images/headset.jpg',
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
 * Exports an owner's catalog items as a UTF-8 CSV (in AUD by default) so they can edit offline.
 */
export function exportItemsToCsv(items, currency = 'AUD') {
  const code = SUPPORTED_CSV_CURRENCIES.includes(currency) ? currency : 'AUD';
  const rate = CURRENCY_RATES_TO_MMK[code] || 1;
  const rows = (items || []).map((item) => [
    item.name || '',
    item.category_slug || 'hardware',
    code,
    Math.round((Number(item.price) || 0) / rate),
    item.original_price ? Math.round(Number(item.original_price) / rate) : '',
    item.stock ?? 0,
    item.badge || '',
    item.image || '',
    item.description || '',
  ]);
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

function matchApprovedCategory(raw) {
  const q = String(raw || '').trim().toLowerCase();
  if (!q) return null;
  return (
    STORE_CATEGORIES.find((c) => c.id.toLowerCase() === q || c.name.toLowerCase() === q) ||
    STORE_CATEGORIES.find((c) => c.name.toLowerCase().includes(q)) ||
    null
  );
}

function detectCurrencyAndAmount(rawPrice, explicitCurrency) {
  const text = String(rawPrice ?? '').trim();
  const explicit = String(explicitCurrency || '').trim().toUpperCase();
  let detected = '';
  if (/^A\$|AUD\b/i.test(text)) detected = 'AUD';
  else if (/^฿|THB\b/i.test(text)) detected = 'THB';
  else if (/^US\$|^\$|USD\b/i.test(text)) detected = 'USD';
  else if (/^KS\b|MMK\b|ကျပ်/i.test(text)) detected = 'MMK';

  const currency = explicit || detected || 'AUD';
  if (!SUPPORTED_CSV_CURRENCIES.includes(currency)) {
    return { currency, amount: NaN, invalidCurrency: true };
  }
  const numericText = text.replace(/(?:A\$|US\$|AUD|THB|USD|MMK|KS|฿|\$|ကျပ်|,|\s)/gi, '');
  const amount = numericText ? Number(numericText) : NaN;
  return { currency, amount: Number.isFinite(amount) ? amount : NaN, invalidCurrency: false };
}

function parseStrictNumber(value) {
  const cleaned = String(value ?? '').replace(/[,\s]/g, '');
  if (!cleaned) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function isValidImagePath(url) {
  const clean = String(url || '').trim();
  if (!clean) return false;
  if (/^images\/[a-zA-Z0-9._/-]+$/.test(clean)) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isRestrictedListing(name, description) {
  const combined = `${name} ${description}`;
  return RESTRICTED_ITEM_PATTERNS.some((re) => re.test(combined));
}

const HEADER_ALIASES = {
  name: ['name', 'product', 'product name', 'title', 'item', 'item name'],
  category: ['category', 'category_slug', 'department'],
  currency: ['currency', 'curr', 'ccy'],
  price: ['price', 'price_mmk', 'price_aud', 'price_thb', 'sale_price'],
  original_price: ['original_price', 'compare_at', 'old_price'],
  stock: ['stock', 'qty', 'quantity', 'inventory'],
  badge: ['badge', 'tag', 'label'],
  image_url: ['image_url', 'image', 'photo', 'photo_url', 'picture'],
  description: ['description', 'desc', 'details'],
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
    if (name.length < 3 || name.length > 120) {
      rowIssues.push('name must be 3–120 characters');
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
    if (origRaw) {
      const parsedOrig = detectCurrencyAndAmount(origRaw, parsedPrice.currency);
      if (!Number.isFinite(parsedOrig.amount) || (Number.isFinite(parsedPrice.amount) && parsedOrig.amount <= parsedPrice.amount)) {
        rowIssues.push('original_price must be higher than price (or leave blank)');
      } else {
        originalPriceMmk = Math.round(parsedOrig.amount * CURRENCY_RATES_TO_MMK[parsedOrig.currency]);
      }
    }

    const stock = parseStrictNumber(get('stock'));
    if (!Number.isInteger(stock) || stock < 1 || stock > 10000) {
      rowIssues.push('stock must be a whole number from 1 to 10,000');
    }

    const image = get('image_url').trim();
    if (!isValidImagePath(image)) {
      rowIssues.push('image_url must be a valid https:// photo URL or images/... path');
    }

    const description = get('description').trim();
    if (description.length < 10) {
      rowIssues.push('description must be at least 10 characters');
    }

    if (isRestrictedListing(name, description)) {
      hasRestricted = true;
      rowIssues.push('restricted or prohibited item — not allowed on Trendy Marketplace');
    }

    if (rowIssues.length > 0) {
      errors.push(`Row ${rowNum}${name ? ` (${name})` : ''}: ${rowIssues.join('; ')}.`);
      continue;
    }

    const badge = get('badge').trim().slice(0, 32) || 'In Stock';

    items.push({
      id: generateUniqueId(),
      name,
      category_slug: cat.id,
      category_name: cat.name,
      type: 'physical',
      price: priceMmk,
      original_price: originalPriceMmk,
      sourceCurrency: parsedPrice.currency,
      sourcePrice: parsedPrice.amount,
      stock,
      rating: 4.8,
      reviews_count: 0,
      badge,
      badge_type: 'success',
      image,
      photos: [image],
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
