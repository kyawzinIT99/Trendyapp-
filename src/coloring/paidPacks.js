import { getSupabase, isSupabaseConfigured } from '../services/supabaseClient.js';

export const TELEGRAM_SHOP_URL = 'https://t.me/TrendyAppShop_bot';

export const FALLBACK_PAID_PACKS = [
  {
    id: 'future-worlds-deluxe',
    title_en: 'Future Worlds Deluxe Print Pack',
    title_my: 'အနာဂတ်ကမ္ဘာ အထူးပုံနှိပ်စာအုပ်',
    summary_en: '16 high-res A4 coloring pages: cyber cities, hoverboards, mech dragons, and lunar cafes.',
    summary_my: 'ဆိုက်ဘာမြို့တော်၊ စက်နဂါးနှင့် လကမ္ဘာကဖေး အပါအဝင် A4 ပုံကြီး ၁၆ ပုံပါ ပုံနှိပ်စာအုပ်။',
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
    summary_en: '48 printable A4 pages pairing bilingual storybooks, extra futuristic scenes, and bonus reward certificates.',
    summary_my: 'မြန်မာ-အင်္ဂလိပ် ပုံပြင်များ၊ အနာဂတ်ပုံသစ်များနှင့် ဂုဏ်ပြုလက်မှတ်ပါ A4 ၄၈ မျက်နှာ အစုံလိုက်။',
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

export function buildTelegramOrderUrl(packId) {
  const cleanId = String(packId || 'pack').replace(/[^a-zA-Z0-9_-]/g, '');
  return `${TELEGRAM_SHOP_URL}?start=${encodeURIComponent(`pack_${cleanId}`)}`;
}

async function callPaidPacksFunction(payload) {
  const endpoint = getPaidPacksEndpoint();
  const { anonKey } = getSupabaseEnv();
  if (!endpoint || !anonKey || !isSupabaseConfigured()) {
    throw new Error('Unlock service is being connected. Order on Telegram to receive your PDF.');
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
    // Fall back to direct read-only table query when Edge Function is not deployed yet.
    try {
      const supabase = getSupabase();
      const { data } = await supabase
        .from('paid_packs')
        .select('id,title_en,title_my,summary_en,summary_my,price_aud_cents,price_thb,price_mmk,page_count,cover_path,stripe_payment_link,active,sort_order')
        .eq('active', true)
        .order('sort_order', { ascending: true });
      if (Array.isArray(data) && data.length > 0) return data;
    } catch {
      // Keep starter packs visible offline/before migration.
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
