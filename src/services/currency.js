// Myanmar Kyat — storefront, checkout, admin, and sheet totals.

export const CURRENCY_CODE = 'MMK';
export const CURRENCY_FLAG_KEY = 'trendy_currency';
export const DISPLAY_CURRENCY_KEY = 'trendy_display_currency';
export const USD_TO_MMK = 3500;
export const AUD_TO_MMK = 1500;
export const THB_TO_MMK = 120;

export const DISPLAY_CURRENCIES = [
  { id: 'AUD', short: 'A$', label: 'Australian Dollar (AUD)' },
  { id: 'THB', short: '฿', label: 'Thai Baht (THB)' },
  { id: 'MMK', short: 'Ks', label: 'Myanmar Kyat (MMK)' },
];

export const COUNTRY_CURRENCY = {
  Australia: 'AUD',
  Thailand: 'THB',
  Myanmar: 'MMK',
};

const MM_DIGITS = '၀၁၂၃၄၅၆၇၈၉';

export function normalizeLocalizedDigits(value) {
  return String(value ?? '')
    .replace(/[\u1040-\u1049]/g, (ch) => String(ch.charCodeAt(0) - 0x1040))
    .replace(/[\u0E50-\u0E59]/g, (ch) => String(ch.charCodeAt(0) - 0x0E50))
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\uFF10-\uFF19]/g, (ch) => String(ch.charCodeAt(0) - 0xFF10))
    .replace(/\uFF0E/g, '.')
    .replace(/\uFF0C/g, ',');
}

export function formatMoney(mmkAmount, currency = 'AUD', lang = 'en') {
  const n = Math.round(Number(mmkAmount) || 0);
  if (currency === 'AUD') {
    const aud = Math.round(n / AUD_TO_MMK);
    return `A$${aud.toLocaleString('en-US')}`;
  }
  if (currency === 'THB') {
    const thb = Math.round(n / THB_TO_MMK);
    return `฿${thb.toLocaleString('en-US')}`;
  }
  return formatMmk(n, lang);
}

export function looksLikeUsd(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && n < 5000;
}

export function toMmk(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (!looksLikeUsd(n)) return Math.round(n);
  return Math.round((n * USD_TO_MMK) / 1000) * 1000;
}

export function formatMmk(amount, lang = 'en') {
  const n = Math.round(Number(amount) || 0);
  const grouped = n.toLocaleString('en-US');
  if (lang === 'my') {
    return `${grouped.replace(/\d/g, (d) => MM_DIGITS[d])} ကျပ်`;
  }
  return `Ks ${grouped}`;
}

function migrateItemMoney(item) {
  if (!item || typeof item !== 'object') return item;
  const next = { ...item };
  if (looksLikeUsd(next.price)) next.price = toMmk(next.price);
  else if (Number.isFinite(Number(next.price))) next.price = Math.round(Number(next.price));
  if (next.original_price != null && next.original_price !== '') {
    next.original_price = looksLikeUsd(next.original_price)
      ? toMmk(next.original_price)
      : Math.round(Number(next.original_price));
  }
  return next;
}

function migrateOrderMoney(order) {
  if (!order || typeof order !== 'object') return order;
  const next = { ...order };
  ['total', 'subtotal', 'deliveryFee', 'discount'].forEach((key) => {
    if (looksLikeUsd(next[key])) next[key] = toMmk(next[key]);
  });
  if (Array.isArray(next.items)) next.items = next.items.map(migrateItemMoney);
  if (next.delivery && looksLikeUsd(next.delivery.price)) {
    next.delivery = { ...next.delivery, price: toMmk(next.delivery.price) };
  }
  return next;
}

export function migrateCatalogToMmk(items) {
  if (!Array.isArray(items)) return items;
  return items.map(migrateItemMoney);
}

export function migrateCartToMmk(cart) {
  if (!Array.isArray(cart)) return cart;
  return cart.map(migrateItemMoney);
}

export function migrateOrdersToMmk(orders) {
  if (!Array.isArray(orders)) return orders;
  return orders.map(migrateOrderMoney);
}

export function currencyAlreadyMmk() {
  try {
    return localStorage.getItem(CURRENCY_FLAG_KEY) === 'MMK';
  } catch {
    return false;
  }
}

export function markCurrencyMmk() {
  try { localStorage.setItem(CURRENCY_FLAG_KEY, 'MMK'); } catch { /* ignore */ }
}

export const SUPPORTED_CURRENCIES = ['AUD', 'THB', 'USD', 'MMK'];

export function normalizeCurrencyCode(code, fallback = 'MMK') {
  const upper = String(code || '').trim().toUpperCase();
  return SUPPORTED_CURRENCIES.includes(upper) ? upper : fallback;
}

