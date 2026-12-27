// Counts what is used on trendyshop.app: one action name, such as "card.share", and nothing about the person.
// Not in the iPhone and Android apps, not for robots, and not on a device where counting is switched off.
(() => {
  const OFF = 'trendy:count-off';
  const asked = new URLSearchParams(location.search).get('count');
  // The owner opens trendyshop.app/?count=off once on their own phone, so their tests stay out of the report.
  if (location.hostname === 'trendyshop.app' && (asked === 'off' || asked === 'on')) {
    let text = asked === 'off' ? 'Counting is off in this browser.' : 'Counting is on in this browser.';
    try { if (asked === 'off') localStorage.setItem(OFF, '1'); else localStorage.removeItem(OFF); } catch { text = 'This browser could not save that.'; }
    const note = document.createElement('p');
    note.setAttribute('role', 'status'); note.textContent = text;
    note.style.cssText = 'position:fixed;z-index:9999;left:16px;right:16px;bottom:88px;margin:auto;width:fit-content;padding:14px 20px;border-radius:12px;background:#163f35;color:#fff;font:600 16px system-ui';
    document.body.append(note); setTimeout(() => note.remove(), 8000);
  }
  const off = () => { try { return localStorage.getItem(OFF) === '1'; } catch { return false; } };
  const quiet = location.hostname !== 'trendyshop.app' || navigator.webdriver || navigator.doNotTrack === '1' || navigator.globalPrivacyControl ||
    /bot|crawl|spider|preview|facebookexternalhit|headless/i.test(navigator.userAgent || '');
  function tally(action) {
    if (quiet || off()) return;
    fetch('https://ieromrzmwnnhvxufjyqq.supabase.co/functions/v1/trendy-report', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
      headers: { 'Content-Type': 'text/plain' }, body: action,
    }).catch(() => {});
  }
  const waiting = window.trendyTallies || [];
  window.trendyTallies = { push: tally };
  waiting.forEach(tally);
  // The story pages are plain pages, so they are counted here.
  if (/^\/stories\/[a-z]{2}\/[^/]+/.test(location.pathname)) {
    tally('story.open');
    const end = document.getElementById('print');
    if (end && window.IntersectionObserver) {
      const seen = new IntersectionObserver(found => { if (found.some(f => f.isIntersecting)) { seen.disconnect(); tally('story.end'); } });
      seen.observe(end);
    }
  }
})();
