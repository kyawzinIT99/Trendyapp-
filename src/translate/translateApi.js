// API client for Trendy Live Translate AI dedicated TRANS- minute-credit wallet.
// Strictly separate from free access and CLUB- all-services VIP subscriptions.

const DEFAULT_ENDPOINT = import.meta.env.VITE_TRANSLATE_ENDPOINT
  || (import.meta.env.VITE_SUPABASE_URL
    ? `${import.meta.env.VITE_SUPABASE_URL.replace(/\/$/, '')}/functions/v1/trendy-translate`
    : '');

const STORAGE_KEY = 'trendy_translate_code_v1';

export function normalizeTranslateCode(raw = '') {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidTranslateCodeFormat(raw = '') {
  const code = normalizeTranslateCode(raw);
  return /^TRANS-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code);
}

export function readSavedTranslateCode() {
  if (typeof window === 'undefined') return '';
  try {
    const code = normalizeTranslateCode(window.localStorage.getItem(STORAGE_KEY) || '');
    return code.startsWith('TRANS-') ? code : '';
  } catch {
    return '';
  }
}

export function saveTranslateCode(raw = '') {
  const code = normalizeTranslateCode(raw);
  if (typeof window === 'undefined') return;
  try {
    if (code) window.localStorage.setItem(STORAGE_KEY, code);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch { /* ignore storage restrictions */ }
}

async function postTranslate(body) {
  if (!DEFAULT_ENDPOINT) {
    throw new Error('Live Translate backend is not yet deployed. Configure VITE_SUPABASE_URL or VITE_TRANSLATE_ENDPOINT.');
  }
  const res = await fetch(DEFAULT_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data;
}

export async function fetchTranslateBalance(code) {
  return postTranslate({
    action: 'translate_usage',
    code: normalizeTranslateCode(code),
  });
}

export async function requestTranslateToken({
  code,
  sourceLanguageCode = 'en',
  targetLanguageCode = 'es',
}) {
  return postTranslate({
    action: 'translate_token',
    code: normalizeTranslateCode(code),
    sourceLanguageCode,
    targetLanguageCode,
  });
}

export async function reportTranslateUsage({ code, elapsedSeconds }) {
  if (!code || !elapsedSeconds || elapsedSeconds < 1) return null;
  return postTranslate({
    action: 'translate_commit_usage',
    code: normalizeTranslateCode(code),
    elapsedSeconds: Math.max(1, Math.round(elapsedSeconds)),
  }).catch(() => null);
}

export const TELEGRAM_BOT_URL = 'https://t.me/TrendyAppShop_bot';
export const PACK_ORDER_WEBHOOK_URL =
  'https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-studio-pack-order';

export function generateTranslateOrderRef() {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `TRQ-${stamp}${rand}`;
}

export function buildOwnerTranslateAdminUrl({ minutes = 60, buyerName = '', buyerContact = '', orderRef = '', existingCode = '' } = {}) {
  const url = new URL('https://trendyshop.app/coloring/');
  url.searchParams.set('admin', '1');
  url.searchParams.set('mode', 'translate');
  url.searchParams.set('minutes', String(Number(minutes) || 60));
  if (buyerName) url.searchParams.set('name', String(buyerName).trim().slice(0, 80));
  if (buyerContact) url.searchParams.set('contact', String(buyerContact).trim().slice(0, 80));
  if (orderRef) url.searchParams.set('ref', String(orderRef).trim().slice(0, 48));
  if (existingCode) url.searchParams.set('code', String(existingCode).trim().toUpperCase().slice(0, 20));
  return url.toString();
}

export async function submitTranslateOrderAlert({ packLabel = '60 min', minutes = 60, price = '', code = '', refillMode = 'same', buyerName = '', buyerContact = '', paymentMethod = 'PromptPay / KBZPay' } = {}) {
  const orderRef = generateTranslateOrderRef();
  const isSameCode = Boolean(code) && refillMode !== 'new';
  const adminCode = isSameCode ? code : '';
  const adminUrl = buildOwnerTranslateAdminUrl({ minutes, buyerName, buyerContact, orderRef, existingCode: adminCode });
  const payload = {
    orderRef,
    serviceType: 'translate_credit',
    serviceLabel: 'Live Translate AI (TRANS-)',
    itemId: `trans-${minutes}m`,
    itemTitle: isSameCode ? `TOP UP SAME CODE: ${code} (+${packLabel})` : `NEW SEPARATE TRANS- CODE · ${packLabel}`,
    itemDetail: isSameCode
      ? `Add +${minutes} min to EXISTING code ${code}`
      : `Issue a BRAND-NEW ${minutes}-min TRANS- code (separate from ${code || 'existing'})`,
    priceLabel: price,
    buyerName: String(buyerName || 'Customer').trim(),
    buyerContact: String(buyerContact || '-').trim(),
    paymentMethod,
    customerDemand: `${isSameCode ? `SAME CODE REFILL (${code}): add +${packLabel}` : `NEW SEPARATE TRANS- CODE: ${packLabel}`}\nReply back via Email or Telegram.\nAdmin 1-Tap Approve: ${adminUrl}`,
    adminUrl,
    lang: 'en',
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(PACK_ORDER_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data?.ok === true, orderRef, adminUrl, isSameCode };
  } catch {
    return { ok: false, orderRef, adminUrl, isSameCode };
  } finally {
    clearTimeout(timer);
  }
}

export function buildRefillTelegramUrl({ packLabel = 'Refill Minutes', code = '', refillMode = 'same', contact = '', orderRef = '' } = {}) {
  const isSameCode = Boolean(code) && refillMode !== 'new';
  const text = [
    `[Trendy Live Translate AI · ${orderRef || 'TRANS- Request'}]`,
    `Mode: ${isSameCode ? `Add minutes to SAME code (${code})` : 'Issue a NEW separate TRANS- code'}`,
    `Pack: ${packLabel}`,
    contact ? `Reply via: ${contact}` : 'Reply via: Email or Telegram',
  ].join('\n');
  return `${TELEGRAM_BOT_URL}?text=${encodeURIComponent(text)}`;
}

export function buildRefillWhatsAppUrl({ packLabel = 'Refill Minutes', code = '', refillMode = 'same', contact = '' } = {}) {
  const isSameCode = Boolean(code) && refillMode !== 'new';
  const text = [
    'Trendy Live Translate AI — Refill Request',
    `Mode: ${isSameCode ? `Add minutes to SAME code (${code})` : 'Issue a NEW separate TRANS- code'}`,
    `Pack: ${packLabel}`,
    contact ? `Reply via: ${contact}` : 'Reply via: Email or Telegram',
  ].join('\n');
  return `https://wa.me/66825674570?text=${encodeURIComponent(text)}`;
}
