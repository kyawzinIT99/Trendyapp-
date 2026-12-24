import { useEffect, useRef, useState } from 'react';
import { isInsideTelegram } from '../services/telegramMiniApp.js';
import { getPaidPacksEndpoint } from '../coloring/paidPacks.js';

// Local website previews only: never public builds, mobile apps or Telegram.
export const TEST_CHECKOUT = import.meta.env.DEV && import.meta.env.VITE_TRENDY_BOOK_SANDBOX === '1' &&
  import.meta.env.VITE_MOBILE_APP !== '1' && !isInsideTelegram();

async function startCheckout(product, attempt) {
  const endpoint = getPaidPacksEndpoint();
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!TEST_CHECKOUT || isInsideTelegram() || !endpoint || !key) throw new Error('Test checkout is unavailable.');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type':'application/json', apikey:key, Authorization:'Bearer '+key },
    body: JSON.stringify({action:'checkout', product, attempt}),
  });
  const data = await response.json();
  if (!response.ok || !data.url || !/^https:\/\/checkout\.stripe\.com\/[cg]\/pay\/cs_test_[A-Za-z0-9_]+(?:[#?]|$)/.test(data.url)) {
    throw new Error('Test checkout is unavailable. Please try again later.');
  }
  return data.url;
}

// Stripe opens only from buy(), which is only called by a tap on a Buy button.
export function useCheckout() {
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(null);
  const attempts = useRef(new Map());
  const opening = useRef(false);

  useEffect(() => {
    // Coming back from Stripe can restore this page with the button still disabled.
    const reset = () => { opening.current = false; setPending(false); };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  async function buy(product) {
    if (!TEST_CHECKOUT || opening.current) return;
    opening.current = true;
    setPending(true);
    setFailure(null);
    try {
      const attempt = attempts.current.get(product) || crypto.randomUUID();
      attempts.current.set(product, attempt);
      window.location.assign(await startCheckout(product, attempt));
    } catch (err) {
      opening.current = false;
      setPending(false);
      setFailure({ product, message: err.message });
    }
  }
  return { buy, pending, failure };
}