function formatDecimalCurrency(amount) {
  const n = Math.max(0, Number(amount) || 0);
  if (Math.abs(n - Math.round(n)) < 0.005) {
    return Math.round(n).toLocaleString('en-US');
  }
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatNativeMoney(amount, currencyCode = 'MMK', lang = 'en') {
  const code = normalizeCurrencyCode(currencyCode, 'MMK');
  const n = Math.max(0, Number(amount) || 0);
  if (code === 'MMK') return formatMmk(n, lang);
  const formatted = formatDecimalCurrency(n);
  if (code === 'AUD') return `A$${formatted}`;
  if (code === 'THB') return `฿${formatted}`;
  return `US$${formatted}`;
}

export function getItemNativePricing(item) {
  const hasExplicitCurrency = SUPPORTED_CURRENCIES.includes(String(item?.sourceCurrency || '').trim().toUpperCase());
  const rawSourcePrice = item?.sourcePrice;
  if (
    hasExplicitCurrency &&
    rawSourcePrice != null &&
    rawSourcePrice !== '' &&
    Number.isFinite(Number(rawSourcePrice))
  ) {
    const currency = normalizeCurrencyCode(item.sourceCurrency, 'MMK');
    const rawOrig = item?.sourceOriginalPrice;
    const origNum = (rawOrig != null && rawOrig !== '' && Number.isFinite(Number(rawOrig)) && Number(rawOrig) > 0)
      ? Number(rawOrig)
      : null;
    return {
      currency,
      amount: Math.max(0, Number(rawSourcePrice)),
      originalAmount: origNum,
      isNative: true,
    };
  }
  const mmk = Math.max(0, Math.round(Number(item?.price) || 0));
  const origMmk = item?.original_price ? Math.max(0, Math.round(Number(item.original_price) || 0)) : null;
  return {
    currency: 'MMK',
    amount: mmk,
    originalAmount: origMmk,
    isNative: false,
  };
}

export function formatItemPrice(item, lang = 'en', multiplier = 1) {
  const p = getItemNativePricing(item);
  const qty = Number.isFinite(Number(multiplier)) ? Number(multiplier) : 1;
  return formatNativeMoney(p.amount * qty, p.currency, lang);
}

export function formatItemOriginalPrice(item, lang = 'en') {
  const p = getItemNativePricing(item);
  return p.originalAmount != null && p.originalAmount > 0
    ? formatNativeMoney(p.originalAmount, p.currency, lang)
    : '';
}

function roundForCurrency(value, currencyCode) {
  const n = Math.max(0, Number(value) || 0);
  if (currencyCode === 'MMK') return Math.round(n);
  return Math.round(n * 100) / 100;
}

export function summarizeNativeTotals(items, extraFees = [], lang = 'en', options = {}) {
  const totals = new Map();
  const discounts = new Map();

  (Array.isArray(items) ? items : []).forEach((item) => {
    const p = getItemNativePricing(item);
    const qty = Math.max(1, Number(item?.quantity) || 1);
    const prev = totals.get(p.currency) || 0;
    totals.set(p.currency, roundForCurrency(prev + p.amount * qty, p.currency));
  });

  const pct = Number(options?.percentDiscount) || 0;
  if (pct > 0) {
    SUPPORTED_CURRENCIES.forEach((code) => {
      const sub = totals.get(code) || 0;
      if (sub > 0) {
        const disc = roundForCurrency(sub * (pct / 100), code);
        if (disc > 0) {
          discounts.set(code, disc);
          totals.set(code, roundForCurrency(Math.max(0, sub - disc), code));
        }
      }
    });
  }

  const flatMmk = Number(options?.flatMmkDiscount) || 0;
  if (flatMmk > 0 && (totals.get('MMK') || 0) > 0) {
    const subMmk = totals.get('MMK') || 0;
    const discMmk = Math.min(subMmk, Math.round(flatMmk));
    if (discMmk > 0) {
      discounts.set('MMK', Math.round((discounts.get('MMK') || 0) + discMmk));
      totals.set('MMK', Math.max(0, Math.round(subMmk - discMmk)));
    }
  }

  (Array.isArray(extraFees) ? extraFees : []).forEach((fee) => {
    if (!fee || !(Number(fee.amount) > 0)) return;
    const code = normalizeCurrencyCode(fee.currency, 'MMK');
    const prev = totals.get(code) || 0;
    totals.set(code, roundForCurrency(prev + Number(fee.amount), code));
  });

  const byCurrency = SUPPORTED_CURRENCIES
    .map((code) => ({ currency: code, amount: totals.get(code) || 0 }))
    .filter((entry) => entry.amount > 0);

  const discountByCurrency = SUPPORTED_CURRENCIES
    .map((code) => ({ currency: code, amount: discounts.get(code) || 0 }))
    .filter((entry) => entry.amount > 0);

  const primaryCurrency = byCurrency[0]?.currency
    || (items?.[0] ? getItemNativePricing(items[0]).currency : 'MMK');

  const formatted = byCurrency.length > 0
    ? byCurrency.map((entry) => formatNativeMoney(entry.amount, entry.currency, lang)).join(' + ')
    : formatNativeMoney(0, primaryCurrency, lang);

  const discountFormatted = discountByCurrency.length > 0
    ? discountByCurrency.map((entry) => formatNativeMoney(entry.amount, entry.currency, lang)).join(' + ')
    : '';

  return {
    byCurrency,
    discountByCurrency,
    formatted,
    discountFormatted,
    isSingleCurrency: byCurrency.length <= 1,
    primaryCurrency,
  };
}
