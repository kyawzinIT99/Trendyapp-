import { isTelegramMiniApp } from '../services/telegramMiniApp.js';
import { getPaidPacksEndpoint } from '../coloring/paidPacks.js';

export async function startBookCheckout(slug, attempt) {
  const endpoint = getPaidPacksEndpoint();
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!import.meta.env.DEV || import.meta.env.VITE_TRENDY_BOOK_SANDBOX !== '1' ||
      import.meta.env.VITE_MOBILE_APP === '1' || isTelegramMiniApp() ||
      location.hash.includes('tgWebApp') || !endpoint || !key) throw new Error('Test checkout is unavailable.');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type':'application/json', apikey:key, Authorization:'Bearer '+key },
    body: JSON.stringify({action:'book_checkout', slug, attempt}),
  });
  const data = await response.json();
  if (!response.ok || !data.url || !/^https:\/\/checkout\.stripe\.com\/c\/pay\/cs_test_[A-Za-z0-9_]+(?:[#?]|$)/.test(data.url)) {
    throw new Error('Test checkout is unavailable. Please try again later.');
  }
  return data.url;
}
