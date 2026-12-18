import { getSupabase, isSupabaseConfigured } from '../services/supabaseClient.js';

export const TELEGRAM_SHOP_URL = 'https://t.me/TrendyAppShop_bot';
export const PACK_ORDER_WEBHOOK_URL =
  'https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-studio-pack-order';

export const PAYMENT_METHODS = [
  { id: 'KBZPay / WavePay', en: 'KBZPay / WavePay (MMK)', my: 'KBZPay / WavePay (ကျပ်)' },
  { id: 'PromptPay (THB)', en: 'PromptPay QR (THB)', my: 'PromptPay QR (ဘတ်)' },
  { id: 'PayID / Bank (AUD)', en: 'PayID / Bank (AUD)', my: 'PayID / ဘဏ်လွှဲ (AUD)' },
  { id: 'Card / Stripe', en: 'Card / Stripe Link', my: 'ကတ် / Stripe' },
];

export const FALLBACK_PAID_PACKS = [
  {
    id: 'future-worlds-deluxe',
    title_en: 'Future Worlds Deluxe Print Pack',
    title_my: 'အနာဂတ်ကမ္ဘာ အထူးပုံနှိပ်စာအုပ်',
    summary_en:
      "Collector's Edition A4 (16 pages): 4 unreleased exclusive plates, Marker Test Sheet, future cyber scenes & VIP Certificate.",
    summary_my:
      'မထုတ်ဝေရသေးသော အထူးပုံ ၄ ပုံ၊ Marker စမ်းသပ်စာရွက်နှင့် VIP လက်မှတ်ပါ ၁၆ မျက်နှာ A4 စာအုပ်။',
    price_aud_cents: 99,
    price_thb: 35,
    price_mmk: 3500,
    page_count: 16,
    cover_path: '/cover-cyber.jpg',
    stripe_payment_link: '',
    active: true,
    sort_order: 1,
  },
  {
    id: 'mega-bilingual-bundle',
    title_en: 'Mega Bilingual Reading & Coloring Bundle',
    title_my: 'နှစ်ဘာသာ ပုံပြင်နှင့် ဆေးခြယ်စာအုပ် အစုံလိုက်',
    summary_en:
      "Collector's Edition A4 (48 pages): 4 unreleased exclusive plates, 41 curated themes, Marker Swatch Sheet & VIP Artist Certificate.",
    summary_my:
      'မထုတ်ဝေရသေးသော အထူးပုံ ၄ ပုံ၊ ပုံစုံ ၄၁ မျိုး၊ Marker စမ်းသပ်စာရွက်နှင့် VIP လက်မှတ်ပါ ၄၈ မျက်နှာ အစုံလိုက်။',
    price_aud_cents: 299,
    price_thb: 99,
    price_mmk: 9500,
    page_count: 48,
    cover_path: '/cover-galaxy.jpg',
    stripe_payment_link: '',
    active: true,
    sort_order: 2,
  },
];

function getSupabaseEnv() {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  return { url, anonKey };
}

export function getPaidPacksEndpoint() {
  const { url } = getSupabaseEnv();
  return url ? `${url}/functions/v1/trendy-paid-packs` : '';
}

export function formatPackPrice(pack, lang = 'en') {
  const aud = (Number(pack?.price_aud_cents || 0) / 100).toFixed(2);
  const thb = Number(pack?.price_thb || 0).toLocaleString('en-US');
  const mmk = Number(pack?.price_mmk || 0).toLocaleString('en-US');
  return lang === 'my'
    ? `A$${aud} · ${thb} ฿ · ${mmk} ကျပ်`
    : `A$${aud} · ${thb} THB · ${mmk} MMK`;
}

export function generatePackOrderRef() {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `PACK-${stamp}${rand}`;
}

export function formatPackOrderSummary(pack, details = {}, lang = 'en') {
  const title = lang === 'my' ? (pack?.title_my || pack?.title_en) : (pack?.title_en || pack?.title_my);
  const priceLabel = formatPackPrice(pack, lang);
  const ref = String(details.orderRef || generatePackOrderRef()).trim();
  const name = String(details.buyerName || '').trim() || (lang === 'my' ? 'မိဘ / ဝယ်သူ' : 'Parent / Buyer');
  const contact = String(details.buyerContact || '').trim() || '-';
  const payment = String(details.paymentMethod || 'KBZPay / WavePay').trim();
  const demand = String(details.customerDemand || '').trim() || (
    lang === 'my' ? 'Collector Edition PDF မှာယူလိုပါသည်' : 'Standard Collector Edition PDF'
  );

  return [
    `[Trendy Studio Paid Pack Order · ${ref}]`,
    `Service / Pack: ${title} (${pack?.id || 'pack'} · ${pack?.page_count || 16} A4 pages)`,
    `Price: ${priceLabel}`,
    `Customer: ${name} | Contact: ${contact}`,
    `Payment Method: ${payment}`,
    `Customer Demand: ${demand}`,
  ].join('\n');
}

export function buildTelegramPrefillUrl(orderSummary) {
  return `${TELEGRAM_SHOP_URL}?text=${encodeURIComponent(String(orderSummary || '').trim())}`;
}

export function buildTelegramOrderUrl(packId) {
  const pack = FALLBACK_PAID_PACKS.find(p => p.id === packId) || FALLBACK_PAID_PACKS[0];
  return buildTelegramPrefillUrl(formatPackOrderSummary(pack, {}, 'en'));
}

export async function submitPackOrderAlert(payload) {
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
    return { ok: res.ok && data?.ok !== false, data };
  } catch {
    return { ok: false, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function callPaidPacksFunction(payload) {
  const endpoint = getPaidPacksEndpoint();
  const { anonKey } = getSupabaseEnv();
  if (!endpoint || !anonKey || !isSupabaseConfigured()) {
    throw new Error('Unlock service is being connected. Submit an order request to receive your PDF code.');
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not process pack request.');
  }
  return data;
}

export async function fetchPaidPacks() {
  if (!isSupabaseConfigured()) return FALLBACK_PAID_PACKS;
  try {
    const data = await callPaidPacksFunction({ action: 'catalog' });
    if (Array.isArray(data?.packs) && data.packs.length > 0) {
      return data.packs;
    }
  } catch {
    try {
      const supabase = getSupabase();
      const { data } = await supabase
        .from('paid_packs')
        .select('id,title_en,title_my,summary_en,summary_my,price_aud_cents,price_thb,price_mmk,page_count,cover_path,stripe_payment_link,active,sort_order')
        .eq('active', true)
        .order('sort_order', { ascending: true });
      if (Array.isArray(data) && data.length > 0) return data;
    } catch {
      // Keep starter packs visible when database table is not migrated yet.
    }
  }
  return FALLBACK_PAID_PACKS;
}

export function redeemPackCode(unlockCode) {
  return callPaidPacksFunction({
    action: 'redeem',
    unlockCode: String(unlockCode || '').trim(),
  });
}

export function verifyStripePackSession(sessionId, packId = '') {
  return callPaidPacksFunction({
    action: 'verify_stripe',
    sessionId: String(sessionId || '').trim(),
    packId: String(packId || '').trim(),
  });
}
