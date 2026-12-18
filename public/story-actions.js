(() => {
  const poll = document.querySelector('#parent-poll');
  const story = document.body.dataset.story;
  const live = location.hostname === 'trendyshop.app';
  const measure = live && !navigator.webdriver && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl;
  const key = 'trendy:story:';
  const today = () => new Date().toISOString().slice(0, 10);
  const seen = (action) => {
    try { return localStorage.getItem(key + action) === today(); }
    catch { return false; }
  };
  const remember = (action) => {
    try { localStorage.setItem(key + action, today()); }
    catch { /* Private browsing may disable storage. */ }
  };

  async function send(action) {
    if (!live) return false;
    try {
      const response = await fetch('https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-story-actions', {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
        body: new URLSearchParams({ action, story }), signal: AbortSignal.timeout(10000),
      });
      return response.ok && (await response.json()).ok === true;
    } catch { return false; }
  }

  const pending = new Set();
  for (const link of document.querySelectorAll('[download], [data-follow]')) {
    link.addEventListener('click', async (event) => {
      const action = link.hasAttribute('download') ? 'pdf' : 'follow';
      if (action === 'pdf' && !seen('vote')) {
        link.closest('.actions').after(poll);
        poll.hidden = false;
      }
      if (!measure || !event.isTrusted || pending.has(action) || seen(action)) return;
      pending.add(action);
      if (await send(action)) remember(action);
      pending.delete(action);
    });
  }

  poll.addEventListener('click', async (event) => {
    const vote = event.target.dataset.vote;
    if (!vote || !event.isTrusted || seen('vote') || pending.has('vote')) return;
    pending.add('vote');
    const buttons = poll.querySelectorAll('button');
    const status = poll.querySelector('[role=status]');
    for (const button of buttons) button.disabled = true;
    status.textContent = '…';
    if (await send(vote)) {
      remember('vote');
      status.textContent = poll.dataset.thanks;
      poll.querySelector('.question').hidden = true;
    } else {
      status.textContent = poll.dataset.error;
      for (const button of buttons) button.disabled = false;
    }
    pending.delete('vote');
  });
})();
