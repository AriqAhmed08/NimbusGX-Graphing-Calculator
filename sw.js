// Nimbus GX offline support: always tries for the newest version when online,
// and falls back to the saved copy when offline.
const CACHE = 'nimbus-gx';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fromNet = fetch(req, { cache: 'no-cache' }).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    });
    // Wait up to 3 s for the network (to pick up updates), then use the saved copy.
    const timeout = new Promise(r => setTimeout(r, 3000, null));
    const res = await Promise.race([fromNet.catch(() => null), timeout]);
    if (res) return res;
    const saved = await cache.match(req, { ignoreSearch: true }) || await cache.match('./index.html');
    return saved || fromNet;
  })());
});
