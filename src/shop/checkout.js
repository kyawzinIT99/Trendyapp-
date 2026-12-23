import { getPaidPacksEndpoint } from '../coloring/paidPacks.js';

export async function startBookCheckout(slug, attempt) {
  const endpoint = getPaidPacksEndpoint();
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!import.meta.env.DEV || !endpoint || !key) throw new Error('Test checkout is unavailable.');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type':'application/json', apikey:key, Authorization:'Bearer '+key },
    body: JSON.stringify({action:'book_checkout', slug, attempt}),
  });
  const data = await response.json();
  if (!response.ok || !data.url || new URL(data.url).origin !== 'https://checkout.stripe.com') {
    throw new Error('Test checkout is unavailable. Please try again later.');
  }
  return data.url;
}
