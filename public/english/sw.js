// Keeps English Missions working without internet. It looks after the /english/ page only.
// The page sends the list of its own files; anything not on the newest list is cleared away.
const STORE = 'trendy-english';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('message', event => {
  const files = Array.isArray(event.data?.files) ? event.data.files : [];
  if (!files.length) return;
  event.waitUntil((async () => {
    const store = await caches.open(STORE), wanted = new Set(files.map(f => new URL(f, self.location.origin).href));
    const kept = new Set((await store.keys()).map(r => r.url)), missing = [...wanted].filter(url => !kept.has(url));
    let failed = 0;
    // If the server is busy it stops at once and goes on from there a little later.
    for (let i = 0; i < missing.length && !failed; i += 6) {
      await Promise.all(missing.slice(i, i + 6).map(async url => {
        try { const res = await fetch(url); if (!res.ok) throw new Error(); await store.put(url, res); } catch { failed += 1; }
      }));
    }
    if (!failed) for (const url of kept) if (!wanted.has(url)) await store.delete(url);
    event.source?.postMessage({ ready: !failed });
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // The newest page when there is internet, the kept one when there is not.
    event.respondWith((async () => {
      const page = new URL('/english/', self.location.origin).href, store = await caches.open(STORE);
      try { const res = await fetch(request); if (res.ok) await store.put(page, res.clone()); return res; }
      catch { return (await store.match(page)) || Response.error(); }
    })());
    return;
  }
  event.respondWith((async () => (await (await caches.open(STORE)).match(request.url)) || fetch(request))());
});
