// Telegram Mini App (WebApp) native e-commerce bridge.
// Safe no-op in regular browsers; unlocks native Telegram BackButton, MainButton,
// HapticFeedback, seamless header colors, swipe-close protection, and zero-login user identity.

export function getTelegramWebApp() {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp || null;
}

export function isTelegramMiniApp() {
  const tg = getTelegramWebApp();
  if (!tg) return false;
  return Boolean(tg.initData || (tg.platform && tg.platform !== 'unknown'));
}

const TELEGRAM_VISIT_KEY = 'trendy_in_telegram';

// Studio routes do not load Telegram's script, and the launch hash is lost on the first link,
// so remember a Telegram visit for the life of the tab. Used to keep Stripe out of Telegram.
export function isInsideTelegram(win = typeof window === 'undefined' ? null : window) {
  if (!win) return false;
  const app = win.Telegram?.WebApp;
  const found = Boolean(app?.initData || (app?.platform && app.platform !== 'unknown') ||
    win.TelegramWebviewProxy || (win.location.search + win.location.hash).includes('tgWebApp'));
  try {
    if (found) win.sessionStorage.setItem(TELEGRAM_VISIT_KEY, '1');
    return found || win.sessionStorage.getItem(TELEGRAM_VISIT_KEY) === '1';
  } catch {
    return found;
  }
}

export function getTelegramUser() {
  return getTelegramWebApp()?.initDataUnsafe?.user || null;
}

export function getTelegramProfile() {
  const u = getTelegramUser();
  if (!u) return null;
  const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || u.username || 'Telegram Shopper';
  return {
    id: `tg_${u.id}`,
    telegramId: u.id,
    name: fullName,
    username: u.username || '',
    photoUrl: u.photo_url || '',
    languageCode: u.language_code || '',
    provider: 'telegram',
  };
}

export function hapticImpact(style = 'light') {
  try {
    getTelegramWebApp()?.HapticFeedback?.impactOccurred?.(style);
  } catch {
    // Ignore outside Telegram
  }
}

export function hapticSelection() {
  try {
    getTelegramWebApp()?.HapticFeedback?.selectionChanged?.();
  } catch {
    // Ignore outside Telegram
  }
}

export function hapticNotify(type = 'success') {
  try {
    getTelegramWebApp()?.HapticFeedback?.notificationOccurred?.(type);
  } catch {
    // Ignore outside Telegram
  }
}

export function syncTelegramBackButton(visible, onBack) {
  const tg = getTelegramWebApp();
  const btn = tg?.BackButton;
  if (!isTelegramMiniApp() || !btn) return () => {};

  const handler = () => {
    hapticImpact('light');
    onBack?.();
  };

  try {
    if (visible && onBack) {
      btn.onClick(handler);
      btn.show();
    } else {
      btn.hide();
    }
  } catch {
    // Ignore unsupported client versions
  }

  return () => {
    try {
      btn.offClick(handler);
    } catch {
      // Ignore cleanup errors
    }
  };
}

export function syncTelegramMainButton({
  visible = false,
  text = '',
  color = '#a9dd35',
  textColor = '#171914',
  onClick,
}) {
  const tg = getTelegramWebApp();
  const btn = tg?.MainButton;
  if (!isTelegramMiniApp() || !btn) return () => {};

  const handler = () => {
    hapticImpact('medium');
    onClick?.();
  };

  try {
    if (visible && text && onClick) {
      btn.setParams({
        text,
        color,
        text_color: textColor,
        is_active: true,
        is_visible: true,
      });
      btn.onClick(handler);
      btn.show();
    } else {
      btn.hide();
    }
  } catch {
    // Ignore unsupported client versions
  }

  return () => {
    try {
      btn.offClick(handler);
    } catch {
      // Ignore cleanup errors
    }
  };
}

export function cloudStorageGet(key) {
  const cs = getTelegramWebApp()?.CloudStorage;
  if (!isTelegramMiniApp() || !cs?.getItem) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      cs.getItem(key, (err, value) => resolve(err ? null : (value || null)));
    } catch {
      resolve(null);
    }
  });
}

