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
  return /^(TRANS|CLUB)-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code);
}

export function readSavedTranslateCode() {
  if (typeof window === 'undefined') return '';
  try {
    const code = normalizeTranslateCode(window.localStorage.getItem(STORAGE_KEY) || '');
    return code.startsWith('TRANS-') || code.startsWith('CLUB-') ? code : '';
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

export function buildRefillTelegramUrl({ packLabel = 'Refill Minutes', code = '' } = {}) {
  const text = [
    'Trendy Live Translate AI — Refill Request',
    `Pack: ${packLabel}`,
    code ? `Existing Code: ${code}` : 'New TRANS- credit code',
  ].join('\n');
  return `https://t.me/share/url?url=${encodeURIComponent('https://trendyshop.app/translate/')}&text=${encodeURIComponent(text)}`;
}

export function buildRefillWhatsAppUrl({ packLabel = 'Refill Minutes', code = '' } = {}) {
  const text = [
    'Trendy Live Translate AI — Refill Request',
    `Pack: ${packLabel}`,
    code ? `Existing Code: ${code}` : 'New TRANS- credit code',
  ].join('\n');
  return `https://wa.me/66825674570?text=${encodeURIComponent(text)}`;
}
