// Telegram Mini App (WebApp) runtime bridge.
// Safe no-op in regular browsers; activates full-bleed mobile shell inside Telegram.

export function getTelegramWebApp() {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp || null;
}

export function isTelegramMiniApp() {
  const tg = getTelegramWebApp();
  if (!tg) return false;
  return Boolean(tg.initData || (tg.platform && tg.platform !== 'unknown'));
}

export function getTelegramUser() {
  return getTelegramWebApp()?.initDataUnsafe?.user || null;
}

export function initTelegramMiniApp() {
  const tg = getTelegramWebApp();
  if (!isTelegramMiniApp() || !tg) return false;

  try {
    tg.ready();
    tg.expand();
  } catch {
    // Ignore unsupported client methods
  }

  const syncViewport = () => {
    const h = tg.viewportStableHeight || tg.viewportHeight;
    if (h) {
      document.documentElement.style.setProperty('--tg-viewport-height', `${h}px`);
    }
  };

  document.documentElement.dataset.telegramMiniApp = 'true';
  syncViewport();
  try {
    tg.onEvent?.('viewportChanged', syncViewport);
  } catch {
    // Ignore if client does not support viewportChanged
  }

  return true;
}
