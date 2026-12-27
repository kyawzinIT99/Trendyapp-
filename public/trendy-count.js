// Count the first interaction per UTC day, not page loads or individual clicks.
(() => {
  if (location.hostname !== 'trendyshop.app' || navigator.webdriver ||
      navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  // The owner's own phones, switched off with trendyshop.app/?count=off.
  try { if (localStorage.getItem('trendy:count-off') === '1') return; } catch { return; }
  const via = new URLSearchParams(location.search).get('via');
  const channels = ['facebook', 'whatsapp', 'telegram', 'print', 'copy', 'share', 'seller', 'story', 'store'];
  const area = location.pathname.split('/')[1] || 'shop';
  if (!['shop', 'birthday', 'coloring', 'gift', 'stories'].includes(area)) return;
  const channel = channels.includes(via) ? via : 'other';
  let last = '';
  function count(event) {
    if (!event.isTrusted || document.visibilityState !== 'visible') return;
    const day = new Date().toISOString().slice(0, 10);
    if (last === day) return;
    try {
      if (localStorage.getItem('trendy:counted') === day) { last = day; return; }
      localStorage.setItem('trendy:counted', day);
    } catch { return; }
    last = day;
    fetch('https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-active-day', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
      keepalive: true, body: new URLSearchParams({ area, channel }),
    }).then((response) => {
      if (!response.ok) throw new Error('Count unavailable');
    }).catch(() => {
      try {
        if (localStorage.getItem('trendy:counted') === day) localStorage.removeItem('trendy:counted');
      } catch { /* Storage unavailable. */ }
      setTimeout(() => { if (last === day) last = ''; }, 60000);
    });
  }
  for (const type of ['pointerdown', 'keydown', 'wheel']) {
    window.addEventListener(type, count, { passive: true, capture: true });
  }
})();