export function cloudStorageSet(key, value) {
  const cs = getTelegramWebApp()?.CloudStorage;
  if (!isTelegramMiniApp() || !cs?.setItem) return Promise.resolve(false);
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  if (str.length > 4000) return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      cs.setItem(key, str, (err, ok) => resolve(!err && Boolean(ok)));
    } catch {
      resolve(false);
    }
  });
}

export async function loadTelegramCloudState() {
  if (!isTelegramMiniApp()) return { cart: null, favorites: null };
  const [cartRaw, favRaw] = await Promise.all([
    cloudStorageGet('trendy_cart_v1'),
    cloudStorageGet('trendy_favs_v1'),
  ]);
  let cart = null;
  let favorites = null;
  try {
    if (cartRaw) {
      const parsed = JSON.parse(cartRaw);
      if (Array.isArray(parsed)) cart = parsed;
    }
  } catch { /* ignore corrupt cloud value */ }
  try {
    if (favRaw) {
      const parsed = JSON.parse(favRaw);
      if (Array.isArray(parsed)) favorites = parsed;
    }
  } catch { /* ignore corrupt cloud value */ }
  return { cart, favorites };
}

export function saveTelegramCloudCart(items) {
  if (!isTelegramMiniApp()) return;
  const compact = (items || []).slice(0, 30).map(({ id, name, price, image, quantity }) => ({
    id,
    name: String(name || '').slice(0, 60),
    price,
    image: typeof image === 'string' && !image.startsWith('data:') && !image.startsWith('blob:') ? image : '',
    quantity,
  }));
  cloudStorageSet('trendy_cart_v1', compact);
}

export function saveTelegramCloudFavorites(ids) {
  if (!isTelegramMiniApp()) return;
  cloudStorageSet('trendy_favs_v1', (ids || []).slice(0, 100));
}

export function openExternalUrl(url) {
  if (!url) return;
  const isHttp = /^https?:\/\//i.test(url);
  if (!isHttp) {
    // Custom app schemes (viber://, tel:, mailto:) must navigate directly;
    // Telegram WebApp.openLink() rejects non-http(s) URLs.
    try {
      window.location.href = url;
    } catch {
      // Ignore unsupported scheme in desktop browsers
    }
    return;
  }
  const tg = getTelegramWebApp();
  if (isTelegramMiniApp() && tg?.openLink) {
    try {
      tg.openLink(url);
      return;
    } catch {
      // Fallback to browser open
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function openTelegramInvoice(invoiceUrl) {
  const tg = getTelegramWebApp();
  if (!isTelegramMiniApp() || !tg?.openInvoice || !invoiceUrl) {
    return Promise.resolve('unsupported');
  }
  return new Promise((resolve) => {
    try {
      tg.openInvoice(invoiceUrl, (status) => {
        if (status === 'paid') hapticNotify('success');
        else if (status === 'failed') hapticNotify('error');
        else hapticImpact('light');
        resolve(status || 'cancelled');
      });
    } catch {
      resolve('failed');
    }
  });
}

export function initTelegramMiniApp() {
  const tg = getTelegramWebApp();
  if (!isTelegramMiniApp() || !tg) return false;

  try {
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.();
    tg.setHeaderColor?.('#f8f7f2');
    tg.setBackgroundColor?.('#f8f7f2');
    tg.setBottomBarColor?.('#f8f7f2');
  } catch {
    // Ignore unsupported client methods
  }

  const syncViewport = () => {
    const h = tg.viewportStableHeight || tg.viewportHeight;
    if (h) {
      document.documentElement.style.setProperty('--tg-viewport-height', `${h}px`);
    }
    const safeTop = (tg.safeAreaInset?.top || 0) + (tg.contentSafeAreaInset?.top || 0);
    if (safeTop > 0) {
      document.documentElement.style.setProperty('--tg-safe-top', `${safeTop}px`);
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
