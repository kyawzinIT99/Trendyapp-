import { CATEGORIES, generateUniqueId } from './api';

const STORE_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'all');

const CSV_HEADERS = [
  'name',
  'category',
  'price',
  'original_price',
  'stock',
  'badge',
  'image_url',
  'description',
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
      '35000',
      '45000',
      '40',
      'New Arrival',
      'images/headset.jpg',
      'Breathable 100% combed cotton crewneck t-shirt for everyday wear.',
    ],
    [
      'Wireless Noise-Cancelling Earbuds',
      'hardware',
      '185000',
      '220000',
      '25',
      'Best Seller',
      'images/headset.jpg',
      'Active noise cancellation with 30-hour battery case and USB-C fast charging.',
    ],
    [
      'Hydrating Vitamin C Serum 30ml',
      'beauty',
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
 * Exports an owner's catalog items as a UTF-8 CSV so they can edit offline in Excel or Google Sheets.
 */
export function exportItemsToCsv(items) {
  const rows = (items || []).map((item) => [
    item.name || '',
    item.category_slug || 'hardware',
    item.price || 0,
    item.original_price || '',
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

  // Detect delimiter from first line (tab vs comma)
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

function matchCategory(raw) {
  const q = String(raw || '').trim().toLowerCase();
  if (!q) return STORE_CATEGORIES[0];
  const exact = STORE_CATEGORIES.find(
    (c) => c.id.toLowerCase() === q || c.name.toLowerCase() === q
  );
  if (exact) return exact;
  const partial = STORE_CATEGORIES.find(
    (c) => c.name.toLowerCase().includes(q) || q.includes(c.id.toLowerCase())
  );
  return partial || STORE_CATEGORIES[0];
}

function parseNumber(value, fallback = 0) {
  const cleaned = String(value ?? '').replace(/[^\d.-]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

const HEADER_ALIASES = {
  name: ['name', 'product', 'product name', 'title', 'item', 'item name'],
  category: ['category', 'category_slug', 'department', 'type'],
  price: ['price', 'price_mmk', 'sale_price', 'amount'],
  original_price: ['original_price', 'compare_at', 'mrp', 'old_price', 'list_price'],
  stock: ['stock', 'qty', 'quantity', 'inventory'],
  badge: ['badge', 'tag', 'label'],
  image: ['image_url', 'image', 'photo', 'photo_url', 'picture'],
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
 * Parses seller CSV / pasted spreadsheet text into ready-to-publish catalog items.
 */
export function parseBulkCatalogCsv(rawText, ownerUser) {
  const rows = parseDelimitedText(rawText);
  if (rows.length === 0) {
    return { items: [], errors: ['Paste CSV rows or select a .csv file first.'] };
  }

  let headerIndex = mapHeaderIndex(rows[0]);
  let startRow = 1;
  if (headerIndex.name == null && headerIndex.price == null) {
    // Allow headerless paste in standard template column order
    headerIndex = {
      name: 0,
      category: 1,
      price: 2,
      original_price: 3,
      stock: 4,
      badge: 5,
      image: 6,
      description: 7,
    };
    startRow = 0;
  }

  const items = [];
  const errors = [];

  for (let i = startRow; i < rows.length; i += 1) {
    const cols = rows[i];
    const get = (field) => (headerIndex[field] != null ? (cols[headerIndex[field]] || '') : '');
    const name = get('name').trim();
    const price = parseNumber(get('price'), -1);

    if (!name) {
      errors.push(`Row ${i + 1}: missing product name (skipped).`);
      continue;
    }
    if (price <= 0) {
      errors.push(`Row ${i + 1} (${name}): invalid or missing price (skipped).`);
      continue;
    }

    const cat = matchCategory(get('category'));
    const origRaw = get('original_price');
    const originalPrice = origRaw ? parseNumber(origRaw, 0) : null;
    const stock = Math.max(0, Math.round(parseNumber(get('stock'), 20)));
    const image = get('image').trim() || 'images/headset.jpg';
    const badge = get('badge').trim() || 'In Stock';
    const description = get('description').trim() || `${name} — available for tracked courier delivery.`;

    items.push({
      id: generateUniqueId(),
      name,
      category_slug: cat.id,
      category_name: cat.name,
      type: 'physical',
      price,
      original_price: originalPrice && originalPrice > price ? originalPrice : null,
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

  return { items, errors };
}
