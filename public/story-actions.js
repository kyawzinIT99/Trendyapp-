(() => {
  const poll = document.querySelector('#parent-poll');
  const story = document.body.dataset.story || 'unknown';
  const lang = document.documentElement.lang === 'my' ? 'my' : 'en';
  const host = location.hostname;
  const live = host === 'trendyshop.app' || host === 'www.trendyshop.app';
  const measure = live && !navigator.webdriver && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl;
  const key = 'trendy:story:';
  const today = () => new Date().toISOString().slice(0, 10);
  const FEEDBACK_URL = 'https://ieromrzmwnnhvxufjyqq.supabase.co/functions/v1/trendy-paid-packs';
  const ALERT_URL = 'https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-studio-pack-order';
  const platform = window.TrendyNative?.saveBundledFile
    ? 'android'
    : (window.webkit?.messageHandlers?.TrendyNative || location.protocol === 'capacitor:' ? 'ios' : 'web');

  const seen = (action) => {
    try { return localStorage.getItem(key + action) === today(); }
    catch { return false; }
  };
  const remember = (action) => {
    try { localStorage.setItem(key + action, today()); }
    catch { /* Private browsing may disable storage. */ }
  };

  async function sendTelemetry(action) {
    if (!live) return false;
    try {
      const response = await fetch('https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-story-actions', {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
        body: new URLSearchParams({ action, story }), signal: AbortSignal.timeout(10000),
      });
      return response.ok && (await response.json()).ok === true;
    } catch { return false; }
  }

  async function sendPollVote(vote) {
    const rating = vote === 'yes' ? 5 : vote === 'maybe' ? 3 : 1;
    const label = vote === 'yes' ? 'Yes' : vote === 'maybe' ? 'Maybe' : 'No';
    const comment = `Story poll / ${story} / ${label} / via ${platform}`;
    try {
      const response = await fetch(FEEDBACK_URL, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_feedback',
          serviceType: 'story_books',
          rating,
          displayName: 'Parent / Teacher Poll',
          comment,
          lang,
        }),
        signal: AbortSignal.timeout(12000),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.ok !== true) return false;

      // Best-effort owner Telegram alert + legacy web counter (never block confirmation).
      fetch(ALERT_URL, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderRef: 'POLL-' + Date.now().toString(36).toUpperCase(),
          serviceType: 'customer_feedback',
          serviceLabel: 'Customer Feedback',
          itemId: 'story_books',
          itemTitle: `${rating}/5 ★ — Story Poll (${story})`,
          buyerName: 'Parent / Teacher Poll',
          customerDemand: comment,
          lang,
        }),
        keepalive: true,
      }).catch(() => {});
      if (measure) void sendTelemetry(vote);
      return true;
    } catch {
      return false;
    }
  }

  function tryNativePdfSave(link) {
    const href = link.getAttribute('href') || '';
    if (!href.startsWith('/') || !href.toLowerCase().endsWith('.pdf')) return false;
    const filename = href.split('/').pop() || 'trendy-story.pdf';
    if (typeof window.TrendyNative?.saveBundledFile === 'function') {
      try {
        const raw = window.TrendyNative.saveBundledFile(href, filename, 'application/pdf');
        const parsed = raw ? JSON.parse(raw) : { ok: false };
        return parsed?.ok === true;
      } catch {
        return false;
      }
    }
    if (window.webkit?.messageHandlers?.TrendyNative) {
      try {
        window.webkit.messageHandlers.TrendyNative.postMessage({
          action: 'saveBundledFile',
          id: 'story-pdf-' + Date.now(),
          path: href,
          filename,
          mimeType: 'application/pdf',
        });
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  const pending = new Set();
  for (const link of document.querySelectorAll('[download], [data-follow]')) {
    link.addEventListener('click', async (event) => {
      const action = link.hasAttribute('download') ? 'pdf' : 'follow';
      if (action === 'pdf') {
        if (tryNativePdfSave(link)) event.preventDefault();
        if (poll && !seen('vote')) {
          link.closest('.actions')?.after(poll);
          poll.hidden = false;
        }
      }
      if (!measure || !event.isTrusted || pending.has(action) || seen(action)) return;
      pending.add(action);
      if (await sendTelemetry(action)) remember(action);
      pending.delete(action);
    });
  }

  if (poll) {
    poll.addEventListener('click', async (event) => {
      const vote = event.target.dataset.vote;
      if (!vote || !event.isTrusted || seen('vote') || pending.has('vote')) return;
      pending.add('vote');
      const buttons = poll.querySelectorAll('button');
      const status = poll.querySelector('[role=status]');
      for (const button of buttons) button.disabled = true;
      status.textContent = '…';
      if (await sendPollVote(vote)) {
        remember('vote');
        status.textContent = poll.dataset.thanks;
        poll.querySelector('.question').hidden = true;
      } else {
        status.textContent = poll.dataset.error;
        for (const button of buttons) button.disabled = false;
      }
      pending.delete('vote');
    });
  }
})();
