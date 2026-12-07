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
