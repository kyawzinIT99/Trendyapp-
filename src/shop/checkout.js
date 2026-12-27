import { useEffect, useRef, useState } from 'react';
import { isInsideTelegram } from '../services/telegramMiniApp.js';
import { getPaidPacksEndpoint } from '../coloring/paidPacks.js';
import { tally } from '../report.js';
import { BOOKS_ON_SALE, CLUB_PRODUCTS } from './products.js';

// Local website previews only: never public builds, mobile apps or Telegram.
export const TEST_CHECKOUT = import.meta.env.DEV && import.meta.env.VITE_TRENDY_BOOK_SANDBOX === '1' &&
  import.meta.env.VITE_MOBILE_APP !== '1' && !isInsideTelegram();

// Real sales, VIP plans and BOOKS_ON_SALE only. Off unless the website build sets this; the server has its own switch too.
export const LIVE_CHECKOUT = !TEST_CHECKOUT && import.meta.env.VITE_TRENDY_LIVE_CHECKOUT === '1' &&
  import.meta.env.VITE_MOBILE_APP !== '1' && !isInsideTelegram();
export const CLUB_CHECKOUT = TEST_CHECKOUT || LIVE_CHECKOUT;
export const canBuy = product => TEST_CHECKOUT || (LIVE_CHECKOUT && [...CLUB_PRODUCTS, ...BOOKS_ON_SALE].includes(product));
const checkoutUrl = LIVE_CHECKOUT
  ? /^https:\/\/checkout\.stripe\.com\/[cg]\/pay\/cs_live_[A-Za-z0-9_]+(?:[#?]|$)/
  : /^https:\/\/checkout\.stripe\.com\/[cg]\/pay\/cs_test_[A-Za-z0-9_]+(?:[#?]|$)/;

async function startCheckout(product, attempt) {
  const endpoint = getPaidPacksEndpoint();
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!canBuy(product) || isInsideTelegram() || !endpoint || !key) throw new Error('Checkout is unavailable.');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type':'application/json', apikey:key, Authorization:'Bearer '+key },
    body: JSON.stringify({action:'checkout', product, attempt}),
  });
  const data = await response.json();
  if (!response.ok || !data.url || !checkoutUrl.test(data.url)) {
    throw new Error('Checkout is unavailable. You were not charged. Please try again later.');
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
    if (!canBuy(product) || opening.current) return;
    opening.current = true;
    tally('shop.buy');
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
