// Nimbus GX offline support.
// Online: loads the newest version (and saves it). Offline: uses the saved copy.
const CACHE = 'nimbus-gx';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Save each file on its own, so one missing file can't block the rest.
    await Promise.all(FILES.map(async f => {
      try { const r = await fetch(f, { cache: 'reload' }); if (r.ok) await cache.put(f, r); } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        cache.put(isPage ? './index.html' : req, copy);
        if (isPage) cache.put('./', res.clone());
      }
      return res;
    });
    const timeout = new Promise(r => setTimeout(r, 2500, null));
    const res = await Promise.race([net.catch(() => null), timeout]);
    if (res) return res;
    const saved = (isPage ? (await cache.match('./index.html') || await cache.match('./')) : await cache.match(req, { ignoreSearch: true }));
    if (saved) return saved;
    try { return await net; } catch (err) { return (await cache.match('./index.html')) || Response.error(); }
  })());
});
